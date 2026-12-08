import 'server-only';
import { cache } from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import bcrypt from 'bcryptjs';
import { SignJWT, jwtVerify } from 'jose';
import { prisma } from './prisma';
import { isValidMatric, normaliseMatric } from './matric';
import { Role } from '@/generated/prisma/enums';

// ============================================================================
// Configuration & Constants
// ============================================================================

export const SESSION_COOKIE_NAME = 'oak_session';
const SESSION_DURATION_SECONDS = 60 * 60 * 24 * 7; // 7 days
const BCRYPT_SALT_ROUNDS = 12;

/**
 * Valid bcrypt hash used when a user lookup misses so `bcrypt.compare` always
 * executes in constant CPU time (~80-150ms), preventing matric/email enumeration.
 */
const DUMMY_PASSWORD_HASH =
  '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewdBPj4J/HS.iK2.';

function getAuthSecretKey(): Uint8Array {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error(
      'Missing or weak AUTH_SECRET environment variable (must be at least 32 characters)'
    );
  }
  return new TextEncoder().encode(secret);
}

// ============================================================================
// Domain Types
// ============================================================================

export interface SessionUser {
  id: string;
  role: Role;
  email: string;
  fullName: string;
  student?: {
    id: string;
    matricNo: string;
    department: string;
    level: string;
    createdAt: Date;
    updatedAt: Date;
  };
  createdAt: Date;
  updatedAt: Date;
}

interface SessionJwtPayload {
  sub: string;
  role: Role;
  email: string;
  fullName: string;
  createdAt: string;
  updatedAt: string;
  student?: {
    id: string;
    matricNo: string;
    department: string;
    level: string;
    createdAt: string;
    updatedAt: string;
  };
}

// ============================================================================
// Password Hashing Utilities
// ============================================================================

export async function hashPassword(plainPassword: string): Promise<string> {
  return bcrypt.hash(plainPassword, BCRYPT_SALT_ROUNDS);
}

export async function verifyPassword(
  plainPassword: string,
  passwordHash: string
): Promise<boolean> {
  return bcrypt.compare(plainPassword, passwordHash);
}

// ============================================================================
// Credential Authentication (Student & Staff)
// ============================================================================

/**
 * Authenticates a STUDENT using their matriculation number and password.
 * Timing-safe against non-existent or malformed matric numbers.
 */
export async function loginStudent(
  matricNo: string,
  password: string
): Promise<SessionUser | null> {
  const cleanedMatric = normaliseMatric(matricNo);

  if (!isValidMatric(cleanedMatric) || !password) {
    await bcrypt.compare(password || 'invalid', DUMMY_PASSWORD_HASH);
    return null;
  }

  const student = await prisma.student.findUnique({
    where: { matricNo: cleanedMatric },
    include: {
      user: {
        select: {
          id: true,
          role: true,
          email: true,
          fullName: true,
          passwordHash: true,
          createdAt: true,
          updatedAt:true,
        },
      },
    },
  });

  const hashToVerify = student?.user.passwordHash ?? DUMMY_PASSWORD_HASH;
  const isPasswordValid = await bcrypt.compare(password, hashToVerify);

  if (!student || !isPasswordValid || student.user.role !== 'STUDENT') {
    return null;
  }

  return {
    id: student.user.id,
    role: student.user.role,
    email: student.user.email,
    fullName: student.user.fullName,
    student: {
      id: student.id,
      matricNo: student.matricNo,
      department: student.department,
      level: student.level,
      createdAt: student.createdAt,
      updatedAt: student.updatedAt,
    },
    createdAt: student.user.createdAt,
    updatedAt: student.user.updatedAt,
  };
}

/**
 * Authenticates an ACCOUNTANT or ADMIN using their institutional email and password.
 * Timing-safe against unknown emails.
 */
export async function loginStaff(
  email: string,
  password: string
): Promise<SessionUser | null> {
  const normalizedEmail = email.trim().toLowerCase();

  if (!normalizedEmail || !password) {
    await bcrypt.compare(password || 'invalid', DUMMY_PASSWORD_HASH);
    return null;
  }

  const user = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    select: {
      id: true,
      role: true,
      email: true,
      fullName: true,
      passwordHash: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  const hashToVerify = user?.passwordHash ?? DUMMY_PASSWORD_HASH;
  const isPasswordValid = await bcrypt.compare(password, hashToVerify);

  if (!user || !isPasswordValid || user.role === 'STUDENT') {
    return null;
  }

  return {
    id: user.id,
    role: user.role,
    email: user.email,
    fullName: user.fullName,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

// ============================================================================
// Stateless Signed Session Management (HTTP-Only Cookies)
// ============================================================================

/**
 * Signs a session JWT and sets an HttpOnly cookie.
 * Call this inside your login Server Action after verifying credentials.
 */
export async function createSession(user: SessionUser): Promise<void> {
  const expiresAt = new Date(Date.now() + SESSION_DURATION_SECONDS * 1000);

  const token = await new SignJWT({
    role: user.role,
    email: user.email,
    fullName: user.fullName,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
    ...(user.student ? { student: user.student } : {}),
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime(
      // expiresAt
      Math.floor(expiresAt.getTime() / 1000)
    )
    .sign(getAuthSecretKey());

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    expires: expiresAt,
  });
}

/**
 * Clears the session cookie on logout.
 */
export async function destroySession(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

/**
 * Reads and verifies the current user's session from cookies.
 * Wrapped in React `cache()` so multiple calls within a single server render
 * only verify the JWT once.
 */
// export const getSession = cache(async (): Promise<SessionUser | null> => {
//   const cookieStore = await cookies();
//   const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;

//   if (!token) {
//     return null;
//   }

//   try {
//     const { payload } = await jwtVerify(token, getAuthSecretKey(), {
//       algorithms: ['HS256'],
//     });

//     const claims = payload as unknown as SessionJwtPayload;
//     if (!claims.sub || !claims.role || !claims.email || !claims.fullName) {
//       return null;
//     }

//     return {
//       id: claims.sub,
//       role: claims.role,
//       email: claims.email,
//       fullName: claims.fullName,
//       student: claims.student,
//     };
//   } catch {
//     // Expired, malformed, or tampered token
//     return null;
//   }
// });

// ============================================================================
// Route & Action Authorization Guards
// ============================================================================

/**
 * Verifies a session token and returns its user payload.
 * Returns null for missing, expired, malformed, or invalid tokens.
 */
export async function getSessionFromToken(
  token: string | undefined
): Promise<SessionUser | null> {
  if (!token) {
    return null;
  }

  try {
    const { payload } = await jwtVerify(token, getAuthSecretKey(), {
      algorithms: ['HS256'],
    });

    const claims = payload as unknown as SessionJwtPayload;

    if (
      !claims.sub ||
      !claims.role ||
      !claims.email ||
      !claims.fullName ||
      !claims.createdAt ||
      !claims.updatedAt
    ) {
      return null;
    }

    const createdAt = new Date(claims.createdAt);
    const updatedAt = new Date(claims.updatedAt);
    if (Number.isNaN(createdAt.getTime()) || Number.isNaN(updatedAt.getTime())) {
      return null;
    }

    return {
      id: claims.sub,
      role: claims.role,
      email: claims.email,
      fullName: claims.fullName,
      createdAt,
      updatedAt,
      student: claims.student
        ? {
            ...claims.student,
            createdAt: new Date(claims.student.createdAt),
            updatedAt: new Date(claims.student.updatedAt),
          }
        : undefined,
    };
  } catch {
    return null;
  }
}

/**
 * Reads and verifies the current user's session from cookies.
 * Cached within a single server render.
 */
export const getSession = cache(async (): Promise<SessionUser | null> => {
  const cookieStore = await cookies();

  return getSessionFromToken(
    cookieStore.get(SESSION_COOKIE_NAME)?.value
  );
});

/**
 * Returns the default home dashboard path for a given role.
 */
export function getDashboardPathForRole(role: Role): string {
  switch (role) {
    case 'STUDENT':
      return '/student';
    case 'ACCOUNTANT':
      return '/accountant';
    case 'ADMIN':
      return '/admin';
    default:
      throw new Error(`Unknown role: ${role}`);
  }
}

/**
 * Ensures a user is authenticated; otherwise redirects to `/login`.
 */
export async function requireSession(): Promise<SessionUser> {
  const session = await getSession();
  if (!session) {
    redirect('/login');
  }
  return session;
}

/**
 * Ensures the authenticated user holds one of the allowed roles.
 * Redirects unauthenticated users to `/login` and unauthorized users
 * to their own role's dashboard.
 */
export async function requireRole(allowedRoles: Role[]): Promise<SessionUser> {
  const session = await requireSession();

  if (!allowedRoles.includes(session.role)) {
    redirect(getDashboardPathForRole(session.role));
  }

  return session;
}

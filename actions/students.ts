
'use server';

import { randomBytes } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { prisma } from '@/lib/prisma';
import { hashPassword, requireRole } from '@/lib/auth';
import { createAuditLog } from '@/lib/audit';
import { AcademicLevel, AuditAction } from '@/generated/prisma/client';

export interface StudentActionState {
    success?: boolean;
    message?: string;
    credentials?: {
        matricNo: string;
        password: string;
    };
}

const MATRIC_REGEX = /^OBS\/(ND|HND)\/\d{2}\/(COM|BUS|ACC|MKT)\/\d{3}$/;

const DEPARTMENTS = ['COM', 'BUS', 'ACC', 'MKT'] as const;
const LEVELS = ['ND1', 'ND2', 'HND1', 'HND2'] as const;

export async function createStudentAction(
    _previousState: StudentActionState,
    formData: FormData,
): Promise<StudentActionState> {
    const admin = await requireRole(['ADMIN']);

    const fullName = String(formData.get('fullName') ?? '').trim();
    const email = String(formData.get('email') ?? '').trim().toLowerCase();
    const matricNo = String(formData.get('matricNo') ?? '')
        .trim()
        .toUpperCase();
    const department = String(formData.get('department') ?? '');
    const level = String(formData.get('level') ?? '');
    const session = String(formData.get('session') ?? '').trim();

    if (fullName.length < 2 || fullName.length > 120) {
        return { message: 'Enter a valid student full name.' };
    }

    if (
        email.length > 254 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ) {
        return { message: 'Enter a valid email address.' };
    }

    const matricMatch = matricNo.match(MATRIC_REGEX);

    if (!matricMatch) {
        return {
            message: 'Matric number must follow OBS/ND/YY/DEPT/NNN or OBS/HND/YY/DEPT/NNN format.',
        };
    }

    if (!DEPARTMENTS.includes(department as (typeof DEPARTMENTS)[number])) {
        return { message: 'Select a valid department.' };
    }

    if (matricMatch[2] !== department) {
        return {
            message: 'The department in the matric number does not match the selected department.',
        };
    }

    if (!LEVELS.includes(level as (typeof LEVELS)[number])) {
        return { message: 'Select a valid academic level.' };
    }

    if (!session || session.length > 20) {
        return { message: 'Select a valid academic session.' };
    }

    const feeItems = await prisma.feeItem.findMany({
        where: {
            session,
            active: true,
            level: level as never,
            OR: [
                { department: null },
                {
                    department:
                        department as (typeof DEPARTMENTS)[number],
                },
            ],
        },
        orderBy: [{ semester: 'asc' }, { type: 'asc' }],
    });

    if (feeItems.length === 0) {
        return {
            message: 'No active fee items are configured for this level, department and session.',
        };
    }

    const feeKeys = feeItems.map(
        (item) => `${item.semester}:${item.type}`,
    );

    if (new Set(feeKeys).size !== feeKeys.length) {
        return {
            message: 'Duplicate active fee items exist for this session. Fix the fee configuration before creating this student.',
        };
    }

    const temporaryPassword = randomBytes(12).toString('base64url');
    const passwordHash = await hashPassword(temporaryPassword);

    try {
        const student = await prisma.$transaction(async (tx) => {
            const existing = await tx.student.findUnique({
                where: { matricNo },
                select: { id: true },
            });

            if (existing) {
                throw new Error('MATRIC_EXISTS');
            }

            const existingEmail = await tx.user.findUnique({
                where: { email },
                select: { id: true },
            });

            if (existingEmail) {
                throw new Error('EMAIL_EXISTS');
            }

            const user = await tx.user.create({
                data: {
                    fullName,
                    email,
                    passwordHash,
                    role: 'STUDENT',
                },
            });

            const newStudent = await tx.student.create({
                data: {
                    matricNo,
                    department:
                        department as (typeof DEPARTMENTS)[number],
                    level: level as AcademicLevel,
                    userId: user.id,
                },
            });

            await tx.invoice.createMany({
                data: feeItems.map((item) => ({
                    studentId: newStudent.id,
                    feeItemId: item.id,
                    session: item.session,
                    semester: item.semester,
                    amountDue: item.amount,
                })),
            });

            // Audit record is part of the same transaction.
            // If it fails, student creation and invoice creation roll back.
            await createAuditLog(
                {
                    action: AuditAction.STUDENT_CREATED,
                    entityType: 'Student',
                    entityId: newStudent.id,
                    actorId: admin.id,
                    description: `Created student account for ${matricNo}`,
                    after: {
                        matricNo: newStudent.matricNo,
                        department: newStudent.department,
                        level: newStudent.level,
                        session,
                        invoiceCount: feeItems.length,
                    },
                    metadata: {
                        userId: user.id,
                        feeItemIds: feeItems.map((item) => item.id),
                    },
                },
                tx,
            );

            return newStudent;
        });

        revalidatePath('/admin/students');
        revalidatePath('/admin');
        revalidatePath('/admin/audit-logs');

        return {
            success: true,
            message: 'Student account and invoices created successfully.',
            credentials: {
                matricNo: student.matricNo,
                password: temporaryPassword,
            },
        };
    } catch (error) {
        if (error instanceof Error && error.message === 'MATRIC_EXISTS') {
            return { message: 'This matric number is already registered.' };
        }

        if (error instanceof Error && error.message === 'EMAIL_EXISTS') {
            return { message: 'This email address is already registered.' };
        }

        console.error('[CREATE_STUDENT_ERROR]', error);

        return {
            message: 'Unable to create the student account. Please try again.',
        };
    }
}

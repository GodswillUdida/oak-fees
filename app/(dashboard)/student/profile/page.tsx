import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  GraduationCap,
  Mail,
  CalendarDays,
  ShieldCheck,
  UserRound,
  Hash,
  Building2,
  BookOpen,
} from "lucide-react";

import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const instant = false;

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("en-NG", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

function formatDepartment(department: string) {
  const departments: Record<string, string> = {
    COM: "Computer Science",
    BUS: "Business Administration",
    ACC: "Accountancy",
    MKT: "Marketing",
  };

  return departments[department] ?? department;
}

function formatLevel(level: string) {
  return level.replace(/(\d+)/, " $1");
}

function ProfileField({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: string;
  icon: typeof UserRound;
}) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-4">
      <div className="rounded-lg bg-slate-100 p-2">
        <Icon className="size-5 text-slate-600" aria-hidden="true" />
      </div>

      <div className="min-w-0">
        <p className="text-xs font-medium text-slate-500">{label}</p>
        <p className="mt-1 wrap-break-word text-sm font-semibold text-slate-900">
          {value}
        </p>
      </div>
    </div>
  );
}

export default async function StudentProfilePage() {
  // Authenticate and authorize the request.
  const sessionUser = await requireRole(["STUDENT"]);

  // Fetch current profile data rather than relying on JWT snapshots.
  const profile = await prisma.user.findUnique({
    where: {
      id: sessionUser.id,
    },
    select: {
      fullName: true,
      email: true,
      createdAt: true,
      student: {
        select: {
          matricNo: true,
          department: true,
          level: true,
          createdAt: true,
          updatedAt: true,
        },
      },
    },
  });

  // A student account without its associated student record is invalid
  // for this page. Do not render incomplete profile information.
  if (!profile?.student) {
    notFound();
  }

  const student = profile.student;

  const initials = profile.fullName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      {/* Heading */}
      <div>
        <Link
          href="/student"
          className="inline-flex items-center gap-2 text-sm text-slate-500 transition hover:text-slate-900"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Back to dashboard
        </Link>

        <div className="mt-5">
          <h1 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
            My Profile
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            View your personal, academic and account information.
          </p>
        </div>
      </div>

      {/* Profile overview */}

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="h-28 bg-slate-900 sm:h-32" />

        <div className="px-5 pb-6 sm:px-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
            <div className="-mt-10 flex size-20 shrink-0 items-center justify-center rounded-2xl border-4 border-white bg-slate-100 text-2xl font-bold text-slate-700 shadow-sm sm:-mt-12 sm:size-24">
              {initials || <UserRound className="size-9" />}
            </div>

            <div className="min-w-0 flex-1 pb-1">
              <h2 className="wrap-break-word text-xl font-bold text-slate-950 sm:text-2xl">
                {profile.fullName}
              </h2>
              <p className="mt-1 text-sm text-slate-500">{student.matricNo}</p>
            </div>

            <div className="sm:ml-auto sm:pb-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700">
                <ShieldCheck className="size-3.5" aria-hidden="true" />
                Student Account
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Personal information */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <UserRound className="size-5 text-slate-600" aria-hidden="true" />
          <h2 className="text-lg font-semibold text-slate-950">
            Personal information
          </h2>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <ProfileField
            label="Full name"
            value={profile.fullName}
            icon={UserRound}
          />

          <ProfileField
            label="Email address"
            value={profile.email}
            icon={Mail}
          />
        </div>
      </section>

      {/* Academic information */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <GraduationCap className="size-5 text-slate-600" aria-hidden="true" />
          <h2 className="text-lg font-semibold text-slate-950">
            Academic information
          </h2>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <ProfileField
            label="Matriculation number"
            value={student.matricNo}
            icon={Hash}
          />

          <ProfileField
            label="Department"
            value={formatDepartment(student.department)}
            icon={Building2}
          />

          <ProfileField
            label="Academic level"
            value={formatLevel(student.level)}
            icon={BookOpen}
          />
        </div>
      </section>

      {/* Account information */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="size-5 text-slate-600" aria-hidden="true" />
          <h2 className="text-lg font-semibold text-slate-950">
            Account information
          </h2>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <ProfileField
            label="Account role"
            value="Student"
            icon={ShieldCheck}
          />

          <ProfileField
            label="Account created"
            value={formatDate(profile.createdAt)}
            icon={CalendarDays}
          />

          <ProfileField
            label="Student record created"
            value={formatDate(student.createdAt)}
            icon={CalendarDays}
          />

          <ProfileField
            label="Student record last updated"
            value={formatDate(student.updatedAt)}
            icon={CalendarDays}
          />
        </div>
      </section>

      {/* Support note */}
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-5">
        <h3 className="text-sm font-semibold text-slate-900">
          Need to update your information?
        </h3>
        <p className="mt-1 text-sm leading-relaxed text-slate-600">
          For corrections to your name, matriculation number, department or
          academic level, contact the school administrator or bursary office.
        </p>
      </div>
    </div>
  );
}

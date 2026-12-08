
import Link from "next/link";
import {
  ArrowLeft,
  GraduationCap,
  ShieldCheck,
  UserPlus,
} from "lucide-react";

import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { StudentCreateForm } from "@/components/admin/student-create-form";

export const instant = false;

export default async function NewStudentPage() {
  await requireRole(["ADMIN"]);

  const feeSessions = await prisma.feeItem.findMany({
    where: { active: true },
    select: { session: true },
    distinct: ["session"],
    orderBy: { session: "desc" },
  });

  const sessions = feeSessions.map((item) => item.session);

  return (
    <div className="mx-auto w-full max-w-5xl space-y-7 pb-10">
      {/* Navigation */}
      <Link
        href="/admin/students"
        className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        Back to students
      </Link>

      {/* Page heading */}
      <section className="flex items-start gap-4">
        <div className="hidden rounded-2xl bg-primary/10 p-4 text-primary sm:flex">
          <UserPlus className="size-7" />
        </div>

        <div>
          <div className="mb-2 flex items-center gap-2 text-sm text-muted-foreground">
            <GraduationCap className="size-4" />
            Student management
            <span>/</span>
            New student
          </div>

          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Register a student
          </h1>

          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
            Create a student account and set up the student&apos;s fee invoices
            using the available active fee configurations.
          </p>
        </div>
      </section>

      {/* Registration information */}
      <section className="flex items-start gap-3 rounded-xl border border-blue-200/70 bg-blue-50/60 p-4 dark:border-blue-900/60 dark:bg-blue-950/20">
        <ShieldCheck className="mt-0.5 size-5 shrink-0 text-blue-700 dark:text-blue-400" />

        <div>
          <p className="text-sm font-semibold text-blue-900 dark:text-blue-300">
            Administrative registration
          </p>
          <p className="mt-1 text-sm leading-5 text-blue-800/80 dark:text-blue-300/80">
            Ensure the student&apos;s personal and academic information is correct
            before submitting. Invoice generation depends on the active fee
            configuration for the selected academic session.
          </p>
        </div>
      </section>

      {/* Form */}
      <section className="overflow-hidden rounded-2xl border bg-card shadow-sm">
        <div className="border-b px-5 py-5 sm:px-7">
          <h2 className="font-semibold tracking-tight">
            Student information
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Complete the registration details below.
          </p>
        </div>

        <div className="p-5 sm:p-7">
          {sessions.length > 0 ? (
            <StudentCreateForm sessions={sessions} />
          ) : (
            <div className="rounded-xl border border-amber-300/70 bg-amber-50/60 p-5 dark:bg-amber-950/20">
              <h3 className="font-semibold text-amber-900 dark:text-amber-300">
                No active fee sessions available
              </h3>
              <p className="mt-2 text-sm text-amber-800/80 dark:text-amber-300/80">
                Configure and activate at least one fee item before registering
                students with invoice generation.
              </p>

              <Link
                href="/admin/fees"
                className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-amber-900 underline underline-offset-4 dark:text-amber-300"
              >
                Go to fee management
                <ArrowLeft className="size-4 rotate-180" />
              </Link>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

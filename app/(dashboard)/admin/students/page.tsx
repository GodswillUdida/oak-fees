
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  GraduationCap,
  Search,
  UserPlus,
  Users,
  Wallet,
} from "lucide-react";

import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@/generated/prisma/client";

export const instant = false;

const PAGE_SIZE = 20;

const currencyFormatter = new Intl.NumberFormat("en-NG", {
  style: "currency",
  currency: "NGN",
  maximumFractionDigits: 2,
});

const dateFormatter = new Intl.DateTimeFormat("en-NG", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

function formatNaira(amount: Prisma.Decimal) {
  return currencyFormatter.format(amount.toNumber());
}

interface AdminStudentsPageProps {
  searchParams: Promise<{
    q?: string;
    page?: string;
  }>;
}

export default async function AdminStudentsPage({
  searchParams,
}: AdminStudentsPageProps) {
  await requireRole(["ADMIN"]);

  const params = await searchParams;
  const query = params.q?.trim() ?? "";

  const requestedPage = Number(params.page ?? "1");
  const currentPage =
    Number.isSafeInteger(requestedPage) && requestedPage > 0
      ? requestedPage
      : 1;

  const where = query
    ? {
        OR: [
          {
            matricNo: {
              contains: query,
              mode: "insensitive" as const,
            },
          },
          {
            user: {
              fullName: {
                contains: query,
                mode: "insensitive" as const,
              },
            },
          },
          {
            user: {
              email: {
                contains: query,
                mode: "insensitive" as const,
              },
            },
          },
        ],
      }
    : {};

  const totalStudents = await prisma.student.count({ where });

  const totalPages = Math.max(
    1,
    Math.ceil(totalStudents / PAGE_SIZE),
  );

  const safeCurrentPage = Math.min(currentPage, totalPages);

  const students = await prisma.student.findMany({
    where,
    orderBy: {
      matricNo: "asc",
    },
    skip: (safeCurrentPage - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
    include: {
      user: {
        select: {
          fullName: true,
          email: true,
          createdAt: true,
        },
      },
      invoices: {
        select: {
          amountDue: true,
          amountPaid: true,
        },
      },
    },
  });

  const studentsWithBalances = students.map((student) => {
    const totalDue = student.invoices.reduce(
      (total, invoice) => total.plus(invoice.amountDue),
      new Prisma.Decimal(0),
    );

    const totalPaid = student.invoices.reduce(
      (total, invoice) => total.plus(invoice.amountPaid),
      new Prisma.Decimal(0),
    );

    const outstanding = Prisma.Decimal.max(
      totalDue.minus(totalPaid),
      0,
    );

    return {
      ...student,
      outstanding,
    };
  });

  const pageUrl = (page: number) => {
    const url = new URLSearchParams();

    if (query) url.set("q", query);
    url.set("page", String(page));

    return `/admin/students?${url.toString()}`;
  };

  const firstResult =
    totalStudents === 0
      ? 0
      : (safeCurrentPage - 1) * PAGE_SIZE + 1;

  const lastResult = Math.min(
    safeCurrentPage * PAGE_SIZE,
    totalStudents,
  );

  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-7 pb-10">
      {/* Heading */}
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="mb-2 flex items-center gap-2 text-sm text-muted-foreground">
            <Users className="size-4" />
            Administration
            <span>/</span>
            Students
          </div>

          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Student management
          </h1>

          <p className="mt-2 text-sm text-muted-foreground">
            Manage student records and monitor outstanding fee balances.
          </p>
        </div>

        <Link
          href="/admin/students/new"
          className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
        >
          <UserPlus className="size-4" />
          Add student
        </Link>
      </section>

      {/* Summary */}
      <section className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border bg-card p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div className="rounded-xl bg-blue-50 p-3 text-blue-700">
              <GraduationCap className="size-5" />
            </div>
            <span className="text-xs font-medium text-muted-foreground">
              All records
            </span>
          </div>

          <p className="mt-4 text-3xl font-bold tracking-tight tabular-nums">
            {totalStudents.toLocaleString("en-NG")}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            Registered students
          </p>
        </div>

        <div className="rounded-2xl border bg-card p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div className="rounded-xl bg-emerald-50 p-3 text-emerald-700">
              <Wallet className="size-5" />
            </div>
            <span className="text-xs font-medium text-muted-foreground">
              Current results
            </span>
          </div>

          <p className="mt-4 text-3xl font-bold tracking-tight tabular-nums">
            {studentsWithBalances.length.toLocaleString("en-NG")}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            Students displayed on this page
          </p>
        </div>
      </section>

      {/* Directory */}
      <section className="overflow-hidden rounded-2xl border bg-card shadow-sm">
        <div className="space-y-4 border-b p-5 sm:p-6">
          <div>
            <h2 className="font-semibold tracking-tight">
              Student directory
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Search and browse registered student accounts.
            </p>
          </div>

          <form
            action="/admin/students"
            method="GET"
            className="flex flex-col gap-2 sm:flex-row"
          >
            <div className="relative min-w-0 flex-1">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />

              <input
                type="search"
                name="q"
                defaultValue={query}
                placeholder="Search by name, matric number or email..."
                aria-label="Search students"
                className="h-11 w-full rounded-lg border bg-background pl-10 pr-4 text-sm outline-none transition focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>

            <button
              type="submit"
              className="h-11 rounded-lg border bg-background px-5 text-sm font-medium transition-colors hover:bg-muted"
            >
              Search students
            </button>

            {query && (
              <Link
                href="/admin/students"
                className="inline-flex h-11 items-center justify-center rounded-lg px-4 text-sm text-muted-foreground transition-colors hover:bg-muted"
              >
                Clear
              </Link>
            )}
          </form>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-muted-foreground">
              {totalStudents.toLocaleString("en-NG")} student(s) found
              {query ? ` for "${query}"` : ""}
            </p>

            <p className="text-xs text-muted-foreground">
              Showing {firstResult}–{lastResult}
            </p>
          </div>
        </div>

        {studentsWithBalances.length === 0 ? (
          <div className="px-5 py-16 text-center">
            <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-muted">
              <GraduationCap className="size-7 text-muted-foreground" />
            </div>

            <h3 className="mt-4 font-semibold">
              No students found
            </h3>

            <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">
              {query
                ? "Try another name, matriculation number or email address."
                : "Student accounts will appear here when they are registered."}
            </p>

            {query ? (
              <Link
                href="/admin/students"
                className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline"
              >
                <ArrowLeft className="size-4" />
                Clear search
              </Link>
            ) : (
              <Link
                href="/admin/students/new"
                className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline"
              >
                <UserPlus className="size-4" />
                Register first student
              </Link>
            )}
          </div>
        ) : (
          <>
            {/* Mobile cards */}
            <div className="divide-y md:hidden">
              {studentsWithBalances.map((student) => (
                <article
                  key={student.id}
                  className="space-y-4 p-5"
                >
                  <div className="flex items-start gap-3">
                    <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-sm font-semibold text-primary">
                      {student.user.fullName
                        .split(" ")
                        .filter(Boolean)
                        .slice(0, 2)
                        .map((part) => part[0])
                        .join("")
                        .toUpperCase()}
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">
                        {student.user.fullName}
                      </p>
                      <p className="mt-1 break-all text-xs text-muted-foreground">
                        {student.user.email}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-xs text-muted-foreground">
                        Matric number
                      </p>
                      <p className="mt-1 text-sm font-medium">
                        {student.matricNo}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-muted-foreground">
                        Department / Level
                      </p>
                      <p className="mt-1 text-sm font-medium">
                        {student.department} / {student.level}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-muted-foreground">
                        Outstanding balance
                      </p>
                      <p
                        className={`mt-1 text-sm font-semibold ${
                          student.outstanding.greaterThan(0)
                            ? "text-amber-700"
                            : "text-emerald-700"
                        }`}
                      >
                        {formatNaira(student.outstanding)}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-muted-foreground">
                        Registered
                      </p>
                      <p className="mt-1 text-sm font-medium">
                        {dateFormatter.format(student.user.createdAt)}
                      </p>
                    </div>
                  </div>
                </article>
              ))}
            </div>

            {/* Desktop table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-sm">
                <thead className="bg-muted/40 text-left text-muted-foreground">
                  <tr>
                    <th className="px-5 py-4 font-medium">Student</th>
                    <th className="px-5 py-4 font-medium">Matric number</th>
                    <th className="px-5 py-4 font-medium">Department</th>
                    <th className="px-5 py-4 font-medium">Level</th>
                    <th className="px-5 py-4 font-medium">Outstanding</th>
                    <th className="px-5 py-4 font-medium">Registered</th>
                  </tr>
                </thead>

                <tbody className="divide-y">
                  {studentsWithBalances.map((student) => (
                    <tr
                      key={student.id}
                      className="transition-colors hover:bg-muted/30"
                    >
                      <td className="px-5 py-4">
                        <div className="flex min-w-52 items-center gap-3">
                          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-xs font-semibold text-primary">
                            {student.user.fullName
                              .split(" ")
                              .filter(Boolean)
                              .slice(0, 2)
                              .map((part) => part[0])
                              .join("")
                              .toUpperCase()}
                          </div>

                          <div className="min-w-0">
                            <p className="truncate font-medium">
                              {student.user.fullName}
                            </p>
                            <p className="mt-1 truncate text-xs text-muted-foreground">
                              {student.user.email}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="whitespace-nowrap px-5 py-4 font-medium">
                        {student.matricNo}
                      </td>

                      <td className="whitespace-nowrap px-5 py-4">
                        {student.department}
                      </td>

                      <td className="whitespace-nowrap px-5 py-4">
                        {student.level}
                      </td>

                      <td className="whitespace-nowrap px-5 py-4">
                        <span
                          className={`font-semibold ${
                            student.outstanding.greaterThan(0)
                              ? "text-amber-700"
                              : "text-emerald-700"
                          }`}
                        >
                          {formatNaira(student.outstanding)}
                        </span>
                      </td>

                      <td className="whitespace-nowrap px-5 py-4 text-muted-foreground">
                        {dateFormatter.format(student.user.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex flex-col justify-between gap-3 border-t p-4 sm:flex-row sm:items-center sm:px-6">
            <p className="text-sm text-muted-foreground">
              Page {safeCurrentPage} of {totalPages}
            </p>

            <div className="flex items-center gap-2">
              {safeCurrentPage > 1 && (
                <Link
                  href={pageUrl(safeCurrentPage - 1)}
                  className="inline-flex h-9 items-center gap-2 rounded-lg border px-3 text-sm font-medium transition-colors hover:bg-muted"
                >
                  <ArrowLeft className="size-4" />
                  Previous
                </Link>
              )}

              {safeCurrentPage < totalPages && (
                <Link
                  href={pageUrl(safeCurrentPage + 1)}
                  className="inline-flex h-9 items-center gap-2 rounded-lg border px-3 text-sm font-medium transition-colors hover:bg-muted"
                >
                  Next
                  <ArrowRight className="size-4" />
                </Link>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

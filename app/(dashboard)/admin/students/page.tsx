
import Link from 'next/link';
import { Search, UserPlus, GraduationCap } from 'lucide-react';
import { requireRole } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export const instant = false;

const PAGE_SIZE = 20;

interface AdminStudentsPageProps {
  searchParams: Promise<{
    q?: string;
    page?: string;
  }>;
}

function formatNaira(amount: number) {
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    maximumFractionDigits: 2,
  }).format(amount);
}

export default async function AdminStudentsPage({
  searchParams,
}: AdminStudentsPageProps) {
  await requireRole(['ADMIN']);

  const params = await searchParams;
  const query = params.q?.trim() ?? '';

  const requestedPage = Number(params.page ?? '1');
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
              mode: 'insensitive' as const,
            },
          },
          {
            user: {
              fullName: {
                contains: query,
                mode: 'insensitive' as const,
              },
            },
          },
          {
            user: {
              email: {
                contains: query,
                mode: 'insensitive' as const,
              },
            },
          },
        ],
      }
    : {};

  const [totalStudents, students] = await Promise.all([
    prisma.student.count({ where }),

    prisma.student.findMany({
      where,
      orderBy: {
        matricNo: 'asc',
      },
      skip: (currentPage - 1) * PAGE_SIZE,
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
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(totalStudents / PAGE_SIZE));
  const safeCurrentPage = Math.min(currentPage, totalPages);

  const pageStudents =
    safeCurrentPage === currentPage
      ? students
      : await prisma.student.findMany({
          where,
          orderBy: {
            matricNo: 'asc',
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

  const studentsWithBalances = pageStudents.map((student) => {
    const totalDue = student.invoices.reduce(
      (total, invoice) => total + Number(invoice.amountDue),
      0,
    );

    const totalPaid = student.invoices.reduce(
      (total, invoice) => total + Number(invoice.amountPaid),
      0,
    );

    return {
      ...student,
      outstanding: Math.max(0, totalDue - totalPaid),
    };
  });

  function pageUrl(page: number) {
    const search = new URLSearchParams();

    if (query) search.set('q', query);
    search.set('page', String(page));

    return `/admin/students?${search.toString()}`;
  }

  return (
    <div className="space-y-6">
      {/* Heading */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Student Management
          </h1>

          <p className="mt-1 text-sm text-muted-foreground">
            Manage student accounts and monitor their outstanding fees.
          </p>
        </div>

        <Link
          href="/admin/students/new"
          className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:opacity-90"
        >
          <UserPlus className="size-4" />
          Add Student
        </Link>
      </div>

      {/* Summary */}
      <div className="rounded-xl border bg-card p-5">
        <div className="flex items-center gap-4">
          <div className="rounded-lg bg-blue-50 p-3 text-blue-600">
            <GraduationCap className="size-6" />
          </div>

          <div>
            <p className="text-sm text-muted-foreground">
              Registered Students
            </p>

            <p className="text-2xl font-semibold tabular-nums">
              {totalStudents.toLocaleString('en-NG')}
            </p>
          </div>
        </div>
      </div>

      {/* Search */}
      <form
        action="/admin/students"
        method="GET"
        className="flex flex-col gap-3 sm:flex-row"
      >
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />

          <input
            type="search"
            name="q"
            defaultValue={query}
            placeholder="Search name, matric number, or email..."
            className="h-11 w-full rounded-lg border bg-background pl-10 pr-4 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>

        <button
          type="submit"
          className="h-11 rounded-lg border bg-card px-5 text-sm font-medium hover:bg-muted"
        >
          Search
        </button>

        {query && (
          <Link
            href="/admin/students"
            className="inline-flex h-11 items-center justify-center rounded-lg px-4 text-sm text-muted-foreground hover:bg-muted"
          >
            Clear
          </Link>
        )}
      </form>

      {/* Student table */}
      <div className="overflow-hidden rounded-xl border bg-card">
        <div className="border-b p-5">
          <h2 className="font-semibold">Student Directory</h2>

          <p className="mt-1 text-sm text-muted-foreground">
            {totalStudents.toLocaleString('en-NG')} student(s) found
          </p>
        </div>

        {studentsWithBalances.length === 0 ? (
          <div className="px-5 py-14 text-center">
            <GraduationCap className="mx-auto size-9 text-muted-foreground" />

            <h3 className="mt-3 font-semibold">
              No students found
            </h3>

            <p className="mt-1 text-sm text-muted-foreground">
              {query
                ? 'Try a different name, matric number, or email.'
                : 'Student accounts will appear here when created.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b bg-muted/40 text-left">
                <tr>
                  <th className="whitespace-nowrap px-5 py-3 font-medium">
                    Student
                  </th>

                  <th className="whitespace-nowrap px-5 py-3 font-medium">
                    Matric Number
                  </th>

                  <th className="whitespace-nowrap px-5 py-3 font-medium">
                    Department
                  </th>

                  <th className="whitespace-nowrap px-5 py-3 font-medium">
                    Level
                  </th>

                  <th className="whitespace-nowrap px-5 py-3 font-medium">
                    Outstanding
                  </th>

                  <th className="whitespace-nowrap px-5 py-3 font-medium">
                    Registered
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y">
                {studentsWithBalances.map((student) => (
                  <tr key={student.id}>
                    <td className="px-5 py-4">
                      <p className="font-medium">
                        {student.user.fullName}
                      </p>

                      <p className="mt-1 text-xs text-muted-foreground">
                        {student.user.email}
                      </p>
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

                    <td className="whitespace-nowrap px-5 py-4 font-medium">
                      <span
                        className={
                          student.outstanding > 0
                            ? 'text-amber-700'
                            : 'text-emerald-700'
                        }
                      >
                        {formatNaira(student.outstanding)}
                      </span>
                    </td>

                    <td className="whitespace-nowrap px-5 py-4 text-muted-foreground">
                      {new Intl.DateTimeFormat('en-NG', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      }).format(student.user.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t p-4">
            <p className="text-sm text-muted-foreground">
              Page {safeCurrentPage} of {totalPages}
            </p>

            <div className="flex items-center gap-2">
              {safeCurrentPage > 1 && (
                <Link
                  href={pageUrl(safeCurrentPage - 1)}
                  className="rounded-lg border px-3 py-2 text-sm hover:bg-muted"
                >
                  Previous
                </Link>
              )}

              {safeCurrentPage < totalPages && (
                <Link
                  href={pageUrl(safeCurrentPage + 1)}
                  className="rounded-lg border px-3 py-2 text-sm hover:bg-muted"
                >
                  Next
                </Link>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

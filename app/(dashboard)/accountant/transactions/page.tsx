
import Link from 'next/link';
import { Prisma } from '@/generated/prisma/client';
import { prisma } from '@/lib/prisma';
import { requireRole } from '@/lib/auth';

export const instant = false;

const PAGE_SIZE = 20;

const STATUSES = ['PENDING', 'SUCCESS', 'REJECTED'] as const;
const METHODS = ['PAYSTACK', 'TRANSFER'] as const;

type SearchParams = Promise<
  Record<string, string | string[] | undefined>
>;

function formatNaira(amount: number | string) {
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    maximumFractionDigits: 2,
  }).format(Number(amount));
}

function formatLabel(value: string) {
  return value.replaceAll('_', ' ');
}

function getFilter<T extends readonly string[]>(
  value: string | string[] | undefined,
  allowed: T,
): T[number] | undefined {
  return typeof value === 'string' && allowed.includes(value)
    ? (value as T[number])
    : undefined;
}

function buildPageUrl(
  page: number,
  filters: {
    q?: string;
    status?: string;
    method?: string;
  },
) {
  const params = new URLSearchParams();

  params.set('page', String(page));

  if (filters.q) params.set('q', filters.q);
  if (filters.status) params.set('status', filters.status);
  if (filters.method) params.set('method', filters.method);

  return `/accountant/transactions?${params.toString()}`;
}

export default async function AccountantTransactionsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  await requireRole(['ACCOUNTANT', 'ADMIN']);

  const params = await searchParams;

  const q =
    typeof params.q === 'string' ? params.q.trim().slice(0, 100) : '';

  const status = getFilter(params.status, STATUSES);
  const method = getFilter(params.method, METHODS);

  const requestedPage = Number(params.page);
  const currentPage =
    Number.isSafeInteger(requestedPage) && requestedPage > 0
      ? requestedPage
      : 1;

  const searchConditions: Prisma.PaymentWhereInput[] = [];

  if (q) {
    searchConditions.push({
      OR: [
        {
          reference: {
            contains: q,
            mode: 'insensitive',
          },
        },
        {
          allocations: {
            some: {
              invoice: {
                is: {
                  student: {
                    is: {
                      matricNo: {
                        contains: q,
                        mode: 'insensitive',
                      },
                    },
                  },
                },
              },
            },
          },
        },
        {
          allocations: {
            some: {
              invoice: {
                is: {
                  student: {
                    is: {
                      user: {
                        is: {
                          fullName: {
                            contains: q,
                            mode: 'insensitive',
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      ],
    });
  }

  const baseWhere: Prisma.PaymentWhereInput = {
    ...(method ? { method } : {}),
    ...(searchConditions.length
      ? { AND: searchConditions }
      : {}),
  };

  const where: Prisma.PaymentWhereInput = {
    ...baseWhere,
    ...(status ? { status } : {}),
  };

  const [totalCount, payments, successfulSummary, pendingCount, rejectedCount] =
    await Promise.all([
      prisma.payment.count({ where }),

      prisma.payment.findMany({
        where,
        include: {
          allocations: {
            include: {
              invoice: {
                include: {
                  student: {
                    include: {
                      user: {
                        select: {
                          fullName: true,
                          email: true,
                        },
                      },
                    },
                  },
                  feeItem: {
                    select: {
                      name: true,
                      type: true,
                    },
                  },
                },
              },
            },
          },
          reviewedBy: {
            select: {
              fullName: true,
              email: true,
            },
          },
          receipt: {
            select: {
              id: true,
              receiptNo: true,
            },
          },
        },
        orderBy: {
          createdAt: 'desc',
        },
        skip: (currentPage - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
      }),

      prisma.payment.aggregate({
        where: {
          ...baseWhere,
          status: 'SUCCESS',
        },
        _sum: { amount: true },
        _count: { _all: true },
      }),

      prisma.payment.count({
        where: {
          ...baseWhere,
          status: 'PENDING',
        },
      }),

      prisma.payment.count({
        where: {
          ...baseWhere,
          status: 'REJECTED',
        },
      }),
    ]);

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  const safePage = Math.min(currentPage, totalPages);

  const formatDate = (date: Date) =>
    new Intl.DateTimeFormat('en-NG', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(date);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">
          Transaction History
        </h1>
        <p className="mt-1 text-sm text-gray-500">
          Review all student payment transactions and their allocation details.
        </p>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border bg-white p-5">
          <p className="text-sm text-gray-500">Successful collections</p>
          <p className="mt-2 text-2xl font-bold text-emerald-700">
            {formatNaira(successfulSummary._sum.amount?.toString() ?? '0')}
          </p>
          <p className="mt-1 text-xs text-gray-500">
            {successfulSummary._count._all} successful transactions
          </p>
        </div>

        <div className="rounded-xl border bg-white p-5">
          <p className="text-sm text-gray-500">Pending transactions</p>
          <p className="mt-2 text-2xl font-bold text-amber-600">
            {pendingCount.toLocaleString('en-NG')}
          </p>
          <p className="mt-1 text-xs text-gray-500">
            Awaiting payment confirmation or review
          </p>
        </div>

        <div className="rounded-xl border bg-white p-5">
          <p className="text-sm text-gray-500">Rejected transactions</p>
          <p className="mt-2 text-2xl font-bold text-red-600">
            {rejectedCount.toLocaleString('en-NG')}
          </p>
          <p className="mt-1 text-xs text-gray-500">
            Transactions not approved
          </p>
        </div>
      </div>

      {/* Search and filters */}
      <form
        method="GET"
        className="grid grid-cols-1 gap-3 rounded-xl border bg-white p-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <input
          type="search"
          name="q"
          defaultValue={q}
          placeholder="Search name, matric number, reference..."
          className="rounded-lg border px-3 py-2 text-sm lg:col-span-2"
        />

        <select
          name="status"
          defaultValue={status ?? ''}
          className="rounded-lg border px-3 py-2 text-sm"
        >
          <option value="">All statuses</option>
          <option value="PENDING">Pending</option>
          <option value="SUCCESS">Successful</option>
          <option value="REJECTED">Rejected</option>
        </select>

        <select
          name="method"
          defaultValue={method ?? ''}
          className="rounded-lg border px-3 py-2 text-sm"
        >
          <option value="">All payment methods</option>
          <option value="PAYSTACK">Paystack</option>
          <option value="TRANSFER">Bank transfer</option>
        </select>

        <div className="flex gap-2 sm:col-span-2 lg:col-span-4">
          <button
            type="submit"
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
          >
            Apply filters
          </button>

          <Link
            href="/accountant/transactions"
            className="rounded-lg border px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            Reset
          </Link>
        </div>
      </form>

      {/* Transactions */}
      <div className="overflow-hidden rounded-xl border bg-white">
        <div className="flex items-center justify-between border-b p-5">
          <div>
            <h2 className="font-semibold text-gray-900">
              All transactions
            </h2>
            <p className="mt-1 text-xs text-gray-500">
              {totalCount.toLocaleString('en-NG')} matching transactions
            </p>
          </div>
        </div>

        <div className="divide-y">
          {payments.map((payment) => {
            const student = payment.allocations[0]?.invoice.student;
            const isSuccessful = payment.status === 'SUCCESS';
            const isPending = payment.status === 'PENDING';

            return (
              <article key={payment.id} className="space-y-4 p-5">
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                          isSuccessful
                            ? 'bg-emerald-50 text-emerald-700'
                            : isPending
                              ? 'bg-amber-50 text-amber-700'
                              : 'bg-red-50 text-red-700'
                        }`}
                      >
                        {formatLabel(payment.status)}
                      </span>

                      <span className="rounded-full bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-600">
                        {formatLabel(payment.method)}
                      </span>
                    </div>

                    <p className="mt-3 font-semibold text-gray-900">
                      {student?.user.fullName ?? 'Student information unavailable'}
                    </p>

                    <p className="text-xs text-gray-500">
                      {student?.matricNo ?? 'No matric number'}
                      {student
                        ? ` · ${student.department} · ${student.level}`
                        : ''}
                    </p>

                    <p className="mt-2 font-mono text-xs text-gray-500">
                      Ref: {payment.reference}
                    </p>

                    <p className="mt-1 text-xs text-gray-500">
                      Created: {formatDate(payment.createdAt)}
                      {payment.paidAt
                        ? ` · Paid: ${formatDate(payment.paidAt)}`
                        : ''}
                    </p>
                  </div>

                  <div className="text-left sm:text-right">
                    <p className="text-xl font-bold text-gray-900">
                      {formatNaira(payment.amount.toString())}
                    </p>

                    {payment.receipt && (
                      <Link
                        href={`/student/receipts/${payment.receipt.id}`}
                        className="mt-2 inline-block text-sm font-medium text-emerald-700 hover:underline"
                      >
                        Receipt: {payment.receipt.receiptNo}
                      </Link>
                    )}
                  </div>
                </div>

                {/* Allocations */}
                <div className="rounded-lg bg-gray-50 p-4">
                  <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-gray-500">
                    Payment breakdown
                  </p>

                  <div className="space-y-3">
                    {payment.allocations.map((allocation) => {
                      const invoice = allocation.invoice;

                      return (
                        <div
                          key={allocation.id}
                          className="flex flex-col justify-between gap-1 text-sm sm:flex-row sm:items-center"
                        >
                          <div>
                            <p className="font-medium text-gray-800">
                              {invoice.feeItem.name}
                            </p>
                            <p className="text-xs text-gray-500">
                              {invoice.session} · {formatLabel(invoice.semester)}
                              {' · '}
                              {formatLabel(invoice.feeItem.type)}
                            </p>
                          </div>

                          <p className="font-semibold text-gray-900">
                            {formatNaira(allocation.amount.toString())}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Review details */}
                <div className="flex flex-col justify-between gap-2 text-xs text-gray-500 sm:flex-row">
                  <div>
                    {payment.reviewedBy && (
                      <p>
                        Reviewed by: {payment.reviewedBy.fullName}
                        {payment.reviewedAt
                          ? ` · ${formatDate(payment.reviewedAt)}`
                          : ''}
                      </p>
                    )}

                    {payment.rejectReason && (
                      <p className="mt-1 text-red-600">
                        Rejection reason: {payment.rejectReason}
                      </p>
                    )}
                  </div>

                  {payment.method === 'TRANSFER' && payment.proofNote && (
                    <p className="max-w-md wrap-break-words">
                      Transfer note: {payment.proofNote}
                    </p>
                  )}
                </div>
              </article>
            );
          })}

          {!payments.length && (
            <div className="px-5 py-16 text-center">
              <p className="font-medium text-gray-700">
                No transactions found
              </p>
              <p className="mt-1 text-sm text-gray-500">
                Try changing your search or filters.
              </p>
            </div>
          )}
        </div>

        {/* Pagination */}
        {totalCount > 0 && (
          <div className="flex flex-col justify-between gap-3 border-t p-4 sm:flex-row sm:items-center">
            <p className="text-sm text-gray-500">
              Page {safePage} of {totalPages}
            </p>

            <div className="flex gap-2">
              {safePage > 1 && (
                <Link
                  href={buildPageUrl(safePage - 1, { q, status, method })}
                  className="rounded-lg border px-3 py-2 text-sm hover:bg-gray-50"
                >
                  Previous
                </Link>
              )}

              {safePage < totalPages && (
                <Link
                  href={buildPageUrl(safePage + 1, { q, status, method })}
                  className="rounded-lg border px-3 py-2 text-sm hover:bg-gray-50"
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

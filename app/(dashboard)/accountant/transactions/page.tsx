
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

type TransactionFilters = {
  q: string;
  status?: string;
  method?: string;
};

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

function formatDate(date: Date) {
  return new Intl.DateTimeFormat('en-NG', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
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
  filters: TransactionFilters,
) {
  const params = new URLSearchParams();

  params.set('page', String(page));

  if (filters.q) params.set('q', filters.q);
  if (filters.status) params.set('status', filters.status);
  if (filters.method) params.set('method', filters.method);

  return `/accountant/transactions?${params.toString()}`;
}

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    SUCCESS: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
    PENDING: 'bg-amber-50 text-amber-700 ring-amber-600/20',
    REJECTED: 'bg-red-50 text-red-700 ring-red-600/20',
  };

  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${
        styles[status] ?? 'bg-gray-100 text-gray-700 ring-gray-500/20'
      }`}
    >
      {formatLabel(status)}
    </span>
  );
}

function SummaryCard({
  label,
  value,
  description,
  valueClassName = 'text-gray-900',
}: {
  label: string;
  value: string;
  description: string;
  valueClassName?: string;
}) {
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
      <p className="text-sm font-medium text-gray-500">{label}</p>
      <p className={`mt-2 text-2xl font-bold tracking-tight ${valueClassName}`}>
        {value}
      </p>
      <p className="mt-1 text-xs text-gray-500">{description}</p>
    </div>
  );
}

export default async function AccountantTransactionsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  await requireRole(['ACCOUNTANT', 'ADMIN']);

  const params = await searchParams;

  const q =
    typeof params.q === 'string'
      ? params.q.trim().slice(0, 100)
      : '';

  const status = getFilter(params.status, STATUSES);
  const method = getFilter(params.method, METHODS);

  const requestedPage =
    typeof params.page === 'string' ? Number(params.page) : 1;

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

  // These filters define the overall transaction scope.
  // Status is deliberately excluded so summary cards remain
  // consistent when the user selects a specific transaction status.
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

  const [
    totalCount,
    successfulSummary,
    pendingCount,
    rejectedCount,
  ] = await Promise.all([
    prisma.payment.count({ where }),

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

  // Calculate the valid page before fetching records.
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);

  const payments = await prisma.payment.findMany({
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
    orderBy: [
      { createdAt: 'desc' },
      { id: 'desc' },
    ],
    skip: (safePage - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
  });

  const filters: TransactionFilters = {
    q,
    status,
    method,
  };

  const successfulAmount =
    successfulSummary._sum.amount?.toString() ?? '0';

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Page heading */}
      <div>
        <p className="text-sm font-medium text-emerald-700">
          Finance management
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-gray-950 sm:text-3xl">
          Transaction History
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-gray-500">
          Review student payments, transaction statuses, receipts,
          and invoice allocation details.
        </p>
      </div>

      {/* Summary */}
      <section
        aria-label="Transaction summary"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3"
      >
        <SummaryCard
          label="Successful collections"
          value={formatNaira(successfulAmount)}
          description={`${successfulSummary._count._all.toLocaleString('en-NG')} successful transactions`}
          valueClassName="text-emerald-700"
        />

        <SummaryCard
          label="Pending transactions"
          value={pendingCount.toLocaleString('en-NG')}
          description="Awaiting payment confirmation or review"
          valueClassName="text-amber-600"
        />

        <SummaryCard
          label="Rejected transactions"
          value={rejectedCount.toLocaleString('en-NG')}
          description="Transactions not approved"
          valueClassName="text-red-600"
        />
      </section>

      <p className="text-xs text-gray-500">
        Summary figures follow the selected search and payment method.
        They include all statuses, even when a status filter is selected.
      </p>

      {/* Filters */}
      <form
        method="GET"
        className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm"
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2">
            <label
              htmlFor="transaction-search"
              className="mb-1.5 block text-xs font-semibold text-gray-600"
            >
              Search transactions
            </label>
            <input
              id="transaction-search"
              type="search"
              name="q"
              defaultValue={q}
              maxLength={100}
              placeholder="Name, matric number or reference..."
              className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15"
            />
          </div>

          <div>
            <label
              htmlFor="transaction-status"
              className="mb-1.5 block text-xs font-semibold text-gray-600"
            >
              Payment status
            </label>
            <select
              id="transaction-status"
              name="status"
              defaultValue={status ?? ''}
              className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15"
            >
              <option value="">All statuses</option>
              <option value="PENDING">Pending</option>
              <option value="SUCCESS">Successful</option>
              <option value="REJECTED">Rejected</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="transaction-method"
              className="mb-1.5 block text-xs font-semibold text-gray-600"
            >
              Payment method
            </label>
            <select
              id="transaction-method"
              name="method"
              defaultValue={method ?? ''}
              className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15"
            >
              <option value="">All methods</option>
              <option value="PAYSTACK">Paystack</option>
              <option value="TRANSFER">Bank transfer</option>
            </select>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="submit"
            className="rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-500 focus-visible:ring-offset-2"
          >
            Apply filters
          </button>

          <Link
            href="/accountant/transactions"
            className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-700 transition hover:bg-gray-50"
          >
            Reset filters
          </Link>
        </div>
      </form>

      {/* Transaction list */}
      <section className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="flex flex-col gap-2 border-b border-gray-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-semibold text-gray-900">
              Transactions
            </h2>
            <p className="mt-1 text-xs text-gray-500">
              {totalCount.toLocaleString('en-NG')} matching records
            </p>
          </div>

          <p className="text-xs text-gray-500">
            Showing up to {PAGE_SIZE} records per page
          </p>
        </div>

        <div className="divide-y divide-gray-100">
          {payments.map((payment) => {
            const students = [
              ...new Map(
                payment.allocations.map((allocation) => {
                  const student = allocation.invoice.student;

                  return [
                    student.id,
                    {
                      id: student.id,
                      fullName: student.user.fullName,
                      matricNo: student.matricNo,
                      department: student.department,
                      level: student.level,
                    },
                  ];
                }),
              ).values(),
            ];

            return (
              <article
                key={payment.id}
                className="space-y-4 p-5 transition hover:bg-gray-50/60"
              >
                {/* Transaction header */}
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={payment.status} />

                      <span className="rounded-full bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-600">
                        {formatLabel(payment.method)}
                      </span>

                      {students.length > 1 && (
                        <span className="rounded-full bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700">
                          Multiple students
                        </span>
                      )}
                    </div>

                    <div className="mt-3 space-y-1">
                      {students.length > 0 ? (
                        students.map((student) => (
                          <div key={student.id}>
                            <p className="font-semibold text-gray-900">
                              {student.fullName}
                            </p>
                            <p className="text-xs text-gray-500">
                              {student.matricNo}
                              {' · '}
                              {student.department}
                              {' · '}
                              {student.level}
                            </p>
                          </div>
                        ))
                      ) : (
                        <p className="text-sm text-gray-500">
                          Student information unavailable
                        </p>
                      )}
                    </div>

                    <p className="mt-3 break-all font-mono text-xs text-gray-500">
                      Reference: {payment.reference}
                    </p>

                    <p className="mt-1 text-xs text-gray-500">
                      Created: {formatDate(payment.createdAt)}
                      {payment.paidAt && (
                        <>
                          {' · '}
                          Paid: {formatDate(payment.paidAt)}
                        </>
                      )}
                    </p>
                  </div>

                  <div className="sm:text-right">
                    <p className="text-xl font-bold tracking-tight text-gray-950">
                      {formatNaira(payment.amount.toString())}
                    </p>

                    {payment.receipt && (
                      <p className="mt-2 text-sm font-medium text-emerald-700">
                        Receipt: {payment.receipt.receiptNo}
                      </p>
                    )}
                  </div>
                </div>

                {/* Allocations */}
                <div className="rounded-lg border border-gray-100 bg-gray-50 p-4">
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                      Payment breakdown
                    </p>
                    <span className="text-xs text-gray-500">
                      {payment.allocations.length} allocation(s)
                    </span>
                  </div>

                  {payment.allocations.length > 0 ? (
                    <div className="space-y-3">
                      {payment.allocations.map((allocation) => {
                        const invoice = allocation.invoice;

                        return (
                          <div
                            key={allocation.id}
                            className="flex flex-col justify-between gap-1 border-b border-gray-200/70 pb-3 last:border-0 last:pb-0 sm:flex-row sm:items-center"
                          >
                            <div>
                              <p className="text-sm font-medium text-gray-800">
                                {invoice.feeItem.name}
                              </p>
                              <p className="text-xs text-gray-500">
                                {invoice.session}
                                {' · '}
                                {formatLabel(invoice.semester)}
                                {' · '}
                                {formatLabel(invoice.feeItem.type)}
                              </p>
                            </div>

                            <p className="text-sm font-semibold text-gray-900">
                              {formatNaira(allocation.amount.toString())}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-sm text-amber-700">
                      No invoice allocations are attached to this transaction.
                    </p>
                  )}
                </div>

                {/* Review details */}
                {(payment.reviewedBy ||
                  payment.rejectReason ||
                  (payment.method === 'TRANSFER' && payment.proofNote)) && (
                  <div className="flex flex-col justify-between gap-3 text-xs text-gray-500 sm:flex-row">
                    <div className="space-y-1">
                      {payment.reviewedBy && (
                        <p>
                          Reviewed by: {payment.reviewedBy.fullName}
                          {payment.reviewedAt && (
                            <> · {formatDate(payment.reviewedAt)}</>
                          )}
                        </p>
                      )}

                      {payment.rejectReason && (
                        <p className="break-words text-red-600">
                          Rejection reason: {payment.rejectReason}
                        </p>
                      )}
                    </div>

                    {payment.method === 'TRANSFER' &&
                      payment.proofNote && (
                        <p className="max-w-md break-words">
                          Transfer note: {payment.proofNote}
                        </p>
                      )}
                  </div>
                )}
              </article>
            );
          })}

          {payments.length === 0 && (
            <div className="px-5 py-16 text-center">
              <p className="font-semibold text-gray-800">
                No transactions found
              </p>
              <p className="mt-1 text-sm text-gray-500">
                Try changing your search criteria or filters.
              </p>
            </div>
          )}
        </div>

        {/* Pagination */}
        {totalCount > 0 && (
          <nav
            aria-label="Transaction pagination"
            className="flex flex-col justify-between gap-3 border-t border-gray-200 px-5 py-4 sm:flex-row sm:items-center"
          >
            <p className="text-sm text-gray-500">
              Page <span className="font-semibold text-gray-900">{safePage}</span>
              {' '}of{' '}
              <span className="font-semibold text-gray-900">{totalPages}</span>
            </p>

            <div className="flex gap-2">
              {safePage > 1 ? (
                <Link
                  href={buildPageUrl(safePage - 1, filters)}
                  rel="prev"
                  className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50"
                >
                  Previous
                </Link>
              ) : (
                <span className="rounded-lg border border-gray-200 px-4 py-2 text-sm text-gray-400">
                  Previous
                </span>
              )}

              {safePage < totalPages ? (
                <Link
                  href={buildPageUrl(safePage + 1, filters)}
                  rel="next"
                  className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50"
                >
                  Next
                </Link>
              ) : (
                <span className="rounded-lg border border-gray-200 px-4 py-2 text-sm text-gray-400">
                  Next
                </span>
              )}
            </div>
          </nav>
        )}
      </section>
    </div>
  );
}

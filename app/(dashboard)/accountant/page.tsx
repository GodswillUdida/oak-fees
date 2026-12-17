
import Link from 'next/link';
import {
  ArrowRight,
  CheckCircle2,
  Clock3,
  FileText,
  ReceiptText,
  Wallet,
  XCircle,
} from 'lucide-react';
import { requireRole } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export const instant = false;

function formatNaira(amount: number) {
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    maximumFractionDigits: 2,
  }).format(amount);
}

function formatDate(date: Date) {
  return new Intl.DateTimeFormat('en-NG', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export default async function AccountantDashboard() {
  await requireRole(['ACCOUNTANT']);

  const [
    successfulPayments,
    pendingTransfers,
    rejectedTransfers,
    outstandingInvoices,
    recentPayments,
  ] = await Promise.all([
    prisma.payment.aggregate({
      where: {
        status: 'SUCCESS',
      },
      _sum: {
        amount: true,
      },
      _count: {
        id: true,
      },
    }),

    prisma.payment.aggregate({
      where: {
        method: 'TRANSFER',
        status: 'PENDING',
      },
      _sum: {
        amount: true,
      },
      _count: {
        id: true,
      },
    }),

    prisma.payment.count({
      where: {
        method: 'TRANSFER',
        status: 'REJECTED',
      },
    }),

    prisma.invoice.aggregate({
      where: {
        status: {
          in: ['UNPAID', 'PARTIAL'],
        },
      },
      _sum: {
        amountDue: true,
        amountPaid: true,
      },
      _count: {
        id: true,
      },
    }),

    prisma.payment.findMany({
      where: {
        status: 'SUCCESS',
      },
      include: {
        allocations: {
          include: {
            invoice: {
              include: {
                student: {
                  include: {
                    user: true,
                  },
                },
                feeItem: true,
              },
            },
          },
        },
      },
      orderBy: [
        { paidAt: 'desc' },
        { createdAt: 'desc' },
      ],
      take: 8,
    }),
  ]);

  const collectedAmount = Number(successfulPayments._sum.amount ?? 0);
  const pendingAmount = Number(pendingTransfers._sum.amount ?? 0);

  const outstandingAmount =
    Number(outstandingInvoices._sum.amountDue ?? 0) -
    Number(outstandingInvoices._sum.amountPaid ?? 0);

  const stats = [
    {
      label: 'Total Collected',
      value: formatNaira(collectedAmount),
      description: `${successfulPayments._count.id.toLocaleString('en-NG')} successful transactions`,
      icon: Wallet,
      iconClass: 'bg-emerald-50 text-emerald-600',
    },
    {
      label: 'Outstanding Fees',
      value: formatNaira(outstandingAmount),
      description: `${outstandingInvoices._count.id.toLocaleString('en-NG')} unpaid or partially paid invoices`,
      icon: FileText,
      iconClass: 'bg-blue-50 text-blue-600',
    },
    {
      label: 'Pending Transfers',
      value: pendingTransfers._count.id.toLocaleString('en-NG'),
      description: `${formatNaira(pendingAmount)} awaiting review`,
      icon: Clock3,
      iconClass: 'bg-amber-50 text-amber-600',
    },
    {
      label: 'Successful Payments',
      value: successfulPayments._count.id.toLocaleString('en-NG'),
      description: 'Confirmed transactions',
      icon: CheckCircle2,
      iconClass: 'bg-emerald-50 text-emerald-600',
    },
    {
      label: 'Rejected Transfers',
      value: rejectedTransfers.toLocaleString('en-NG'),
      description: 'Transfers not approved',
      icon: XCircle,
      iconClass: 'bg-rose-50 text-rose-600',
    },
  ];

  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-8">
      {/* Page heading */}
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <span>Workspace</span>
            <span>/</span>
            <span className="font-medium text-foreground">Accountant</span>
          </div>

          <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
            Accountant Dashboard
          </h1>

          <p className="mt-1 text-sm text-muted-foreground">
            Monitor financial activity, review student payments, and track
            outstanding fees.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/accountant/collections"
            className="inline-flex items-center justify-center gap-2 rounded-lg border bg-background px-4 py-2.5 text-sm font-medium transition-colors hover:bg-muted"
          >
            <Wallet className="size-4" />
            Collection Analytics
          </Link>
          <Link
            href="/accountant/transactions"
            className="inline-flex items-center justify-center gap-2 rounded-lg border bg-background px-4 py-2.5 text-sm font-medium transition-colors hover:bg-muted"
          >
            <ReceiptText className="size-4" />
            Transactions
          </Link>

          <Link
            href="/accountant/payments"
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
          >
            Review Payments
            <ArrowRight className="size-4" />
          </Link>
        </div>
      </section>

      {/* Financial summary */}
      <section>
        <div className="mb-4">
          <h2 className="font-semibold tracking-tight">Financial Overview</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Current payment and invoice position.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-5">
          {stats.map((stat) => {
            const Icon = stat.icon;

            return (
              <div
                key={stat.label}
                className="min-w-0 rounded-xl border bg-card p-5 shadow-sm"
              >
                <div className="flex items-start justify-between gap-3">
                  <p className="text-sm font-medium text-muted-foreground">
                    {stat.label}
                  </p>

                  <div className={`shrink-0 rounded-lg p-2 ${stat.iconClass}`}>
                    <Icon className="size-4" />
                  </div>
                </div>

                <p className="mt-4 break-words text-2xl font-semibold tracking-tight">
                  {stat.value}
                </p>

                <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                  {stat.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Pending transfers alert */}
      {pendingTransfers._count.id > 0 && (
        <section className="flex flex-col gap-4 rounded-xl border border-amber-200 bg-amber-50/70 p-5 sm:flex-row sm:items-center sm:justify-between dark:border-amber-900 dark:bg-amber-950/20">
          <div className="flex items-start gap-3">
            <div className="rounded-lg bg-amber-100 p-2 text-amber-700 dark:bg-amber-900/40 dark:text-amber-400">
              <Clock3 className="size-5" />
            </div>

            <div>
              <h2 className="font-semibold text-amber-950 dark:text-amber-300">
                Transfers require your attention
              </h2>

              <p className="mt-1 text-sm text-amber-900/80 dark:text-amber-400">
                {pendingTransfers._count.id.toLocaleString('en-NG')} transfer(s)
                totaling {formatNaira(pendingAmount)} are awaiting review.
              </p>
            </div>
          </div>

          <Link
            href="/accountant/payments"
            className="inline-flex shrink-0 items-center gap-2 text-sm font-semibold text-amber-900 hover:underline dark:text-amber-300"
          >
            Review transfers
            <ArrowRight className="size-4" />
          </Link>
        </section>
      )}

      {/* Recent successful payments */}
      <section className="overflow-hidden rounded-xl border bg-card shadow-sm">
        <div className="flex flex-col justify-between gap-3 border-b p-5 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-semibold tracking-tight">
              Recent Successful Payments
            </h2>

            <p className="mt-1 text-sm text-muted-foreground">
              The latest confirmed student transactions.
            </p>
          </div>

          <Link
            href="/accountant/transactions"
            className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
          >
            View transaction history
            <ArrowRight className="size-4" />
          </Link>
        </div>

        {recentPayments.length === 0 ? (
          <div className="px-5 py-14 text-center">
            <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-muted">
              <ReceiptText className="size-6 text-muted-foreground" />
            </div>

            <h3 className="mt-4 font-medium">No successful payments yet</h3>

            <p className="mt-1 text-sm text-muted-foreground">
              Confirmed student transactions will appear here.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[850px] text-sm">
              <thead className="border-b bg-muted/40 text-left">
                <tr>
                  <th className="px-5 py-3 font-medium">Student</th>
                  <th className="px-5 py-3 font-medium">Reference</th>
                  <th className="px-5 py-3 font-medium">Fee Items</th>
                  <th className="px-5 py-3 font-medium">Method</th>
                  <th className="px-5 py-3 font-medium">Date</th>
                  <th className="px-5 py-3 text-right font-medium">Amount</th>
                </tr>
              </thead>

              <tbody className="divide-y">
                {recentPayments.map((payment) => {
                  const students = [
                    ...new Map(
                      payment.allocations.map((allocation) => {
                        const student = allocation.invoice.student;

                        return [
                          student.id,
                          {
                            id: student.id,
                            name: student.user.fullName,
                            matricNo: student.matricNo,
                          },
                        ];
                      }),
                    ).values(),
                  ];

                  const feeNames = [
                    ...new Set(
                      payment.allocations.map(
                        (allocation) => allocation.invoice.feeItem.name,
                      ),
                    ),
                  ];

                  return (
                    <tr
                      key={payment.id}
                      className="transition-colors hover:bg-muted/30"
                    >
                      <td className="px-5 py-4">
                        {students.length === 1 ? (
                          <>
                            <p className="font-medium">
                              {students[0].name}
                            </p>
                            <p className="mt-1 text-xs text-muted-foreground">
                              {students[0].matricNo}
                            </p>
                          </>
                        ) : students.length > 1 ? (
                          <>
                            <p className="font-medium">Multiple students</p>
                            <p className="mt-1 text-xs text-muted-foreground">
                              {students.length} students
                            </p>
                          </>
                        ) : (
                          <>
                            <p className="font-medium">Unallocated payment</p>
                            <p className="mt-1 text-xs text-muted-foreground">
                              No invoice allocation
                            </p>
                          </>
                        )}
                      </td>

                      <td className="px-5 py-4 font-mono text-xs">
                        {payment.reference}
                      </td>

                      <td className="max-w-[220px] px-5 py-4">
                        <span className="line-clamp-2 text-muted-foreground">
                          {feeNames.length > 0 ? feeNames.join(', ') : '—'}
                        </span>
                      </td>

                      <td className="whitespace-nowrap px-5 py-4">
                        {payment.method === 'PAYSTACK'
                          ? 'Paystack'
                          : 'Bank Transfer'}
                      </td>

                      <td className="whitespace-nowrap px-5 py-4 text-muted-foreground">
                        {formatDate(payment.paidAt ?? payment.createdAt)}
                      </td>

                      <td className="whitespace-nowrap px-5 py-4 text-right font-semibold tabular-nums">
                        {formatNaira(Number(payment.amount))}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Accounting note */}
      <p className="text-xs leading-relaxed text-muted-foreground">
        Total Collected represents the gross amount of successful payment
        records. Outstanding Fees represents the remaining balances on unpaid
        and partially paid invoices. These figures measure different aspects
        of the payment process.
      </p>
    </div>
  );
}

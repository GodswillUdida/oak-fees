
import Link from 'next/link';
import {
  ArrowRight,
  CheckCircle2,
  Clock3,
  ReceiptText,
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

    prisma.payment.findMany({
      where: {
        status: 'SUCCESS',
      },
      include: {
        receipt: true,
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
      orderBy: {
        paidAt: 'desc',
      },
      take: 6,
    }),
  ]);

  const collectedAmount = Number(successfulPayments._sum.amount ?? 0);
  const pendingAmount = Number(pendingTransfers._sum.amount ?? 0);

  const stats = [
    {
      label: 'Total Collected',
      value: formatNaira(collectedAmount),
      description: `${successfulPayments._count.id} successful transactions`,
      icon: CheckCircle2,
      iconClass: 'text-emerald-600 bg-emerald-50',
    },
    {
      label: 'Pending Transfers',
      value: pendingTransfers._count.id.toLocaleString('en-NG'),
      description: `${formatNaira(pendingAmount)} awaiting review`,
      icon: Clock3,
      iconClass: 'text-amber-600 bg-amber-50',
    },
    {
      label: 'Successful Payments',
      value: successfulPayments._count.id.toLocaleString('en-NG'),
      description: 'Confirmed transactions',
      icon: ReceiptText,
      iconClass: 'text-blue-600 bg-blue-50',
    },
    {
      label: 'Rejected Transfers',
      value: rejectedTransfers.toLocaleString('en-NG'),
      description: 'Transfers not approved',
      icon: XCircle,
      iconClass: 'text-rose-600 bg-rose-50',
    },
  ];

  return (
    <div className="space-y-8">
      {/* Page heading */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Accountant Dashboard
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Monitor payments, review bank transfers, and track collections.
          </p>
        </div>

        <Link
          href="/accountant/payments"
          className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:opacity-90"
        >
          Review Payments
          <ArrowRight className="size-4" />
        </Link>
      </div>

      {/* Summary cards */}
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon;

          return (
            <div
              key={stat.label}
              className="rounded-xl border bg-card p-5"
            >
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-muted-foreground">
                  {stat.label}
                </p>

                <div className={`rounded-lg p-2 ${stat.iconClass}`}>
                  <Icon className="size-5" />
                </div>
              </div>

              <p className="mt-4 text-2xl font-semibold tracking-tight">
                {stat.value}
              </p>

              <p className="mt-1 text-xs text-muted-foreground">
                {stat.description}
              </p>
            </div>
          );
        })}
      </div>

      {/* Pending transfers notice */}
      {pendingTransfers._count.id > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-amber-200 bg-amber-50 p-5">
          <div>
            <h2 className="font-semibold text-amber-900">
              Transfers require your attention
            </h2>
            <p className="mt-1 text-sm text-amber-800">
              {pendingTransfers._count.id} transfer(s), totaling{' '}
              {formatNaira(pendingAmount)}, are awaiting review.
            </p>
          </div>

          <Link
            href="/accountant/payments"
            className="text-sm font-semibold text-amber-900 underline underline-offset-4"
          >
            Review now
          </Link>
        </div>
      )}

      {/* Recent payments */}
      <section className="overflow-hidden rounded-xl border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b p-5">
          <div>
            <h2 className="font-semibold">Recent Successful Payments</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Latest confirmed student transactions.
            </p>
          </div>

          <Link
            href="/accountant/payments"
            className="text-sm font-medium text-primary hover:underline"
          >
            View payments
          </Link>
        </div>

        {recentPayments.length === 0 ? (
          <div className="px-5 py-12 text-center">
            <ReceiptText className="mx-auto size-8 text-muted-foreground" />
            <p className="mt-3 font-medium">No successful payments yet</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Confirmed student payments will appear here.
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
                    Reference
                  </th>
                  <th className="whitespace-nowrap px-5 py-3 font-medium">
                    Fee Items
                  </th>
                  <th className="whitespace-nowrap px-5 py-3 font-medium">
                    Method
                  </th>
                  <th className="whitespace-nowrap px-5 py-3 font-medium">
                    Date
                  </th>
                  <th className="whitespace-nowrap px-5 py-3 text-right font-medium">
                    Amount
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y">
                {recentPayments.map((payment) => {
                  const firstAllocation = payment.allocations[0];
                  const student = firstAllocation?.invoice.student;

                  const feeNames = [
                    ...new Set(
                      payment.allocations.map(
                        (allocation) => allocation.invoice.feeItem.name,
                      ),
                    ),
                  ];

                  return (
                    <tr key={payment.id}>
                      <td className="whitespace-nowrap px-5 py-4">
                        <p className="font-medium">
                          {student?.user.fullName ?? 'Unknown student'}
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {student?.matricNo ?? '—'}
                        </p>
                      </td>

                      <td className="whitespace-nowrap px-5 py-4 font-mono text-xs">
                        {payment.reference}
                      </td>

                      <td className="px-5 py-4">
                        {feeNames.join(', ')}
                      </td>

                      <td className="whitespace-nowrap px-5 py-4">
                        {payment.method === 'PAYSTACK'
                          ? 'Paystack'
                          : 'Bank Transfer'}
                      </td>

                      <td className="whitespace-nowrap px-5 py-4 text-muted-foreground">
                        {formatDate(payment.paidAt ?? payment.createdAt)}
                      </td>

                      <td className="whitespace-nowrap px-5 py-4 text-right font-medium">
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
    </div>
  );
}

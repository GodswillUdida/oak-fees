
import Link from 'next/link';
import { redirect } from 'next/navigation';
import {
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  Clock3,
  CreditCard,
  FileText,
  GraduationCap,
  Wallet,
} from 'lucide-react';

import { requireRole } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { Prisma } from '@/generated/prisma/client';

export const instant = false;

function formatNaira(value: Prisma.Decimal | string | number) {
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    maximumFractionDigits: 2,
  }).format(Number(value));
}

function formatDate(value: Date) {
  return new Intl.DateTimeFormat('en-NG', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(value);
}

function getSemesterLabel(semester: string) {
  return semester === 'FIRST' ? 'First Semester' : 'Second Semester';
}

function getStatusStyles(status: string) {
  switch (status) {
    case 'PAID':
    case 'SUCCESS':
      return 'bg-emerald-50 text-emerald-700';
    case 'PARTIAL':
    case 'PENDING':
      return 'bg-amber-50 text-amber-700';
    case 'REJECTED':
      return 'bg-red-50 text-red-700';
    default:
      return 'bg-slate-100 text-slate-600';
  }
}

export default async function StudentDashboard() {
  const user = await requireRole(['STUDENT']);

  if (!user.student) {
    redirect('/login');
  }

  const student = user.student;

  const [invoices, recentPayments] = await Promise.all([
    prisma.invoice.findMany({
      where: {
        studentId: student.id,
      },
      include: {
        feeItem: {
          select: {
            name: true,
            type: true,
          },
        },
      },
      orderBy: [
        { session: 'desc' },
        { semester: 'asc' },
        { createdAt: 'asc' },
      ],
    }),

    prisma.payment.findMany({
      where: {
        allocations: {
          some: {
            invoice: {
              is: {
                studentId: student.id,
              },
            },
          },
        },
      },
      include: {
        receipt: {
          select: {
            receiptNo: true,
          },
        },
        allocations: {
          include: {
            invoice: {
              include: {
                feeItem: {
                  select: {
                    name: true,
                  },
                },
              },
            },
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
      take: 5,
    }),
  ]);

  // Use Decimal arithmetic for monetary calculations.
  const totalDue = invoices.reduce(
    (total, invoice) => total.plus(invoice.amountDue),
    new Prisma.Decimal(0),
  );

  const totalPaid = invoices.reduce(
    (total, invoice) => total.plus(invoice.amountPaid),
    new Prisma.Decimal(0),
  );

  const outstanding = totalDue.minus(totalPaid);

  const paidCount = invoices.filter(
    (invoice) => invoice.status === 'PAID',
  ).length;

  const pendingCount = invoices.filter(
    (invoice) => invoice.status === 'PARTIAL',
  ).length;

  // Group invoices by academic session and semester.
  const groupedInvoices = new Map<string, typeof invoices>();

  for (const invoice of invoices) {
    const key = `${invoice.session}-${invoice.semester}`;
    const existing = groupedInvoices.get(key) ?? [];

    existing.push(invoice);
    groupedInvoices.set(key, existing);
  }

  return (
    <div className="space-y-8">
      {/* Page heading */}
      <section>
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <GraduationCap className="size-4" />
          Student portal
        </div>

        <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
          Welcome back, {user.fullName.split(' ')[0]}
        </h1>

        <p className="mt-1 text-sm text-muted-foreground">
          View your school fees, track payments, and access your receipts.
        </p>

        <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm">
          <span className="font-medium text-slate-700">
            {student.matricNo}
          </span>
          <span className="text-muted-foreground">
            {student.department}
          </span>
          <span className="text-muted-foreground">
            {student.level}
          </span>
        </div>
      </section>

      {/* Financial overview */}
      <section>
        <h2 className="mb-4 text-lg font-semibold text-slate-900">
          Financial overview
        </h2>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-xl border bg-white p-5">
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">
                Total fees
              </p>
              <Wallet className="size-5 text-slate-400" />
            </div>
            <p className="mt-3 text-2xl font-bold text-slate-900">
              {formatNaira(totalDue)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Total amount invoiced
            </p>
          </div>

          <div className="rounded-xl border bg-white p-5">
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">
                Total paid
              </p>
              <CheckCircle2 className="size-5 text-emerald-600" />
            </div>
            <p className="mt-3 text-2xl font-bold text-emerald-700">
              {formatNaira(totalPaid)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Confirmed payments only
            </p>
          </div>

          <div className="rounded-xl border bg-white p-5">
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">
                Outstanding
              </p>
              <CreditCard className="size-5 text-amber-600" />
            </div>
            <p className="mt-3 text-2xl font-bold text-amber-700">
              {formatNaira(outstanding)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Remaining balance
            </p>
          </div>

          <div className="rounded-xl border bg-white p-5">
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">
                Paid invoices
              </p>
              <FileText className="size-5 text-slate-400" />
            </div>
            <p className="mt-3 text-2xl font-bold text-slate-900">
              {paidCount}
              <span className="ml-1 text-sm font-normal text-muted-foreground">
                / {invoices.length}
              </span>
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {pendingCount} partially paid
            </p>
          </div>
        </div>
      </section>

      {/* Invoices */}
      <section>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              My invoices
            </h2>
            <p className="text-sm text-muted-foreground">
              Fees assigned to your academic sessions and semesters.
            </p>
          </div>

          <Link
            href="/student/receipts"
            className="inline-flex items-center gap-2 text-sm font-medium text-slate-700 hover:text-slate-950"
          >
            View receipts
            <ArrowUpRight className="size-4" />
          </Link>
        </div>

        {groupedInvoices.size === 0 ? (
          <div className="rounded-xl border border-dashed bg-white px-6 py-12 text-center">
            <BookOpen className="mx-auto size-9 text-slate-400" />
            <h3 className="mt-3 font-semibold text-slate-900">
              No invoices available
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Your fee invoices will appear here once they have been assigned.
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {Array.from(groupedInvoices.entries()).map(([key, group]) => {
              const firstInvoice = group[0];

              if (!firstInvoice) return null;

              const semesterDue = group.reduce(
                (total, invoice) => total.plus(invoice.amountDue),
                new Prisma.Decimal(0),
              );

              const semesterPaid = group.reduce(
                (total, invoice) => total.plus(invoice.amountPaid),
                new Prisma.Decimal(0),
              );

              const semesterOutstanding = semesterDue.minus(semesterPaid);

              return (
                <div
                  key={key}
                  className="overflow-hidden rounded-xl border bg-white"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b bg-slate-50 px-5 py-4">
                    <div>
                      <h3 className="font-semibold text-slate-900">
                        {firstInvoice.session}
                      </h3>
                      <p className="text-sm text-muted-foreground">
                        {getSemesterLabel(firstInvoice.semester)}
                      </p>
                    </div>

                    <div className="text-right">
                      <p className="text-sm font-semibold text-slate-900">
                        {formatNaira(semesterOutstanding)}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Outstanding balance
                      </p>
                    </div>
                  </div>

                  <div className="divide-y">
                    {group.map((invoice) => {
                      const remaining = invoice.amountDue.minus(
                        invoice.amountPaid,
                      );

                      const progress =
                        invoice.amountDue.greaterThan(0)
                          ? Math.min(
                              100,
                              Math.round(
                                (invoice.amountPaid.toNumber() /
                                  invoice.amountDue.toNumber()) *
                                  100,
                              ),
                            )
                          : 0;

                      return (
                        <div
                          key={invoice.id}
                          className="flex flex-col gap-4 px-5 py-5 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h4 className="font-medium text-slate-900">
                                {invoice.feeItem.name}
                              </h4>

                              <span
                                className={`rounded-full px-2.5 py-1 text-xs font-medium ${getStatusStyles(invoice.status)}`}
                              >
                                {invoice.status}
                              </span>
                            </div>

                            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                              <span>
                                Fee: {formatNaira(invoice.amountDue)}
                              </span>
                              <span>
                                Paid: {formatNaira(invoice.amountPaid)}
                              </span>
                              <span>
                                Balance: {formatNaira(remaining)}
                              </span>
                            </div>

                            <div className="mt-3 h-1.5 max-w-md overflow-hidden rounded-full bg-slate-100">
                              <div
                                className="h-full rounded-full bg-emerald-500"
                                style={{ width: `${progress}%` }}
                              />
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-3">
                            {remaining.greaterThan(0) ? (
                              <Link
                                href={`/student/pay/${invoice.id}`}
                                className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-slate-700"
                              >
                                Pay now
                                <ArrowUpRight className="size-4" />
                              </Link>
                            ) : (
                              <span className="inline-flex items-center gap-2 text-sm font-medium text-emerald-700">
                                <CheckCircle2 className="size-4" />
                                Completed
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Recent payments */}
      <section>
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Recent payments
            </h2>
            <p className="text-sm text-muted-foreground">
              Your latest payment activity.
            </p>
          </div>

          <Link
            href="/student/receipts"
            className="text-sm font-medium text-slate-700 hover:text-slate-950"
          >
            All receipts
          </Link>
        </div>

        <div className="overflow-hidden rounded-xl border bg-white">
          {recentPayments.length === 0 ? (
            <div className="px-6 py-10 text-center">
              <Clock3 className="mx-auto size-8 text-slate-400" />
              <p className="mt-3 text-sm text-muted-foreground">
                You have not made any payments yet.
              </p>
            </div>
          ) : (
            <div className="divide-y">
              {recentPayments.map((payment) => (
                <div
                  key={payment.id}
                  className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-slate-900">
                      {payment.allocations
                        .map((allocation) => allocation.invoice.feeItem.name)
                        .join(', ')}
                    </p>
                    <p className="mt-1 break-all text-xs text-muted-foreground">
                      {payment.reference}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {formatDate(payment.createdAt)} · {payment.method}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-3 sm:flex-col sm:items-end">
                    <p className="font-semibold text-slate-900">
                      {formatNaira(payment.amount)}
                    </p>

                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-medium ${getStatusStyles(payment.status)}`}
                    >
                      {payment.status}
                    </span>

                    {payment.receipt && (
                      <span className="text-xs text-emerald-700">
                        {payment.receipt.receiptNo}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

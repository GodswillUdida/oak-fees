
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Clock3,
  FileText,
  GraduationCap,
  ReceiptText,
  Settings2,
  Users,
  Wallet,
} from "lucide-react";

import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@/generated/prisma/client";

export const instant = false;

const nairaFormatter = new Intl.NumberFormat("en-NG", {
  style: "currency",
  currency: "NGN",
  maximumFractionDigits: 2,
});

const dateFormatter = new Intl.DateTimeFormat("en-NG", {
  dateStyle: "medium",
  timeStyle: "short",
});

function formatNaira(amount: Prisma.Decimal) {
  return nairaFormatter.format(amount.toNumber());
}

function formatDate(date: Date) {
  return dateFormatter.format(date);
}

function getStatusStyles(status: string) {
  switch (status) {
    case "SUCCESS":
      return "bg-emerald-50 text-emerald-700 ring-emerald-600/20";
    case "PENDING":
      return "bg-amber-50 text-amber-700 ring-amber-600/20";
    case "REJECTED":
      return "bg-rose-50 text-rose-700 ring-rose-600/20";
    default:
      return "bg-muted text-muted-foreground ring-border";
  }
}

export default async function AdminDashboard() {
  await requireRole(["ADMIN"]);

  const [
    studentCount,
    staffCount,
    activeFeeCount,
    invoiceTotals,
    successfulPayments,
    pendingTransfers,
    recentPayments,
  ] = await Promise.all([
    prisma.student.count(),

    prisma.user.count({
      where: { role: "ACCOUNTANT" },
    }),

    prisma.feeItem.count({
      where: { active: true },
    }),

    prisma.invoice.aggregate({
      _sum: {
        amountDue: true,
        amountPaid: true,
      },
    }),

    prisma.payment.aggregate({
      where: { status: "SUCCESS" },
      _sum: { amount: true },
      _count: { id: true },
    }),

    prisma.payment.aggregate({
      where: {
        method: "TRANSFER",
        status: "PENDING",
      },
      _sum: { amount: true },
      _count: { id: true },
    }),

    prisma.payment.findMany({
      take: 8,
      orderBy: { createdAt: "desc" },
      include: {
        allocations: {
          include: {
            invoice: {
              include: {
                student: {
                  include: {
                    user: {
                      select: { fullName: true },
                    },
                  },
                },
                feeItem: {
                  select: { name: true },
                },
              },
            },
          },
        },
      },
    }),
  ]);

  const totalCollected =
    successfulPayments._sum.amount ?? new Prisma.Decimal(0);

  const totalBilled =
    invoiceTotals._sum.amountDue ?? new Prisma.Decimal(0);

  const allocatedAmount =
    invoiceTotals._sum.amountPaid ?? new Prisma.Decimal(0);

  const outstandingBalance = totalBilled.minus(allocatedAmount);

  const pendingAmount =
    pendingTransfers._sum.amount ?? new Prisma.Decimal(0);

  const collectionRate =
    totalBilled.greaterThan(0)
      ? Math.min(
          100,
          Math.max(
            0,
            (allocatedAmount.toNumber() / totalBilled.toNumber()) * 100,
          ),
        )
      : 0;

  const primaryStats = [
    {
      label: "Total Collected",
      value: formatNaira(totalCollected),
      description: `${successfulPayments._count.id.toLocaleString("en-NG")} successful payments`,
      icon: Wallet,
      iconClass: "bg-emerald-50 text-emerald-700",
    },
    {
      label: "Outstanding Balance",
      value: formatNaira(outstandingBalance),
      description: "Remaining across all invoices",
      icon: ReceiptText,
      iconClass: "bg-amber-50 text-amber-700",
    },
  ];

  const secondaryStats = [
    {
      label: "Total Students",
      value: studentCount.toLocaleString("en-NG"),
      icon: GraduationCap,
    },
    {
      label: "Pending Transfers",
      value: pendingTransfers._count.id.toLocaleString("en-NG"),
      icon: Clock3,
    },
    {
      label: "Active Fee Items",
      value: activeFeeCount.toLocaleString("en-NG"),
      icon: Settings2,
    },
    {
      label: "Accountants",
      value: staffCount.toLocaleString("en-NG"),
      icon: Users,
    },
  ];

  const shortcuts = [
    {
      title: "Student Management",
      description: "Create, manage and view student accounts.",
      href: "/admin/students",
      icon: GraduationCap,
      iconClass: "bg-blue-50 text-blue-700",
    },
    {
      title: "Fee Management",
      description: "Configure school fees and study materials.",
      href: "/admin/fees",
      icon: Settings2,
      iconClass: "bg-violet-50 text-violet-700",
    },
    {
      title: "Fee Collection Analytics",
      description: "Compare departmental collections and student payment status.",
      href: "/admin/collections",
      icon: ReceiptText,
      iconClass: "bg-emerald-50 text-emerald-700",
    },
    {
      title: "Financial Reports",
      description: "Review payment and bursary reports.",
      href: "/admin/reports",
      icon: FileText,
      iconClass: "bg-emerald-50 text-emerald-700",
    },
  ];

  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-8 pb-10">
      {/* Page heading */}
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-sm font-medium text-muted-foreground">
            Administration
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
            Dashboard overview
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Monitor school fees, student accounts and bursary operations.
          </p>
        </div>

        <Link
          href="/admin/reports"
          className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
        >
          View reports
          <ArrowUpRight className="size-4" />
        </Link>
      </section>

      {/* Main financial metrics */}
      <section className="grid gap-4 lg:grid-cols-2">
        {primaryStats.map((stat) => {
          const Icon = stat.icon;

          return (
            <div
              key={stat.label}
              className="rounded-2xl border bg-card p-5 shadow-sm sm:p-6"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">
                    {stat.label}
                  </p>
                  <p className="mt-3 break-words text-2xl font-bold tracking-tight sm:text-3xl">
                    {stat.value}
                  </p>
                  <p className="mt-2 text-xs text-muted-foreground">
                    {stat.description}
                  </p>
                </div>

                <div
                  className={`rounded-xl p-3 ${stat.iconClass}`}
                >
                  <Icon className="size-5" />
                </div>
              </div>
            </div>
          );
        })}
      </section>

      {/* Financial overview */}
      <section className="rounded-2xl border bg-card p-5 shadow-sm sm:p-6">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-semibold tracking-tight">
              Financial overview
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Invoice balances and overall collection progress.
            </p>
          </div>
          <span className="text-xs text-muted-foreground">
            All invoices
          </span>
        </div>

        <div className="mt-6 grid gap-6 sm:grid-cols-3">
          <div>
            <p className="text-xs font-medium text-muted-foreground">
              Total billed
            </p>
            <p className="mt-2 break-words text-lg font-bold sm:text-xl">
              {formatNaira(totalBilled)}
            </p>
          </div>

          <div>
            <p className="text-xs font-medium text-muted-foreground">
              Allocated to invoices
            </p>
            <p className="mt-2 break-words text-lg font-bold text-emerald-700 sm:text-xl">
              {formatNaira(allocatedAmount)}
            </p>
          </div>

          <div>
            <p className="text-xs font-medium text-muted-foreground">
              Outstanding
            </p>
            <p className="mt-2 break-words text-lg font-bold text-amber-700 sm:text-xl">
              {formatNaira(outstandingBalance)}
            </p>
          </div>
        </div>

        <div className="mt-7">
          <div className="mb-2 flex items-center justify-between gap-3">
            <span className="text-sm font-medium">
              Invoice collection rate
            </span>
            <span className="text-sm font-semibold tabular-nums">
              {collectionRate.toFixed(1)}%
            </span>
          </div>

          <div
            className="h-2.5 overflow-hidden rounded-full bg-muted"
            role="progressbar"
            aria-label="Invoice collection rate"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(collectionRate)}
          >
            <div
              className="h-full rounded-full bg-emerald-600 transition-all"
              style={{ width: `${collectionRate}%` }}
            />
          </div>

          <p className="mt-2 text-xs text-muted-foreground">
            Calculated from amounts allocated to invoices, not directly from
            successful payment records.
          </p>
        </div>
      </section>

      {/* Supporting metrics */}
      <section>
        <div className="mb-4">
          <h2 className="font-semibold tracking-tight">
            School operations
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Current account and payment activity.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          {secondaryStats.map((stat) => {
            const Icon = stat.icon;

            return (
              <div
                key={stat.label}
                className="rounded-xl border bg-card p-4 shadow-sm sm:p-5"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-medium text-muted-foreground sm:text-sm">
                    {stat.label}
                  </p>
                  <Icon className="size-4 shrink-0 text-muted-foreground" />
                </div>
                <p className="mt-3 text-2xl font-bold tracking-tight tabular-nums">
                  {stat.value}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Pending transfer alert */}
      {pendingTransfers._count.id > 0 && (
        <section className="flex flex-col justify-between gap-4 rounded-xl border border-amber-300/60 bg-amber-50/60 p-5 dark:bg-amber-950/20 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <div className="rounded-lg bg-amber-100 p-2 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300">
              <Clock3 className="size-5" />
            </div>
            <div>
              <h2 className="font-semibold">
                Pending bank transfers
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {pendingTransfers._count.id.toLocaleString("en-NG")} transfer(s)
                worth {formatNaira(pendingAmount)} are awaiting review.
              </p>
            </div>
          </div>
          <p className="text-sm font-semibold text-amber-800 dark:text-amber-300">
            Review required
          </p>
        </section>
      )}

      {/* Management shortcuts */}
      <section>
        <div className="mb-4">
          <h2 className="font-semibold tracking-tight">
            Management
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Quick access to administrative operations.
          </p>
        </div>

        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {shortcuts.map((item) => {
            const Icon = item.icon;

            return (
              <Link
                key={item.title}
                href={item.href}
                className="group flex items-center justify-between gap-4 rounded-xl border bg-card p-5 transition-colors hover:border-primary/40 hover:bg-muted/40"
              >
                <div className="flex min-w-0 items-center gap-4">
                  <div className={`shrink-0 rounded-xl p-3 ${item.iconClass}`}>
                    <Icon className="size-5" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-semibold">
                      {item.title}
                    </h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {item.description}
                    </p>
                  </div>
                </div>

                <ArrowRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:text-foreground" />
              </Link>
            );
          })}
        </div>
      </section>

      {/* Recent transactions */}
      <section className="overflow-hidden rounded-2xl border bg-card shadow-sm">
        <div className="flex flex-col justify-between gap-2 border-b p-5 sm:flex-row sm:items-center sm:px-6">
          <div>
            <h2 className="font-semibold tracking-tight">
              Recent transactions
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Latest payment activity across the school.
            </p>
          </div>
          <span className="text-xs text-muted-foreground">
            Latest 8 transactions
          </span>
        </div>

        {recentPayments.length === 0 ? (
          <div className="px-5 py-14 text-center">
            <ReceiptText className="mx-auto size-9 text-muted-foreground" />
            <p className="mt-3 font-medium">
              No transactions yet
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              Student payment activity will appear here.
            </p>
          </div>
        ) : (
          <>
            {/* Mobile transaction cards */}
            <div className="divide-y md:hidden">
              {recentPayments.map((payment) => {
                const student = payment.allocations[0]?.invoice.student;

                const feeNames = [
                  ...new Set(
                    payment.allocations.map(
                      (allocation) => allocation.invoice.feeItem.name,
                    ),
                  ),
                ];

                return (
                  <div key={payment.id} className="space-y-3 p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate font-medium">
                          {student?.user.fullName ?? "Unknown student"}
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {student?.matricNo ?? "—"}
                        </p>
                      </div>

                      <span
                        className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset ${getStatusStyles(payment.status)}`}
                      >
                        {payment.status}
                      </span>
                    </div>

                    <div className="flex items-end justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium">
                          {formatNaira(payment.amount)}
                        </p>
                        <p className="mt-1 truncate text-xs text-muted-foreground">
                          {feeNames.length > 0 ? feeNames.join(", ") : "No allocation"}
                        </p>
                      </div>
                      <p className="shrink-0 text-right text-xs text-muted-foreground">
                        {formatDate(payment.createdAt)}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
                      <span className="font-mono text-xs text-muted-foreground">
                        {payment.reference}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {payment.method === "PAYSTACK" ? "Paystack" : "Bank Transfer"}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop transaction table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-sm">
                <thead className="bg-muted/40 text-left text-muted-foreground">
                  <tr>
                    <th className="px-5 py-4 font-medium">Student</th>
                    <th className="px-5 py-4 font-medium">Reference</th>
                    <th className="px-5 py-4 font-medium">Fee items</th>
                    <th className="px-5 py-4 font-medium">Method</th>
                    <th className="px-5 py-4 font-medium">Status</th>
                    <th className="px-5 py-4 text-right font-medium">Amount</th>
                    <th className="px-5 py-4 text-right font-medium">Date</th>
                  </tr>
                </thead>

                <tbody className="divide-y">
                  {recentPayments.map((payment) => {
                    const student = payment.allocations[0]?.invoice.student;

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
                          <p className="font-medium">
                            {student?.user.fullName ?? "Unknown student"}
                          </p>
                          <p className="mt-1 text-xs text-muted-foreground">
                            {student?.matricNo ?? "—"}
                          </p>
                        </td>

                        <td className="whitespace-nowrap px-5 py-4 font-mono text-xs">
                          {payment.reference}
                        </td>

                        <td className="max-w-56 px-5 py-4">
                          <p className="truncate">
                            {feeNames.length > 0 ? feeNames.join(", ") : "—"}
                          </p>
                        </td>

                        <td className="whitespace-nowrap px-5 py-4">
                          {payment.method === "PAYSTACK" ? "Paystack" : "Bank Transfer"}
                        </td>

                        <td className="whitespace-nowrap px-5 py-4">
                          <span
                            className={`rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset ${getStatusStyles(payment.status)}`}
                          >
                            {payment.status}
                          </span>
                        </td>

                        <td className="whitespace-nowrap px-5 py-4 text-right font-semibold tabular-nums">
                          {formatNaira(payment.amount)}
                        </td>

                        <td className="whitespace-nowrap px-5 py-4 text-right text-xs text-muted-foreground">
                          {formatDate(payment.createdAt)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </div>
  );
}

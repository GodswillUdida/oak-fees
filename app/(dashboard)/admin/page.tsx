import Link from "next/link";
import {
  ArrowRight,
  Users,
  Wallet,
  ReceiptText,
  Clock3,
  GraduationCap,
  Settings2,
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

function formatNaira(amount: Prisma.Decimal) {
  return nairaFormatter.format(amount.toNumber());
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
      where: {
        role: "ACCOUNTANT",
      },
    }),

    prisma.feeItem.count({
      where: {
        active: true,
      },
    }),

    prisma.invoice.aggregate({
      _sum: {
        amountDue: true,
        amountPaid: true,
      },
    }),

    prisma.payment.aggregate({
      where: {
        status: "SUCCESS",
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
        method: "TRANSFER",
        status: "PENDING",
      },
      _sum: {
        amount: true,
      },
      _count: {
        id: true,
      },
    }),

    prisma.payment.findMany({
      take: 8,
      orderBy: {
        createdAt: "desc",
      },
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
                      },
                    },
                  },
                },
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
    }),
  ]);

  const totalCollected =
    successfulPayments._sum.amount ?? new Prisma.Decimal(0);

  const totalDue = invoiceTotals._sum.amountDue ?? new Prisma.Decimal(0);

  const totalPaid = invoiceTotals._sum.amountPaid ?? new Prisma.Decimal(0);

  const outstandingBalance = totalDue.minus(totalPaid);

  const pendingAmount = pendingTransfers._sum.amount ?? new Prisma.Decimal(0);

  const stats = [
    {
      label: "Total Students",
      value: studentCount.toLocaleString("en-NG"),
      description: "Registered student accounts",
      icon: GraduationCap,
      iconClass: "bg-blue-50 text-blue-600",
    },
    {
      label: "Total Collected",
      value: formatNaira(totalCollected),
      description: `${successfulPayments._count.id} successful payments`,
      icon: Wallet,
      iconClass: "bg-emerald-50 text-emerald-600",
    },
    {
      label: "Outstanding Balance",
      value: formatNaira(outstandingBalance),
      description: "Across all student invoices",
      icon: ReceiptText,
      iconClass: "bg-amber-50 text-amber-600",
    },
    {
      label: "Pending Transfers",
      value: pendingTransfers._count.id.toLocaleString("en-NG"),
      description: `${formatNaira(pendingAmount)} awaiting review`,
      icon: Clock3,
      iconClass: "bg-orange-50 text-orange-600",
    },
    {
      label: "Active Fee Items",
      value: activeFeeCount.toLocaleString("en-NG"),
      description: "Currently active fee configurations",
      icon: Settings2,
      iconClass: "bg-violet-50 text-violet-600",
    },
    {
      label: "Accountants",
      value: staffCount.toLocaleString("en-NG"),
      description: "Registered accountant accounts",
      icon: Users,
      iconClass: "bg-slate-100 text-slate-600",
    },
  ];

  return (
    <div className="space-y-8">
      {/* Heading */}
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Admin Dashboard
        </h1>

        <p className="mt-1 text-sm text-muted-foreground">
          Manage students, school fees, payments, and bursary operations.
        </p>
      </div>

      {/* Statistics */}
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {stats.map((stat) => {
          const Icon = stat.icon;

          return (
            <div key={stat.label} className="rounded-xl border bg-card p-5">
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

      {/* Management shortcuts */}
      <section>
        <div className="mb-4">
          <h2 className="text-lg font-semibold">Management</h2>
          <p className="text-sm text-muted-foreground">
            Quick access to administrative operations.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Link
            href="/admin/students"
            className="group flex items-center justify-between rounded-xl border bg-card p-5 transition-colors hover:bg-muted/50"
          >
            <div className="flex items-center gap-4">
              <div className="rounded-lg bg-blue-50 p-3 text-blue-600">
                <GraduationCap className="size-6" />
              </div>

              <div>
                <h3 className="font-semibold">Student Management</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Create, manage, and view student accounts.
                </p>
              </div>
            </div>

            <ArrowRight className="size-5 text-muted-foreground transition-transform group-hover:translate-x-1" />
          </Link>

          <Link
            href="/admin/fees"
            className="group flex items-center justify-between rounded-xl border bg-card p-5 transition-colors hover:bg-muted/50"
          >
            <div className="flex items-center gap-4">
              <div className="rounded-lg bg-violet-50 p-3 text-violet-600">
                <Settings2 className="size-6" />
              </div>

              <div>
                <h3 className="font-semibold">Fee Management</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Configure school fees and study materials.
                </p>
              </div>
            </div>

            <ArrowRight className="size-5 text-muted-foreground transition-transform group-hover:translate-x-1" />
          </Link>
        </div>
      </section>

      {/* Recent transactions */}
      <section className="overflow-hidden rounded-xl border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b p-5">
          <div>
            <h2 className="font-semibold">Recent Transactions</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Latest payment activity across the school.
            </p>
          </div>

          <span className="text-xs text-muted-foreground">
            Latest 8 transactions
          </span>
        </div>

        {recentPayments.length === 0 ? (
          <div className="px-5 py-12 text-center">
            <ReceiptText className="mx-auto size-8 text-muted-foreground" />

            <p className="mt-3 font-medium">No transactions yet</p>

            <p className="mt-1 text-sm text-muted-foreground">
              Student payment activity will appear here.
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
                    Status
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

                  const statusClass =
                    payment.status === "SUCCESS"
                      ? "bg-emerald-50 text-emerald-700"
                      : payment.status === "PENDING"
                        ? "bg-amber-50 text-amber-700"
                        : "bg-rose-50 text-rose-700";

                  return (
                    <tr key={payment.id}>
                      <td className="whitespace-nowrap px-5 py-4">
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

                      <td className="px-5 py-4">
                        {feeNames.length > 0 ? feeNames.join(", ") : "—"}
                      </td>

                      <td className="whitespace-nowrap px-5 py-4">
                        {payment.method === "PAYSTACK"
                          ? "Paystack"
                          : "Bank Transfer"}
                      </td>

                      <td className="whitespace-nowrap px-5 py-4">
                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-medium ${statusClass}`}
                        >
                          {payment.status}
                        </span>
                      </td>

                      <td className="whitespace-nowrap px-5 py-4 text-right font-medium">
                        {formatNaira(payment.amount)}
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

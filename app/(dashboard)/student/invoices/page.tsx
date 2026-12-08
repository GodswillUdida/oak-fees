import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  CircleDollarSign,
  Clock3,
  FileText,
  Wallet,
} from "lucide-react";
import { InvoiceStatus, Prisma, Semester } from "@/generated/prisma/client";

import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const instant = false;

const PAGE_SIZE = 10;

const STATUSES = ["UNPAID", "PARTIAL", "PAID"] as const;
const SEMESTERS = ["FIRST", "SECOND"] as const;

type SearchParams = {
  page?: string | string[];
  session?: string | string[];
  semester?: string | string[];
  status?: string | string[];
};

interface StudentInvoicesPageProps {
  searchParams: Promise<SearchParams>;
}

function getParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function formatNaira(amount: Prisma.Decimal | number) {
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 2,
  }).format(Number(amount));
}

function formatSemester(semester: Semester) {
  return semester === "FIRST" ? "First Semester" : "Second Semester";
}

function formatStatus(status: InvoiceStatus) {
  switch (status) {
    case "PAID":
      return "Paid";
    case "PARTIAL":
      return "Partially Paid";
    default:
      return "Unpaid";
  }
}

function statusStyles(status: InvoiceStatus) {
  switch (status) {
    case "PAID":
      return "border-emerald-200 bg-emerald-50 text-emerald-700";
    case "PARTIAL":
      return "border-amber-200 bg-amber-50 text-amber-700";
    default:
      return "border-rose-200 bg-rose-50 text-rose-700";
  }
}

function getPageUrl(
  page: number,
  filters: {
    session?: string;
    semester?: string;
    status?: string;
  },
) {
  const params = new URLSearchParams();

  if (filters.session) params.set("session", filters.session);
  if (filters.semester) params.set("semester", filters.semester);
  if (filters.status) params.set("status", filters.status);

  if (page > 1) params.set("page", String(page));

  const query = params.toString();
  return query ? `/student/invoices?${query}` : "/student/invoices";
}

function SummaryCard({
  label,
  value,
  description,
  icon: Icon,
}: {
  label: string;
  value: string;
  description: string;
  icon: typeof FileText;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-slate-500">{label}</p>
        <div className="rounded-xl bg-slate-100 p-2">
          <Icon className="size-5 text-slate-600" />
        </div>
      </div>

      <p className="mt-4 text-2xl font-bold tracking-tight text-slate-950">
        {value}
      </p>

      <p className="mt-1 text-xs text-slate-500">{description}</p>
    </div>
  );
}

export default async function StudentInvoicesPage({
  searchParams,
}: StudentInvoicesPageProps) {
  const user = await requireRole(["STUDENT"]);

  if (!user.student) {
    return null;
  }

  const studentId = user.student.id;
  const params = await searchParams;

  const requestedPage = Math.max(
    1,
    Number.parseInt(getParam(params.page) ?? "1", 10) || 1,
  );

  const sessionParam = getParam(params.session);
  const semesterParam = getParam(params.semester);
  const statusParam = getParam(params.status);

  const [sessions, overallSummary] = await Promise.all([
    prisma.invoice.findMany({
      where: { studentId },
      select: { session: true },
      distinct: ["session"],
      orderBy: { session: "desc" },
    }),

    prisma.invoice.aggregate({
      where: { studentId },
      _count: { _all: true },
      _sum: {
        amountDue: true,
        amountPaid: true,
      },
    }),
  ]);

  const availableSessions = sessions.map((item) => item.session);

  const selectedSession =
    sessionParam && availableSessions.includes(sessionParam)
      ? sessionParam
      : undefined;

  const selectedSemester = SEMESTERS.includes(
    semesterParam as (typeof SEMESTERS)[number],
  )
    ? (semesterParam as Semester)
    : undefined;

  const selectedStatus = STATUSES.includes(
    statusParam as (typeof STATUSES)[number],
  )
    ? (statusParam as InvoiceStatus)
    : undefined;

  const filters: Prisma.InvoiceWhereInput = {
    studentId,
    ...(selectedSession ? { session: selectedSession } : {}),
    ...(selectedSemester ? { semester: selectedSemester } : {}),
    ...(selectedStatus ? { status: selectedStatus } : {}),
  };

  const totalInvoices = await prisma.invoice.count({
    where: filters,
  });

  const totalPages = Math.max(1, Math.ceil(totalInvoices / PAGE_SIZE));
  const currentPage = Math.min(requestedPage, totalPages);

  const invoices = await prisma.invoice.findMany({
    where: filters,
    select: {
      id: true,
      session: true,
      semester: true,
      amountDue: true,
      amountPaid: true,
      status: true,
      createdAt: true,
      feeItem: {
        select: {
          name: true,
          type: true,
        },
      },
    },
    orderBy: [
      { session: "desc" },
      { semester: "asc" },
      { createdAt: "desc" },
      { id: "desc" },
    ],
    skip: (currentPage - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
  });

  const invoiceIds = invoices.map((invoice) => invoice.id);

  // Pending allocations are reserved amounts, not confirmed payments.
  const pendingAllocations = invoiceIds.length
    ? await prisma.paymentAllocation.groupBy({
        by: ["invoiceId"],
        where: {
          invoiceId: { in: invoiceIds },
          payment: {
            is: { status: "PENDING" },
          },
        },
        _sum: { amount: true },
      })
    : [];

  const pendingByInvoice = new Map(
    pendingAllocations.map((item) => [
      item.invoiceId,
      item._sum.amount ?? new Prisma.Decimal(0),
    ]),
  );

  const totalBilled = overallSummary._sum.amountDue ?? new Prisma.Decimal(0);

  const totalPaid = overallSummary._sum.amountPaid ?? new Prisma.Decimal(0);

  const outstanding = Prisma.Decimal.max(
    totalBilled.minus(totalPaid),
    new Prisma.Decimal(0),
  );

  const activeFilters = {
    session: selectedSession,
    semester: selectedSemester,
    status: selectedStatus,
  };

  const hasFilters = Boolean(
    selectedSession || selectedSemester || selectedStatus,
  );

  return (
    <div className="mx-auto max-w-7xl space-y-8">
      {/* Page heading */}
      <div>
        <Link
          href="/student"
          className="inline-flex items-center gap-2 text-sm text-slate-500 transition hover:text-slate-900"
        >
          <ArrowLeft className="size-4" />
          Back to dashboard
        </Link>

        <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-slate-100 p-3">
                <FileText className="size-6 text-slate-700" />
              </div>

              <div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
                  My Invoices
                </h1>
                <p className="mt-1 text-sm text-slate-500">
                  View your school fee invoices and payment balances.
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white px-4 py-3">
            <p className="text-xs text-slate-500">Matriculation number</p>
            <p className="mt-1 font-semibold text-slate-900">
              {user.student.matricNo}
            </p>
          </div>
        </div>
      </div>

      {/* Summary cards */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          label="Total Invoices"
          value={String(overallSummary._count._all)}
          description="All your generated invoices"
          icon={FileText}
        />

        <SummaryCard
          label="Total Billed"
          value={formatNaira(totalBilled)}
          description="Total amount charged"
          icon={CircleDollarSign}
        />

        <SummaryCard
          label="Total Paid"
          value={formatNaira(totalPaid)}
          description="Confirmed payments"
          icon={CheckCircle2}
        />

        <SummaryCard
          label="Outstanding Balance"
          value={formatNaira(outstanding)}
          description="Amount remaining to be paid"
          icon={Wallet}
        />
      </section>

      {/* Filters */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center gap-2">
          <CalendarDays className="size-5 text-slate-500" />
          <h2 className="font-semibold text-slate-900">Filter invoices</h2>
        </div>

        <form
          method="GET"
          action="/student/invoices"
          className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
        >
          <div>
            <label
              htmlFor="session"
              className="mb-1.5 block text-xs font-medium text-slate-600"
            >
              Academic session
            </label>

            <select
              id="session"
              name="session"
              defaultValue={selectedSession ?? ""}
              className="h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-100"
            >
              <option value="">All sessions</option>
              {availableSessions.map((session) => (
                <option key={session} value={session}>
                  {session}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="semester"
              className="mb-1.5 block text-xs font-medium text-slate-600"
            >
              Semester
            </label>

            <select
              id="semester"
              name="semester"
              defaultValue={selectedSemester ?? ""}
              className="h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-100"
            >
              <option value="">All semesters</option>
              <option value="FIRST">First Semester</option>
              <option value="SECOND">Second Semester</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="status"
              className="mb-1.5 block text-xs font-medium text-slate-600"
            >
              Payment status
            </label>

            <select
              id="status"
              name="status"
              defaultValue={selectedStatus ?? ""}
              className="h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-100"
            >
              <option value="">All statuses</option>
              <option value="UNPAID">Unpaid</option>
              <option value="PARTIAL">Partially paid</option>
              <option value="PAID">Paid</option>
            </select>
          </div>

          <div className="flex items-end gap-2">
            <button
              type="submit"
              className="h-11 flex-1 rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white transition hover:bg-slate-700"
            >
              Apply filters
            </button>

            {hasFilters && (
              <Link
                href="/student/invoices"
                className="inline-flex h-11 items-center justify-center rounded-lg border border-slate-200 px-4 text-sm font-medium text-slate-600 transition hover:bg-slate-50"
              >
                Clear
              </Link>
            )}
          </div>
        </form>
      </section>

      {/* Invoice list */}
      <section className="space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-950">
              Invoice records
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {totalInvoices} {totalInvoices === 1 ? "invoice" : "invoices"}{" "}
              found
              {hasFilters ? " for the selected filters" : ""}
            </p>
          </div>

          <p className="text-xs text-slate-500">
            Page {currentPage} of {totalPages}
          </p>
        </div>

        {invoices.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
            <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-slate-100">
              <BookOpen className="size-7 text-slate-500" />
            </div>

            <h3 className="mt-4 font-semibold text-slate-900">
              No invoices found
            </h3>

            <p className="mx-auto mt-2 max-w-sm text-sm text-slate-500">
              {hasFilters
                ? "No invoices match the filters you selected. Try changing or clearing your filters."
                : "Your invoices will appear here once they have been generated by the school."}
            </p>

            {hasFilters && (
              <Link
                href="/student/invoices"
                className="mt-5 inline-flex text-sm font-semibold text-slate-900 underline underline-offset-4"
              >
                Clear filters
              </Link>
            )}
          </div>
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm md:block">
              <div className="overflow-x-auto">
                <table className="w-full min-w-212.5 text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-5 py-4 font-semibold">Invoice</th>
                      <th className="px-5 py-4 font-semibold">Session</th>
                      <th className="px-5 py-4 font-semibold">Amount due</th>
                      <th className="px-5 py-4 font-semibold">Amount paid</th>
                      <th className="px-5 py-4 font-semibold">Balance</th>
                      <th className="px-5 py-4 font-semibold">Status</th>
                      <th className="px-5 py-4 text-right font-semibold">
                        Action
                      </th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100">
                    {invoices.map((invoice) => {
                      const balance = Prisma.Decimal.max(
                        invoice.amountDue.minus(invoice.amountPaid),
                        new Prisma.Decimal(0),
                      );

                      const pending =
                        pendingByInvoice.get(invoice.id) ??
                        new Prisma.Decimal(0);

                      const availableToPay = Prisma.Decimal.max(
                        balance.minus(pending),
                        new Prisma.Decimal(0),
                      );

                      return (
                        <tr
                          key={invoice.id}
                          className="transition hover:bg-slate-50/70"
                        >
                          <td className="px-5 py-4">
                            <p className="font-semibold text-slate-900">
                              {invoice.feeItem.name}
                            </p>
                            <p className="mt-1 text-xs text-slate-500">
                              {invoice.feeItem.type === "SCHOOL_FEES"
                                ? "School fees"
                                : "Study materials"}
                              {" · "}
                              {formatSemester(invoice.semester)}
                            </p>
                          </td>

                          <td className="px-5 py-4 text-slate-600">
                            {invoice.session}
                          </td>

                          <td className="px-5 py-4 font-medium text-slate-700">
                            {formatNaira(invoice.amountDue)}
                          </td>

                          <td className="px-5 py-4 font-medium text-emerald-700">
                            {formatNaira(invoice.amountPaid)}
                          </td>

                          <td className="px-5 py-4">
                            <p className="font-semibold text-slate-900">
                              {formatNaira(balance)}
                            </p>

                            {pending.greaterThan(0) && (
                              <p className="mt-1 text-xs text-amber-700">
                                {formatNaira(pending)} reserved
                              </p>
                            )}
                          </td>

                          <td className="px-5 py-4">
                            <span
                              className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold ${statusStyles(invoice.status)}`}
                            >
                              {formatStatus(invoice.status)}
                            </span>
                          </td>

                          <td className="px-5 py-4 text-right">
                            {availableToPay.greaterThan(0) ? (
                              <Link
                                href={`/student/pay/${invoice.id}`}
                                className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-2.5 text-xs font-semibold text-white transition hover:bg-slate-700"
                              >
                                Pay now
                                <ArrowRight className="size-3.5" />
                              </Link>
                            ) : balance.greaterThan(0) ? (
                              <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700">
                                <Clock3 className="size-3.5" />
                                Payment pending
                              </span>
                            ) : (
                              <span className="text-xs font-semibold text-emerald-700">
                                Completed
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Mobile invoice cards */}
            <div className="grid gap-3 md:hidden">
              {invoices.map((invoice) => {
                const balance = Prisma.Decimal.max(
                  invoice.amountDue.minus(invoice.amountPaid),
                  new Prisma.Decimal(0),
                );

                const pending =
                  pendingByInvoice.get(invoice.id) ?? new Prisma.Decimal(0);

                const availableToPay = Prisma.Decimal.max(
                  balance.minus(pending),
                  new Prisma.Decimal(0),
                );

                return (
                  <article
                    key={invoice.id}
                    className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="font-semibold text-slate-900">
                          {invoice.feeItem.name}
                        </h3>
                        <p className="mt-1 text-xs text-slate-500">
                          {invoice.session} · {formatSemester(invoice.semester)}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          {invoice.feeItem.type === "SCHOOL_FEES"
                            ? "School fees"
                            : "Study materials"}
                        </p>
                      </div>

                      <span
                        className={`shrink-0 rounded-full border px-2.5 py-1 text-xs font-semibold ${statusStyles(invoice.status)}`}
                      >
                        {formatStatus(invoice.status)}
                      </span>
                    </div>

                    <div className="mt-5 grid grid-cols-2 gap-4">
                      <div>
                        <p className="text-xs text-slate-500">Amount due</p>
                        <p className="mt-1 text-sm font-semibold text-slate-900">
                          {formatNaira(invoice.amountDue)}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs text-slate-500">Amount paid</p>
                        <p className="mt-1 text-sm font-semibold text-emerald-700">
                          {formatNaira(invoice.amountPaid)}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs text-slate-500">Balance</p>
                        <p className="mt-1 text-sm font-bold text-slate-900">
                          {formatNaira(balance)}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs text-slate-500">
                          Pending reservation
                        </p>
                        <p className="mt-1 text-sm font-semibold text-amber-700">
                          {formatNaira(pending)}
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 border-t border-slate-100 pt-4">
                      {availableToPay.greaterThan(0) ? (
                        <Link
                          href={`/student/pay/${invoice.id}`}
                          className="inline-flex h-11 w-full shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-slate-900 px-4 text-sm font-medium leading-none text-white transition-colors hover:bg-slate-700"
                        >
                          <span className="shrink-0">Pay now</span>
                          <ArrowRight className="size-4 shrink-0" />
                        </Link>
                      ) : balance.greaterThan(0) ? (
                        <div className="flex items-center gap-2 text-sm font-medium text-amber-700">
                          <Clock3 className="size-4" />
                          Payment pending review
                        </div>
                      ) : (
                        <div className="flex items-center gap-2 text-sm font-semibold text-emerald-700">
                          <CheckCircle2 className="size-4" />
                          Invoice completed
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-slate-500">
                  Showing {(currentPage - 1) * PAGE_SIZE + 1}–
                  {Math.min(currentPage * PAGE_SIZE, totalInvoices)} of{" "}
                  {totalInvoices} invoices
                </p>

                <div className="flex items-center gap-2">
                  {currentPage > 1 ? (
                    <Link
                      href={getPageUrl(currentPage - 1, activeFilters)}
                      className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 px-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                    >
                      <ArrowLeft className="size-4" />
                      Previous
                    </Link>
                  ) : (
                    <span className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-100 px-3 text-sm text-slate-300">
                      <ArrowLeft className="size-4" />
                      Previous
                    </span>
                  )}

                  {currentPage < totalPages ? (
                    <Link
                      href={getPageUrl(currentPage + 1, activeFilters)}
                      className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 px-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                    >
                      Next
                      <ArrowRight className="size-4" />
                    </Link>
                  ) : (
                    <span className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-100 px-3 text-sm text-slate-300">
                      Next
                      <ArrowRight className="size-4" />
                    </span>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </section>

      <p className="text-xs leading-relaxed text-slate-500">
        Note: Outstanding balances exclude confirmed payments only. Amounts
        reserved by pending payments are displayed separately and are not
        treated as successful payments until they are approved or verified.
      </p>
    </div>
  );
}

import Link from "next/link";
import {
  ArrowDownToLine,
  ChartColumnIncreasing,
  FileSpreadsheet,
  Filter,
  GraduationCap,
  ReceiptText,
  Wallet,
} from "lucide-react";

import { requireRole } from "@/lib/auth";
import { getAdminReportData, type ReportFilters } from "@/lib/admin-reports";

export const instant = false;

// ============================================================================
// Helpers
// ============================================================================

const currencyFormatter = new Intl.NumberFormat("en-NG", {
  style: "currency",
  currency: "NGN",
  maximumFractionDigits: 2,
});

function formatNaira(amount: number) {
  return currencyFormatter.format(amount);
}

function formatLabel(value: string) {
  return value.replaceAll("_", " ");
}

function formatDate(value: string | Date | null | undefined) {
  if (!value) return "—";

  return new Intl.DateTimeFormat("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

const inputClass =
  "h-11 w-full min-w-0 rounded-lg border bg-background px-3 text-sm outline-none transition focus-visible:ring-2 focus-visible:ring-ring";

// ============================================================================
// Components
// ============================================================================

function SummaryCard({
  title,
  value,
  description,
  icon: Icon,
  tone,
}: {
  title: string;
  value: string;
  description: string;
  icon: React.ElementType;
  tone: "emerald" | "amber" | "blue" | "violet";
}) {
  const tones = {
    emerald:
      "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400",
    amber:
      "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400",
    blue: "bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-400",
    violet:
      "bg-violet-50 text-violet-700 dark:bg-violet-950/40 dark:text-violet-400",
  };

  return (
    <div className="rounded-2xl border bg-card p-5 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-muted-foreground">{title}</p>

        <div className={`rounded-xl p-2.5 ${tones[tone]}`}>
          <Icon className="size-5" />
        </div>
      </div>

      <p className="mt-4 wrap-break-word text-2xl font-bold tracking-tight tabular-nums">
        {value}
      </p>

      <p className="mt-2 text-xs text-muted-foreground">{description}</p>
    </div>
  );
}

function BreakdownCard({
  title,
  items,
  getLabel,
}: {
  title: string;
  items: { amount: number }[];
  getLabel: (index: number) => string;
}) {
  const total = items.reduce((sum, item) => sum + item.amount, 0);
  const maxAmount = Math.max(...items.map((item) => item.amount), 0);

  return (
    <section className="rounded-2xl border bg-card p-5 shadow-sm">
      <h2 className="font-semibold tracking-tight">{title}</h2>

      {items.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">
          No collection data found.
        </p>
      ) : (
        <div className="mt-5 space-y-5">
          {items.map((item, index) => {
            const percentage = total > 0 ? (item.amount / total) * 100 : 0;

            const width = maxAmount > 0 ? (item.amount / maxAmount) * 100 : 0;

            return (
              <div key={`${getLabel(index)}-${index}`}>
                <div className="mb-2 flex items-center justify-between gap-3">
                  <span className="text-sm font-medium">{getLabel(index)}</span>

                  <span className="text-sm font-semibold tabular-nums">
                    {formatNaira(item.amount)}
                  </span>
                </div>

                <div className="h-2 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-emerald-600"
                    style={{ width: `${width}%` }}
                  />
                </div>

                <p className="mt-1 text-xs text-muted-foreground">
                  {percentage.toFixed(1)}% of displayed breakdown total
                </p>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

// ============================================================================
// Page
// ============================================================================

export default async function AdminReportsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireRole(["ADMIN"]);

  const params = await searchParams;

  const getValue = (key: string) => {
    const value = params[key];
    return typeof value === "string" ? value : undefined;
  };

  const filters: ReportFilters = {
    dateFrom: getValue("dateFrom"),
    dateTo: getValue("dateTo"),
    session: getValue("session"),
    semester: getValue("semester"),
    department: getValue("department"),
    level: getValue("level"),
    feeType: getValue("feeType"),
  };

  const report = await getAdminReportData(filters);

  // CSV export URL preserves the selected filters.
  const exportParams = new URLSearchParams();

  for (const [key, value] of Object.entries(filters)) {
    if (value) {
      exportParams.set(key, value);
    }
  }

  const exportUrl = `/api/admin/reports/export?${exportParams.toString()}`;

  const hasFilters = Object.values(filters).some(Boolean);


  const filterLabels: Record<string, string> = {
    dateFrom: "From",
    dateTo: "To",
    session: "Session",
    semester: "Semester",
    department: "Department",
    level: "Level",
    feeType: "Fee type",
  };

  const rawCollectionRate = report.summary.collectionRate;

  const collectionRate = Number.isFinite(rawCollectionRate)
    ? Math.max(0, Math.min(100, rawCollectionRate))
    : 0;

  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-8 pb-10">
      {/* ================================================================
          Header
      ================================================================ */}

      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="mb-2 flex items-center gap-2 text-sm text-muted-foreground">
            <ChartColumnIncreasing className="size-4" />
            Administration
            <span>/</span>
            Reports
          </div>

          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Financial reports
          </h1>

          <p className="mt-2 text-sm text-muted-foreground">
            Analyze fee collections, outstanding balances and payment activity.
          </p>
        </div>

        <a
          href={exportUrl}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
        >
          <ArrowDownToLine className="size-4" />
          Export CSV
        </a>
      </section>

      {/* ================================================================
          Filters
      ================================================================ */}

      <section className="overflow-hidden rounded-2xl border bg-card shadow-sm">
        <div className="flex items-center gap-3 border-b p-5">
          <div className="rounded-lg bg-primary/10 p-2.5 text-primary">
            <Filter className="size-5" />
          </div>

          <div>
            <h2 className="font-semibold">Report filters</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Narrow down financial data by date and academic category.
            </p>
          </div>
        </div>

        <form
          method="GET"
          action="/admin/reports"
          className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4"
        >
          <div className="space-y-2">
            <label htmlFor="dateFrom" className="text-sm font-medium">
              From date
            </label>

            <input
              id="dateFrom"
              type="date"
              name="dateFrom"
              defaultValue={filters.dateFrom}
              max={filters.dateTo}
              className={inputClass}
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="dateTo" className="text-sm font-medium">
              To date
            </label>

            <input
              id="dateTo"
              type="date"
              name="dateTo"
              defaultValue={filters.dateTo}
              min={filters.dateFrom}
              className={inputClass}
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="session" className="text-sm font-medium">
              Academic session
            </label>

            <select
              id="session"
              name="session"
              defaultValue={filters.session ?? ""}
              className={inputClass}
            >
              <option value="">All sessions</option>

              {report.sessions.map((session) => (
                <option key={session} value={session}>
                  {session}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <label htmlFor="semester" className="text-sm font-medium">
              Semester
            </label>

            <select
              id="semester"
              name="semester"
              defaultValue={filters.semester ?? ""}
              className={inputClass}
            >
              <option value="">All semesters</option>
              <option value="FIRST">First semester</option>
              <option value="SECOND">Second semester</option>
            </select>
          </div>

          <div className="space-y-2">
            <label htmlFor="department" className="text-sm font-medium">
              Department
            </label>

            <select
              id="department"
              name="department"
              defaultValue={filters.department ?? ""}
              className={inputClass}
            >
              <option value="">All departments</option>
              <option value="COM">Computer Science</option>
              <option value="BUS">Business Administration</option>
              <option value="ACC">Accountancy</option>
              <option value="MKT">Marketing</option>
            </select>
          </div>

          <div className="space-y-2">
            <label htmlFor="level" className="text-sm font-medium">
              Academic level
            </label>

            <select
              id="level"
              name="level"
              defaultValue={filters.level ?? ""}
              className={inputClass}
            >
              <option value="">All levels</option>

              {["ND1", "ND2", "HND1", "HND2"].map((level) => (
                <option key={level} value={level}>
                  {level}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <label htmlFor="feeType" className="text-sm font-medium">
              Fee type
            </label>

            <select
              id="feeType"
              name="feeType"
              defaultValue={filters.feeType ?? ""}
              className={inputClass}
            >
              <option value="">All fee types</option>
              <option value="SCHOOL_FEES">School fees</option>
              <option value="STUDY_MATERIAL">Study materials</option>
            </select>
          </div>

          <div className="flex items-end gap-2">
            <button
              type="submit"
              className="h-11 flex-1 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
            >
              Apply filters
            </button>

            <Link
              href="/admin/reports"
              className="inline-flex h-11 items-center justify-center rounded-lg border px-4 text-sm font-medium transition-colors hover:bg-muted"
            >
              Reset
            </Link>
          </div>
        </form>

        {hasFilters && (
          <div className="flex flex-wrap items-center gap-2 border-t bg-muted/20 px-5 py-3">
            <span className="text-xs font-medium text-muted-foreground">
              Active filters:
            </span>

            {Object.entries(filters).map(([key, value]) =>
              value ? (
                <span
                  key={key}
                  className="rounded-full border bg-background px-3 py-1 text-xs"
                >
                  {filterLabels[key] ?? key}: {formatLabel(value)}
                </span>
              ) : null,
            )}
          </div>
        )}
      </section>

      {/* ================================================================
          Financial Overview
      ================================================================ */}

      <section className="space-y-4">
        <div>
          <h2 className="font-semibold tracking-tight">Financial overview</h2>

          <p className="mt-1 text-sm text-muted-foreground">
            Financial position for the selected academic filters.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <SummaryCard
            title="Total collected"
            value={formatNaira(report.summary.totalCollected)}
            description={`${report.summary.successfulPayments} successful payments in the selected date range`}
            icon={Wallet}
            tone="emerald"
          />

          <SummaryCard
            title="Outstanding balance"
            value={formatNaira(report.summary.totalOutstanding)}
            description={`${report.summary.outstandingInvoices} unpaid or partially paid invoices`}
            icon={ReceiptText}
            tone="amber"
          />

          <SummaryCard
            title="Total invoiced"
            value={formatNaira(report.summary.totalBilled)}
            description={`${report.summary.totalInvoices} matching invoices`}
            icon={FileSpreadsheet}
            tone="blue"
          />

          <SummaryCard
            title="Amount allocated"
            value={formatNaira(report.summary.totalPaid)}
            description="Cumulative amount allocated to invoices"
            icon={GraduationCap}
            tone="violet"
          />
        </div>
      </section>

      {/* ================================================================
          Collection Progress
      ================================================================ */}

      {/* <section className="rounded-2xl border bg-card p-5 shadow-sm sm:p-6">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-semibold tracking-tight">
              Invoice collection progress
            </h2>

            <p className="mt-1 text-sm text-muted-foreground">
              Cumulative amount allocated against the total invoiced amount.
            </p>
          </div>

          <span className="text-xl font-bold tabular-nums">
            {collectionRate.toFixed(1)}%
          </span>
        </div>

        <div
          className="mt-5 h-3 overflow-hidden rounded-full bg-muted"
          role="progressbar"
          aria-label="Invoice collection progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(collectionRate)}
        >
          <div
            className="h-full rounded-full bg-emerald-600 transition-all"
            style={{ width: `${collectionRate}%` }}
          />
        </div>

        <div className="mt-3 flex flex-wrap justify-between gap-2 text-xs text-muted-foreground">
          <span>
            Allocated: {formatNaira(report.summary.totalPaid)}
          </span>

          <span>
            Outstanding: {formatNaira(report.summary.totalOutstanding)}
          </span>
        </div>
      </section> */}

      <section className="rounded-2xl border bg-card p-5 shadow-sm sm:p-6">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-semibold tracking-tight">
              Invoice collection progress
            </h2>

            <p className="mt-1 text-sm text-muted-foreground">
              All-time successful payment allocations against total invoiced
              value.
            </p>
          </div>

          <span className="text-xl font-bold tabular-nums">
            {collectionRate.toFixed(1)}%
          </span>
        </div>

        <div
          className="mt-5 h-3 overflow-hidden rounded-full bg-muted"
          role="progressbar"
          aria-label="Invoice collection progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(collectionRate)}
        >
          <div
            className="h-full rounded-full bg-emerald-600 transition-[width] duration-500 ease-out"
            style={{ width: `${collectionRate}%` }}
          />
        </div>

        <div className="mt-3 flex flex-wrap justify-between gap-2 text-xs text-muted-foreground">
          <span>Allocated: {formatNaira(report.summary.totalPaid)}</span>

          <span>
            Outstanding: {formatNaira(report.summary.totalOutstanding)}
          </span>
        </div>
      </section>

      {/* ================================================================
          Financial Breakdowns
      ================================================================ */}

      <section className="grid gap-4 lg:grid-cols-3">
        <BreakdownCard
          title="Collections by fee type"
          items={report.feeBreakdown}
          getLabel={(index) => formatLabel(report.feeBreakdown[index].type)}
        />

        <BreakdownCard
          title="Collections by department"
          items={report.departmentBreakdown}
          getLabel={(index) => report.departmentBreakdown[index].department}
        />

        <BreakdownCard
          title="Collections by academic level"
          items={report.levelBreakdown}
          getLabel={(index) => report.levelBreakdown[index].level}
        />
      </section>

      {/* ================================================================
          Collection Transactions
      ================================================================ */}

      <section className="overflow-hidden rounded-2xl border bg-card shadow-sm">
        <div className="flex flex-col justify-between gap-2 border-b p-5 sm:flex-row sm:items-center sm:px-6">
          <div>
            <h2 className="font-semibold tracking-tight">
              Collection transactions
            </h2>

            <p className="mt-1 text-sm text-muted-foreground">
              Each record represents an allocation to an individual invoice.
            </p>
          </div>

          <span className="text-xs text-muted-foreground">
            {report.collections.length.toLocaleString("en-NG")} records
          </span>
        </div>

        {report.collections.length === 0 ? (
          <div className="px-5 py-14 text-center">
            <Wallet className="mx-auto size-9 text-muted-foreground" />

            <p className="mt-3 font-medium">No collections found</p>

            <p className="mt-1 text-sm text-muted-foreground">
              Try adjusting your report filters.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-muted/40 text-xs text-muted-foreground">
                <tr>
                  <th className="px-5 py-4 font-medium">Date</th>
                  <th className="px-5 py-4 font-medium">Student</th>
                  <th className="px-5 py-4 font-medium">Department / Level</th>
                  <th className="px-5 py-4 font-medium">Fee</th>
                  <th className="px-5 py-4 font-medium">Session / Semester</th>
                  <th className="px-5 py-4 font-medium">Reference</th>
                  <th className="px-5 py-4 text-right font-medium">Amount</th>
                </tr>
              </thead>

              <tbody className="divide-y">
                {report.collections.slice(0, 100).map((item) => (
                  <tr
                    key={item.id}
                    className="transition-colors hover:bg-muted/30"
                  >
                    <td className="whitespace-nowrap px-5 py-4 text-muted-foreground">
                      {formatDate(item.date)}
                    </td>

                    <td className="min-w-44 px-5 py-4">
                      <p className="font-medium">{item.studentName}</p>

                      <p className="mt-1 text-xs text-muted-foreground">
                        {item.matricNo}
                      </p>
                    </td>

                    <td className="whitespace-nowrap px-5 py-4">
                      {item.department} / {item.level}
                    </td>

                    <td className="min-w-36 px-5 py-4">
                      <p>{item.feeName}</p>

                      <p className="mt-1 text-xs text-muted-foreground">
                        {formatLabel(item.feeType)}
                      </p>
                    </td>

                    <td className="whitespace-nowrap px-5 py-4">
                      {item.session}

                      <p className="mt-1 text-xs text-muted-foreground">
                        {formatLabel(item.semester)}
                      </p>
                    </td>

                    <td className="whitespace-nowrap px-5 py-4 font-mono text-xs">
                      {item.reference}
                    </td>

                    <td className="whitespace-nowrap px-5 py-4 text-right font-semibold tabular-nums">
                      {formatNaira(item.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {report.collections.length > 100 && (
          <div className="border-t bg-muted/20 px-5 py-3 text-xs text-muted-foreground">
            Showing the latest 100 records. Export CSV for the complete report.
          </div>
        )}
      </section>

      {/* ================================================================
          Outstanding Invoices
      ================================================================ */}

      <section className="overflow-hidden rounded-2xl border bg-card shadow-sm">
        <div className="flex flex-col justify-between gap-2 border-b p-5 sm:flex-row sm:items-center sm:px-6">
          <div>
            <h2 className="font-semibold tracking-tight">
              Outstanding invoices
            </h2>

            <p className="mt-1 text-sm text-muted-foreground">
              Unpaid and partially paid invoices matching academic filters.
            </p>
          </div>

          <span className="text-xs text-muted-foreground">
            {report.outstanding.length.toLocaleString("en-NG")} records
          </span>
        </div>

        <p className="border-b bg-muted/20 px-5 py-3 text-xs text-muted-foreground sm:px-6">
          Collection date filters do not apply to outstanding invoice balances.
        </p>

        {report.outstanding.length === 0 ? (
          <div className="px-5 py-14 text-center">
            <ReceiptText className="mx-auto size-9 text-muted-foreground" />

            <p className="mt-3 font-medium">No outstanding invoices</p>

            <p className="mt-1 text-sm text-muted-foreground">
              There are no matching unpaid or partially paid invoices.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-muted/40 text-xs text-muted-foreground">
                <tr>
                  <th className="px-5 py-4 font-medium">Student</th>
                  <th className="px-5 py-4 font-medium">Department / Level</th>
                  <th className="px-5 py-4 font-medium">Fee</th>
                  <th className="px-5 py-4 font-medium">Session / Semester</th>
                  <th className="px-5 py-4 text-right font-medium">
                    Amount due
                  </th>
                  <th className="px-5 py-4 text-right font-medium">Paid</th>
                  <th className="px-5 py-4 text-right font-medium">Balance</th>
                </tr>
              </thead>

              <tbody className="divide-y">
                {report.outstanding.slice(0, 100).map((item) => (
                  <tr
                    key={item.id}
                    className="transition-colors hover:bg-muted/30"
                  >
                    <td className="min-w-44 px-5 py-4">
                      <p className="font-medium">{item.studentName}</p>

                      <p className="mt-1 text-xs text-muted-foreground">
                        {item.matricNo}
                      </p>
                    </td>

                    <td className="whitespace-nowrap px-5 py-4">
                      {item.department} / {item.level}
                    </td>

                    <td className="min-w-36 px-5 py-4">{item.feeName}</td>

                    <td className="whitespace-nowrap px-5 py-4">
                      {item.session}

                      <p className="mt-1 text-xs text-muted-foreground">
                        {formatLabel(item.semester)}
                      </p>
                    </td>

                    <td className="whitespace-nowrap px-5 py-4 text-right tabular-nums">
                      {formatNaira(item.amountDue)}
                    </td>

                    <td className="whitespace-nowrap px-5 py-4 text-right tabular-nums">
                      {formatNaira(item.amountPaid)}
                    </td>

                    <td className="whitespace-nowrap px-5 py-4 text-right font-semibold text-amber-700 tabular-nums">
                      {formatNaira(item.balance)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {report.outstanding.length > 100 && (
          <div className="border-t bg-muted/20 px-5 py-3 text-xs text-muted-foreground">
            Showing the first 100 records. Export CSV for the complete report.
          </div>
        )}
      </section>
    </div>
  );
}

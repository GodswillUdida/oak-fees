import Link from 'next/link';
import { requireRole } from '@/lib/auth';
import {
  getAdminReportData,
  type ReportFilters,
} from '@/lib/admin-reports';

export const instant = false;

function formatNaira(amount: number) {
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    maximumFractionDigits: 2,
  }).format(amount);
}

function formatLabel(value: string) {
  return value.replaceAll('_', ' ');
}

function SummaryCard({
  title,
  value,
  description,
}: {
  title: string;
  value: string;
  description: string;
}) {
  return (
    <div className="rounded-xl border bg-white p-5 shadow-sm">
      <p className="text-sm font-medium text-gray-500">{title}</p>
      <p className="mt-2 text-2xl font-bold text-gray-900">{value}</p>
      <p className="mt-1 text-xs text-gray-500">{description}</p>
    </div>
  );
}

export default async function AdminReportsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireRole(['ADMIN']);

  const params = await searchParams;

  const getValue = (key: string) => {
    const value = params[key];
    return typeof value === 'string' ? value : undefined;
  };

  const filters: ReportFilters = {
    dateFrom: getValue('dateFrom'),
    dateTo: getValue('dateTo'),
    session: getValue('session'),
    semester: getValue('semester'),
    department: getValue('department'),
    level: getValue('level'),
    feeType: getValue('feeType'),
  };

  const report = await getAdminReportData(filters);

  const exportParams = new URLSearchParams();

  for (const [key, value] of Object.entries(filters)) {
    if (value) exportParams.set(key, value);
  }

  const exportUrl = `/api/admin/reports/export?${exportParams.toString()}`;

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Financial Reports
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Monitor collections, outstanding fees, and payment performance.
          </p>
        </div>

        <Link
          href={exportUrl}
          className="inline-flex items-center justify-center rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
        >
          Export CSV
        </Link>
      </div>

      {/* Filters */}
      <form
        method="GET"
        className="grid grid-cols-1 gap-4 rounded-xl border bg-white p-5 sm:grid-cols-2 lg:grid-cols-4"
      >
        <div>
          <label className="mb-1 block text-sm font-medium">From date</label>
          <input
            type="date"
            name="dateFrom"
            defaultValue={filters.dateFrom}
            className="w-full rounded-lg border px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium">To date</label>
          <input
            type="date"
            name="dateTo"
            defaultValue={filters.dateTo}
            className="w-full rounded-lg border px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium">Academic session</label>
          <select
            name="session"
            defaultValue={filters.session ?? ''}
            className="w-full rounded-lg border px-3 py-2 text-sm"
          >
            <option value="">All sessions</option>
            {report.sessions.map((session) => (
              <option key={session} value={session}>
                {session}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium">Semester</label>
          <select
            name="semester"
            defaultValue={filters.semester ?? ''}
            className="w-full rounded-lg border px-3 py-2 text-sm"
          >
            <option value="">All semesters</option>
            <option value="FIRST">First semester</option>
            <option value="SECOND">Second semester</option>
          </select>
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium">Department</label>
          <select
            name="department"
            defaultValue={filters.department ?? ''}
            className="w-full rounded-lg border px-3 py-2 text-sm"
          >
            <option value="">All departments</option>
            <option value="COM">Computer Science</option>
            <option value="BUS">Business Administration</option>
            <option value="ACC">Accountancy</option>
            <option value="MKT">Marketing</option>
          </select>
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium">Academic level</label>
          <select
            name="level"
            defaultValue={filters.level ?? ''}
            className="w-full rounded-lg border px-3 py-2 text-sm"
          >
            <option value="">All levels</option>
            {['ND1', 'ND2', 'HND1', 'HND2'].map((level) => (
              <option key={level} value={level}>
                {level}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium">Fee type</label>
          <select
            name="feeType"
            defaultValue={filters.feeType ?? ''}
            className="w-full rounded-lg border px-3 py-2 text-sm"
          >
            <option value="">All fee types</option>
            <option value="SCHOOL_FEES">School fees</option>
            <option value="STUDY_MATERIAL">Study materials</option>
          </select>
        </div>

        <div className="flex items-end gap-2">
          <button
            type="submit"
            className="flex-1 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
          >
            Apply filters
          </button>
          <Link
            href="/admin/reports"
            className="rounded-lg border px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            Reset
          </Link>
        </div>
      </form>

      {/* Summary */}
      <section>
        <h2 className="mb-4 text-lg font-semibold text-gray-900">
          Financial overview
        </h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <SummaryCard
            title="Total collected"
            value={formatNaira(report.summary.totalCollected)}
            description={`${report.summary.successfulPayments} successful payments`}
          />

          <SummaryCard
            title="Outstanding balance"
            value={formatNaira(report.summary.totalOutstanding)}
            description={`${report.summary.outstandingInvoices} unpaid or partially paid invoices`}
          />

          <SummaryCard
            title="Total invoiced"
            value={formatNaira(report.summary.totalDue)}
            description="Amount due on outstanding invoices"
          />

          <SummaryCard
            title="Amount already paid"
            value={formatNaira(report.summary.totalPaid)}
            description="Payments allocated to outstanding invoices"
          />
        </div>
      </section>

      {/* Breakdown */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-xl border bg-white p-5">
          <h2 className="mb-4 font-semibold">Collections by fee type</h2>

          {report.feeBreakdown.length ? (
            <div className="space-y-3">
              {report.feeBreakdown.map((item) => (
                <div
                  key={item.type}
                  className="flex items-center justify-between gap-3 text-sm"
                >
                  <span className="text-gray-600">
                    {formatLabel(item.type)}
                  </span>
                  <span className="font-semibold">
                    {formatNaira(item.amount)}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-gray-500">No collection data found.</p>
          )}
        </div>

        <div className="rounded-xl border bg-white p-5">
          <h2 className="mb-4 font-semibold">Collections by department</h2>

          {report.departmentBreakdown.length ? (
            <div className="space-y-3">
              {report.departmentBreakdown.map((item) => (
                <div
                  key={item.department}
                  className="flex items-center justify-between gap-3 text-sm"
                >
                  <span className="text-gray-600">{item.department}</span>
                  <span className="font-semibold">
                    {formatNaira(item.amount)}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-gray-500">No collection data found.</p>
          )}
        </div>

        <div className="rounded-xl border bg-white p-5">
          <h2 className="mb-4 font-semibold">Collections by level</h2>

          {report.levelBreakdown.length ? (
            <div className="space-y-3">
              {report.levelBreakdown.map((item) => (
                <div
                  key={item.level}
                  className="flex items-center justify-between gap-3 text-sm"
                >
                  <span className="text-gray-600">{item.level}</span>
                  <span className="font-semibold">
                    {formatNaira(item.amount)}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-gray-500">No collection data found.</p>
          )}
        </div>
      </section>

      {/* Collections table */}
      <section className="overflow-hidden rounded-xl border bg-white">
        <div className="border-b p-5">
          <h2 className="font-semibold text-gray-900">Collection transactions</h2>
          <p className="mt-1 text-sm text-gray-500">
            Each row represents an allocation to an individual invoice.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50 text-xs uppercase text-gray-500">
              <tr>
                <th className="px-5 py-3">Date</th>
                <th className="px-5 py-3">Student</th>
                <th className="px-5 py-3">Department / Level</th>
                <th className="px-5 py-3">Fee</th>
                <th className="px-5 py-3">Session / Semester</th>
                <th className="px-5 py-3">Reference</th>
                <th className="px-5 py-3 text-right">Amount</th>
              </tr>
            </thead>

            <tbody className="divide-y">
              {report.collections.slice(0, 100).map((item) => (
                <tr key={item.id} className="hover:bg-gray-50">
                  <td className="whitespace-nowrap px-5 py-3">
                    {item.date
                      ? new Date(item.date).toLocaleDateString('en-NG')
                      : '—'}
                  </td>
                  <td className="px-5 py-3">
                    <p className="font-medium">{item.studentName}</p>
                    <p className="text-xs text-gray-500">{item.matricNo}</p>
                  </td>
                  <td className="whitespace-nowrap px-5 py-3">
                    {item.department} / {item.level}
                  </td>
                  <td className="px-5 py-3">
                    <p>{item.feeName}</p>
                    <p className="text-xs text-gray-500">
                      {formatLabel(item.feeType)}
                    </p>
                  </td>
                  <td className="whitespace-nowrap px-5 py-3">
                    {item.session}
                    <p className="text-xs text-gray-500">
                      {formatLabel(item.semester)}
                    </p>
                  </td>
                  <td className="px-5 py-3 font-mono text-xs">
                    {item.reference}
                  </td>
                  <td className="whitespace-nowrap px-5 py-3 text-right font-semibold">
                    {formatNaira(item.amount)}
                  </td>
                </tr>
              ))}

              {!report.collections.length && (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-gray-500">
                    No successful collections match these filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {report.collections.length > 100 && (
          <p className="border-t px-5 py-3 text-xs text-gray-500">
            Showing the latest 100 of {report.collections.length} allocation
            records. Export CSV to view all records.
          </p>
        )}
      </section>

      {/* Outstanding invoices */}
      <section className="overflow-hidden rounded-xl border bg-white">
        <div className="border-b p-5">
          <h2 className="font-semibold text-gray-900">Outstanding invoices</h2>
          <p className="mt-1 text-sm text-gray-500">
            Unpaid and partially paid invoices matching your academic filters.
            Collection date filters do not apply here.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50 text-xs uppercase text-gray-500">
              <tr>
                <th className="px-5 py-3">Student</th>
                <th className="px-5 py-3">Department / Level</th>
                <th className="px-5 py-3">Fee</th>
                <th className="px-5 py-3">Session / Semester</th>
                <th className="px-5 py-3 text-right">Amount due</th>
                <th className="px-5 py-3 text-right">Paid</th>
                <th className="px-5 py-3 text-right">Balance</th>
              </tr>
            </thead>

            <tbody className="divide-y">
              {report.outstanding.slice(0, 100).map((item) => (
                <tr key={item.id} className="hover:bg-gray-50">
                  <td className="px-5 py-3">
                    <p className="font-medium">{item.studentName}</p>
                    <p className="text-xs text-gray-500">{item.matricNo}</p>
                  </td>
                  <td className="whitespace-nowrap px-5 py-3">
                    {item.department} / {item.level}
                  </td>
                  <td className="px-5 py-3">{item.feeName}</td>
                  <td className="whitespace-nowrap px-5 py-3">
                    {item.session}
                    <p className="text-xs text-gray-500">
                      {formatLabel(item.semester)}
                    </p>
                  </td>
                  <td className="whitespace-nowrap px-5 py-3 text-right">
                    {formatNaira(item.amountDue)}
                  </td>
                  <td className="whitespace-nowrap px-5 py-3 text-right">
                    {formatNaira(item.amountPaid)}
                  </td>
                  <td className="whitespace-nowrap px-5 py-3 text-right font-semibold text-red-600">
                    {formatNaira(item.balance)}
                  </td>
                </tr>
              ))}

              {!report.outstanding.length && (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-gray-500">
                    No outstanding invoices match these filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {report.outstanding.length > 100 && (
          <p className="border-t px-5 py-3 text-xs text-gray-500">
            Showing the first 100 outstanding invoices. Export CSV to view all
            records.
          </p>
        )}
      </section>
    </div>
  );
}

import { AlertTriangle, CheckCircle2, ShieldCheck } from 'lucide-react';
import { requireRole } from '@/lib/auth';
import { getPaymentReconciliation } from '@/lib/reconciliation';

export const instant = false;

function formatNaira(value: string | number) {
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    maximumFractionDigits: 2,
  }).format(Number(value));
}

function formatDate(value: Date) {
  return new Date(value).toLocaleString('en-NG', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function SummaryCard({
  label,
  value,
}: {
  label: string;
  value: number;
}) {
  return (
    <div className="rounded-xl border bg-white p-5 shadow-sm">
      <p className="text-sm text-slate-500">{label}</p>
      <p className="mt-2 text-2xl font-bold text-slate-900">{value}</p>
    </div>
  );
}

function Section({
  title,
  description,
  count,
  children,
}: {
  title: string;
  description: string;
  count: number;
  children: React.ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-xl border bg-white">
      <div className="flex flex-col justify-between gap-2 border-b p-5 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-semibold text-slate-900">{title}</h2>
          <p className="mt-1 text-sm text-slate-500">{description}</p>
        </div>
        <span
          className={`w-fit rounded-full px-3 py-1 text-xs font-semibold ${
            count > 0
              ? 'bg-red-50 text-red-700'
              : 'bg-emerald-50 text-emerald-700'
          }`}
        >
          {count} found
        </span>
      </div>

      {count === 0 ? (
        <div className="flex items-center gap-2 px-5 py-6 text-sm text-emerald-700">
          <CheckCircle2 size={17} />
          No issues detected.
        </div>
      ) : (
        <div className="overflow-x-auto">{children}</div>
      )}
    </section>
  );
}

function Table({
  headers,
  children,
}: {
  headers: string[];
  children: React.ReactNode;
}) {
  return (
    <table className="w-full text-left text-sm">
      <thead className="bg-slate-50 text-xs uppercase text-slate-500">
        <tr>
          {headers.map((header) => (
            <th key={header} className="whitespace-nowrap px-5 py-3">
              {header}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="divide-y">{children}</tbody>
    </table>
  );
}

function Cell({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <td className={`whitespace-nowrap px-5 py-3 ${className ?? ''}`}>
      {children}
    </td>
  );
}

export default async function AdminReconciliationPage() {
  await requireRole(['ADMIN']);

  const report = await getPaymentReconciliation();
  const { summary } = report;

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="text-emerald-600" size={24} />
            <h1 className="text-2xl font-bold text-slate-900">
              Payment Reconciliation
            </h1>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Verify payment, allocation, invoice, and receipt consistency.
          </p>
        </div>

        <p className="text-xs text-slate-500">
          Last checked: {formatDate(report.checkedAt)}
        </p>
      </div>

      <div
        className={`flex items-start gap-3 rounded-xl border p-4 ${
          summary.issueCount > 0
            ? 'border-amber-200 bg-amber-50 text-amber-900'
            : 'border-emerald-200 bg-emerald-50 text-emerald-900'
        }`}
      >
        {summary.issueCount > 0 ? (
          <AlertTriangle className="mt-0.5 shrink-0" size={20} />
        ) : (
          <CheckCircle2 className="mt-0.5 shrink-0" size={20} />
        )}

        <div>
          <p className="font-semibold">
            {summary.issueCount > 0
              ? `${summary.issueCount} reconciliation flags detected`
              : 'No reconciliation flags detected'}
          </p>
          <p className="mt-1 text-sm">
            {summary.successfulPaymentsChecked} successful payments and{' '}
            {summary.invoicesChecked} relevant invoices checked. This report
            is read-only; no financial records have been modified.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          label="Successful payments checked"
          value={summary.successfulPaymentsChecked}
        />
        <SummaryCard
          label="Payments without receipts"
          value={summary.paymentsWithoutReceipts}
        />
        <SummaryCard
          label="Allocation mismatches"
          value={summary.allocationMismatches}
        />
        <SummaryCard
          label="Invoice balance mismatches"
          value={summary.invoiceBalanceMismatches}
        />
      </div>

      <Section
        title="Successful payments without receipts"
        description="A successful payment should have exactly one issued receipt."
        count={summary.paymentsWithoutReceipts}
      >
        <Table headers={['Reference', 'Method', 'Payment amount', 'Date']}>
          {report.paymentsWithoutReceipts.map((item) => (
            <tr key={item.id}>
              <Cell>{item.reference}</Cell>
              <Cell>{item.method}</Cell>
              <Cell>{formatNaira(item.amount)}</Cell>
              <Cell>{formatDate(item.createdAt)}</Cell>
            </tr>
          ))}
        </Table>
      </Section>

      <Section
        title="Successful payments without allocations"
        description="A settled payment must be allocated to at least one invoice."
        count={summary.paymentsWithoutAllocations}
      >
        <Table headers={['Reference', 'Method', 'Payment amount', 'Date']}>
          {report.paymentsWithoutAllocations.map((item) => (
            <tr key={item.id}>
              <Cell>{item.reference}</Cell>
              <Cell>{item.method}</Cell>
              <Cell>{formatNaira(item.amount)}</Cell>
              <Cell>{formatDate(item.createdAt)}</Cell>
            </tr>
          ))}
        </Table>
      </Section>

      <Section
        title="Payment allocation mismatches"
        description="The sum of successful payment allocations must equal the payment amount."
        count={summary.allocationMismatches}
      >
        <Table
          headers={[
            'Reference',
            'Payment amount',
            'Allocated amount',
            'Difference',
          ]}
        >
          {report.allocationMismatches.map((item) => (
            <tr key={item.id}>
              <Cell>{item.reference}</Cell>
              <Cell>{formatNaira(item.paymentAmount)}</Cell>
              <Cell>{formatNaira(item.allocatedAmount)}</Cell>
              <Cell className="font-semibold text-red-600">
                {formatNaira(item.difference)}
              </Cell>
            </tr>
          ))}
        </Table>
      </Section>

      <Section
        title="Invalid allocations"
        description="Checks for non-positive allocation amounts and allocations spanning different students, sessions, or semesters."
        count={summary.invalidAllocations}
      >
        <Table headers={['Payment reference', 'Invoice ID', 'Amount', 'Reason']}>
          {report.invalidAllocations.map((item) => (
            <tr key={item.id}>
              <Cell>{item.paymentReference}</Cell>
              <Cell className="font-mono text-xs">{item.invoiceId}</Cell>
              <Cell>{formatNaira(item.amount)}</Cell>
              <Cell className="whitespace-normal text-red-600">
                {item.reason}
              </Cell>
            </tr>
          ))}
        </Table>
      </Section>

      <Section
        title="Invoice balance mismatches"
        description="Recorded invoice amountPaid must equal its successful payment allocations."
        count={summary.invoiceBalanceMismatches}
      >
        <Table
          headers={[
            'Student',
            'Matric number',
            'Fee',
            'Invoice amountPaid',
            'Successful allocations',
            'Difference',
            'Status',
          ]}
        >
          {report.invoiceBalanceMismatches.map((item) => (
            <tr key={item.id}>
              <Cell>{item.studentName}</Cell>
              <Cell>{item.matricNo}</Cell>
              <Cell>{item.feeName}</Cell>
              <Cell>{formatNaira(item.recordedAmountPaid)}</Cell>
              <Cell>{formatNaira(item.successfulAllocations)}</Cell>
              <Cell className="font-semibold text-red-600">
                {formatNaira(item.difference)}
              </Cell>
              <Cell>{item.status}</Cell>
            </tr>
          ))}
        </Table>
      </Section>

      <Section
        title="Fully covered invoices not marked as paid"
        description="Successful allocations cover the invoice amount, but its status is not PAID."
        count={summary.fullyCoveredInvoices}
      >
        <Table
          headers={[
            'Student',
            'Matric number',
            'Fee',
            'Amount due',
            'Allocated',
            'Current status',
          ]}
        >
          {report.fullyCoveredInvoices.map((item) => (
            <tr key={item.id}>
              <Cell>{item.studentName}</Cell>
              <Cell>{item.matricNo}</Cell>
              <Cell>{item.feeName}</Cell>
              <Cell>{formatNaira(item.amountDue)}</Cell>
              <Cell>{formatNaira(item.successfulAllocations)}</Cell>
              <Cell className="font-semibold text-amber-700">
                {item.status}
              </Cell>
            </tr>
          ))}
        </Table>
      </Section>

      <Section
        title="Overpaid invoices"
        description="Successful allocations exceed the invoice amount due. Investigate before making any correction."
        count={summary.overpaidInvoices}
      >
        <Table
          headers={[
            'Student',
            'Matric number',
            'Fee',
            'Amount due',
            'Allocated',
            'Excess',
          ]}
        >
          {report.overpaidInvoices.map((item) => (
            <tr key={item.id}>
              <Cell>{item.studentName}</Cell>
              <Cell>{item.matricNo}</Cell>
              <Cell>{item.feeName}</Cell>
              <Cell>{formatNaira(item.amountDue)}</Cell>
              <Cell>{formatNaira(item.successfulAllocations)}</Cell>
              <Cell className="font-semibold text-red-600">
                {formatNaira(item.excess)}
              </Cell>
            </tr>
          ))}
        </Table>
      </Section>
    </div>
  );
}

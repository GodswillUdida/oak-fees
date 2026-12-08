
import type { ReactNode } from 'react';

import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  FileWarning,
  Receipt,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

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
  return new Intl.DateTimeFormat('en-NG', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
}

function SummaryCard({
  label,
  value,
  description,
  icon: Icon,
  tone = 'default',
}: {
  label: string;
  value: number;
  description: string;
  icon: LucideIcon;
  tone?: 'default' | 'success' | 'warning' | 'danger';
}) {
  const tones = {
    default: 'bg-primary/10 text-primary',
    success: 'bg-emerald-500/10 text-emerald-600',
    warning: 'bg-amber-500/10 text-amber-600',
    danger: 'bg-red-500/10 text-red-600',
  };

  return (
    <article className="rounded-2xl border bg-card p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-muted-foreground">
            {label}
          </p>

          <p className="mt-3 text-3xl font-bold tracking-tight tabular-nums">
            {value.toLocaleString('en-NG')}
          </p>

          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            {description}
          </p>
        </div>

        <div className={`shrink-0 rounded-xl p-3 ${tones[tone]}`}>
          <Icon className="size-5" aria-hidden="true" />
        </div>
      </div>
    </article>
  );
}

function ReconciliationSection({
  title,
  description,
  count,
  children,
}: {
  title: string;
  description: string;
  count: number;
  children: ReactNode;
}) {
  const hasIssues = count > 0;

  return (
    <section className="overflow-hidden rounded-2xl border bg-card shadow-sm">
      <div className="flex flex-col justify-between gap-3 border-b p-5 sm:flex-row sm:items-center">
        <div className="min-w-0">
          <h2 className="font-semibold tracking-tight">{title}</h2>
          <p className="mt-1 text-sm leading-5 text-muted-foreground">
            {description}
          </p>
        </div>

        <span
          className={`inline-flex w-fit shrink-0 items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold ${
            hasIssues
              ? 'bg-red-500/10 text-red-600'
              : 'bg-emerald-500/10 text-emerald-600'
          }`}
        >
          {hasIssues ? (
            <AlertTriangle className="size-3.5" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="size-3.5" aria-hidden="true" />
          )}

          {count.toLocaleString('en-NG')} {hasIssues ? 'found' : 'clear'}
        </span>
      </div>

      {hasIssues ? (
        <div className="overflow-x-auto">{children}</div>
      ) : (
        <div className="flex items-center gap-3 px-5 py-7">
          <div className="rounded-full bg-emerald-500/10 p-2 text-emerald-600">
            <CheckCircle2 className="size-5" aria-hidden="true" />
          </div>

          <div>
            <p className="text-sm font-medium">No issues detected</p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              This reconciliation check passed.
            </p>
          </div>
        </div>
      )}
    </section>
  );
}

function ReconciliationTable({
  label,
  headers,
  children,
}: {
  label: string;
  headers: string[];
  children: ReactNode;
}) {
  return (
    <table
      aria-label={label}
      className="w-full min-w-max text-left text-sm"
    >
      <thead className="bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
        <tr>
          {headers.map((header) => (
            <th
              key={header}
              scope="col"
              className="whitespace-nowrap px-5 py-3 font-semibold"
            >
              {header}
            </th>
          ))}
        </tr>
      </thead>

      <tbody className="divide-y divide-border">{children}</tbody>
    </table>
  );
}

function Cell({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <td className={`whitespace-nowrap px-5 py-3.5 ${className}`}>
      {children}
    </td>
  );
}

function DifferenceCell({ children }: { children: ReactNode }) {
  return (
    <Cell className="font-semibold text-red-600">
      {children}
    </Cell>
  );
}

export default async function AccountantReconciliationPage() {
  await requireRole(['ACCOUNTANT']);

  const report = await getPaymentReconciliation();
  const { summary } = report;

  const hasIssues = summary.issueCount > 0;

  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-8 pb-10">
      {/* Page heading */}
      <section className="space-y-4">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <ShieldCheck className="size-4" aria-hidden="true" />
          <span>Finance management</span>
          <span aria-hidden="true">/</span>
          <span>Reconciliation</span>
        </div>

        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-primary/10 p-2.5 text-primary">
                <ClipboardCheck className="size-6" aria-hidden="true" />
              </div>

              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Payment reconciliation
              </h1>
            </div>

            <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
              Examine payment records, invoice allocations, receipts and
              outstanding financial inconsistencies.
            </p>
          </div>

          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span className="size-2 rounded-full bg-emerald-500" />
            Last checked: {formatDate(report.checkedAt)}
          </div>
        </div>
      </section>

      {/* Overall result */}
      <section
        aria-label="Reconciliation result"
        className={`rounded-2xl border p-5 ${
          hasIssues
            ? 'border-amber-500/30 bg-amber-500/5'
            : 'border-emerald-500/30 bg-emerald-500/5'
        }`}
      >
        <div className="flex items-start gap-3">
          <div
            className={`rounded-xl p-2.5 ${
              hasIssues
                ? 'bg-amber-500/10 text-amber-600'
                : 'bg-emerald-500/10 text-emerald-600'
            }`}
          >
            {hasIssues ? (
              <AlertTriangle className="size-5" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="size-5" aria-hidden="true" />
            )}
          </div>

          <div className="min-w-0 flex-1">
            <h2 className="font-semibold tracking-tight">
              {hasIssues
                ? `${summary.issueCount.toLocaleString('en-NG')} reconciliation flags detected`
                : 'All reconciliation checks passed'}
            </h2>

            <p className="mt-1 text-sm leading-6 text-muted-foreground">
              {summary.successfulPaymentsChecked.toLocaleString('en-NG')}{' '}
              successful payments and{' '}
              {summary.invoicesChecked.toLocaleString('en-NG')} relevant
              invoices checked. This report is read-only; no financial
              records have been modified.
            </p>
          </div>
        </div>
      </section>

      {/* Summary cards */}
      <section
        aria-label="Reconciliation statistics"
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5"
      >
        <SummaryCard
          label="Successful payments"
          value={summary.successfulPaymentsChecked}
          description="Payments examined"
          icon={Wallet}
        />

        <SummaryCard
          label="Invoices checked"
          value={summary.invoicesChecked}
          description="Relevant invoices examined"
          icon={Receipt}
        />

        <SummaryCard
          label="Missing receipts"
          value={summary.paymentsWithoutReceipts}
          description="Successful payments without receipts"
          icon={FileWarning}
          tone={summary.paymentsWithoutReceipts > 0 ? 'danger' : 'success'}
        />

        <SummaryCard
          label="Allocation mismatches"
          value={summary.allocationMismatches}
          description="Payment and allocation totals differ"
          icon={AlertTriangle}
          tone={summary.allocationMismatches > 0 ? 'danger' : 'success'}
        />

        <SummaryCard
          label="Invoice balance mismatches"
          value={summary.invoiceBalanceMismatches}
          description="Recorded and allocated balances differ"
          icon={ClipboardCheck}
          tone={summary.invoiceBalanceMismatches > 0 ? 'danger' : 'success'}
        />
      </section>

      {/* Detailed findings */}
      <section className="space-y-5">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">
            Reconciliation findings
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Detailed checks of payment integrity and invoice consistency.
          </p>
        </div>

        <ReconciliationSection
          title="Successful payments without receipts"
          description="A successful payment should have an issued receipt."
          count={summary.paymentsWithoutReceipts}
        >
          <ReconciliationTable
            label="Payments without receipts"
            headers={['Reference', 'Method', 'Payment amount', 'Date']}
          >
            {report.paymentsWithoutReceipts.map((item) => (
              <tr key={item.id} className="hover:bg-muted/30">
                <Cell className="font-mono text-xs">{item.reference}</Cell>
                <Cell>{item.method}</Cell>
                <Cell className="font-medium tabular-nums">
                  {formatNaira(item.amount)}
                </Cell>
                <Cell className="text-muted-foreground">
                  {formatDate(item.createdAt)}
                </Cell>
              </tr>
            ))}
          </ReconciliationTable>
        </ReconciliationSection>

        <ReconciliationSection
          title="Successful payments without allocations"
          description="A settled payment must be allocated to at least one invoice."
          count={summary.paymentsWithoutAllocations}
        >
          <ReconciliationTable
            label="Payments without allocations"
            headers={['Reference', 'Method', 'Payment amount', 'Date']}
          >
            {report.paymentsWithoutAllocations.map((item) => (
              <tr key={item.id} className="hover:bg-muted/30">
                <Cell className="font-mono text-xs">{item.reference}</Cell>
                <Cell>{item.method}</Cell>
                <Cell className="font-medium tabular-nums">
                  {formatNaira(item.amount)}
                </Cell>
                <Cell className="text-muted-foreground">
                  {formatDate(item.createdAt)}
                </Cell>
              </tr>
            ))}
          </ReconciliationTable>
        </ReconciliationSection>

        <ReconciliationSection
          title="Payment allocation mismatches"
          description="Successful payment allocations should equal the payment amount."
          count={summary.allocationMismatches}
        >
          <ReconciliationTable
            label="Payment allocation mismatches"
            headers={[
              'Reference',
              'Payment amount',
              'Allocated amount',
              'Difference',
            ]}
          >
            {report.allocationMismatches.map((item) => (
              <tr key={item.id} className="hover:bg-muted/30">
                <Cell className="font-mono text-xs">{item.reference}</Cell>
                <Cell className="tabular-nums">
                  {formatNaira(item.paymentAmount)}
                </Cell>
                <Cell className="tabular-nums">
                  {formatNaira(item.allocatedAmount)}
                </Cell>
                <DifferenceCell>
                  {formatNaira(item.difference)}
                </DifferenceCell>
              </tr>
            ))}
          </ReconciliationTable>
        </ReconciliationSection>

        <ReconciliationSection
          title="Invalid allocations"
          description="Non-positive allocations or allocations spanning different students, sessions or semesters."
          count={summary.invalidAllocations}
        >
          <ReconciliationTable
            label="Invalid allocations"
            headers={['Payment reference', 'Invoice ID', 'Amount', 'Reason']}
          >
            {report.invalidAllocations.map((item) => (
              <tr key={item.id} className="hover:bg-muted/30">
                <Cell className="font-mono text-xs">
                  {item.paymentReference}
                </Cell>
                <Cell className="font-mono text-xs">{item.invoiceId}</Cell>
                <Cell className="tabular-nums">
                  {formatNaira(item.amount)}
                </Cell>
                <Cell className="max-w-sm whitespace-normal text-red-600">
                  {item.reason}
                </Cell>
              </tr>
            ))}
          </ReconciliationTable>
        </ReconciliationSection>

        <ReconciliationSection
          title="Invoice balance mismatches"
          description="Recorded invoice amount paid should equal successful payment allocations."
          count={summary.invoiceBalanceMismatches}
        >
          <ReconciliationTable
            label="Invoice balance mismatches"
            headers={[
              'Student',
              'Matric number',
              'Fee',
              'Recorded paid',
              'Successful allocations',
              'Difference',
              'Status',
            ]}
          >
            {report.invoiceBalanceMismatches.map((item) => (
              <tr key={item.id} className="hover:bg-muted/30">
                <Cell className="font-medium">{item.studentName}</Cell>
                <Cell className="font-mono text-xs">{item.matricNo}</Cell>
                <Cell>{item.feeName}</Cell>
                <Cell className="tabular-nums">
                  {formatNaira(item.recordedAmountPaid)}
                </Cell>
                <Cell className="tabular-nums">
                  {formatNaira(item.successfulAllocations)}
                </Cell>
                <DifferenceCell>
                  {formatNaira(item.difference)}
                </DifferenceCell>
                <Cell>{item.status}</Cell>
              </tr>
            ))}
          </ReconciliationTable>
        </ReconciliationSection>

        <ReconciliationSection
          title="Fully covered invoices not marked as paid"
          description="Successful allocations cover the invoice amount, but its status is not PAID."
          count={summary.fullyCoveredInvoices}
        >
          <ReconciliationTable
            label="Fully covered invoices not marked paid"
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
              <tr key={item.id} className="hover:bg-muted/30">
                <Cell className="font-medium">{item.studentName}</Cell>
                <Cell className="font-mono text-xs">{item.matricNo}</Cell>
                <Cell>{item.feeName}</Cell>
                <Cell className="tabular-nums">
                  {formatNaira(item.amountDue)}
                </Cell>
                <Cell className="tabular-nums">
                  {formatNaira(item.successfulAllocations)}
                </Cell>
                <Cell className="font-semibold text-amber-600">
                  {item.status}
                </Cell>
              </tr>
            ))}
          </ReconciliationTable>
        </ReconciliationSection>

        <ReconciliationSection
          title="Overpaid invoices"
          description="Successful allocations exceed the invoice amount due."
          count={summary.overpaidInvoices}
        >
          <ReconciliationTable
            label="Overpaid invoices"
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
              <tr key={item.id} className="hover:bg-muted/30">
                <Cell className="font-medium">{item.studentName}</Cell>
                <Cell className="font-mono text-xs">{item.matricNo}</Cell>
                <Cell>{item.feeName}</Cell>
                <Cell className="tabular-nums">
                  {formatNaira(item.amountDue)}
                </Cell>
                <Cell className="tabular-nums">
                  {formatNaira(item.successfulAllocations)}
                </Cell>
                <DifferenceCell>
                  {formatNaira(item.excess)}
                </DifferenceCell>
              </tr>
            ))}
          </ReconciliationTable>
        </ReconciliationSection>
      </section>

      {/* Financial integrity notice */}
      <footer className="rounded-xl border bg-muted/30 p-4">
        <div className="flex items-start gap-3">
          <ShieldCheck
            className="mt-0.5 size-5 shrink-0 text-muted-foreground"
            aria-hidden="true"
          />

          <div>
            <p className="text-sm font-medium">
              Financial integrity notice
            </p>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              Reconciliation findings are diagnostic only. Verify
              discrepancies against payment provider records, allocation
              history and audit logs before requesting or performing
              financial corrections. This page does not modify payment
              records or invoice balances.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}

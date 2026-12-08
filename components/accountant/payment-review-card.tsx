
'use client';

import { useId, useState } from 'react';
import { useActionState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  Clock3,
  FileImage,
  ShieldCheck,
  XCircle,
} from 'lucide-react';

import {
  approveTransferAction,
  rejectTransferAction,
  type ReviewActionState,
} from '@/actions/review';

interface PaymentReviewCardProps {
  payment: {
    id: string;
    amount: string;
    reference: string;
    bankReference: string | null;
    createdAt: string;
    proofNote: string | null;
    proofImageUrl: string | null;

    students: Array<{
      id: string;
      fullName: string;
      matricNo: string;
      department: string;
      level: string;
    }>;

    allocations: Array<{
      id: string;
      amount: string;
      feeName: string;
      feeType: string;
      session: string;
      semester: string;
    }>;
  };
}

const initialState: ReviewActionState = {};

const currencyFormatter = new Intl.NumberFormat('en-NG', {
  style: 'currency',
  currency: 'NGN',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function formatNaira(amount: string) {
  return currencyFormatter.format(Number(amount));
}

function formatDate(date: string) {
  return new Intl.DateTimeFormat('en-NG', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(date));
}

function formatEnum(value: string) {
  return value.replaceAll('_', ' ');
}

export function PaymentReviewCard({
  payment,
}: PaymentReviewCardProps) {
  const reasonId = useId();

  const [approvalState, approveAction, approving] = useActionState(
    approveTransferAction,
    initialState,
  );

  const [rejectionState, rejectAction, rejecting] = useActionState(
    rejectTransferAction,
    initialState,
  );

  const [confirmApproval, setConfirmApproval] = useState(false);
  const [showRejection, setShowRejection] = useState(false);

  const busy = approving || rejecting;

  const allocationTotal = payment.allocations.reduce(
    (total, allocation) => total + Number(allocation.amount),
    0,
  );

  const paymentAmount = Number(payment.amount);

  const allocationMatches =
    Math.abs(allocationTotal - paymentAmount) < 0.001;

  return (
    <article className="overflow-hidden rounded-xl border bg-card shadow-sm">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b p-5 sm:flex-row sm:items-start">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-semibold tracking-tight">
              {payment.students.length === 1
                ? payment.students[0].fullName
                : payment.students.length > 1
                  ? `${payment.students.length} students`
                  : 'Unidentified student'}
            </h2>

            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-medium text-amber-800 dark:bg-amber-950/50 dark:text-amber-300">
              <Clock3 className="size-3" />
              Pending review
            </span>
          </div>

          {payment.students.map((student) => (
            <div
              key={student.id}
              className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground"
            >
              <span>{student.matricNo}</span>
              <span>·</span>
              <span>{student.department}</span>
              <span>·</span>
              <span>{student.level}</span>
            </div>
          ))}
        </div>

        <div className="sm:text-right">
          <p className="text-2xl font-bold tracking-tight tabular-nums">
            {formatNaira(payment.amount)}
          </p>

          <p className="mt-1 text-xs text-muted-foreground">
            Submitted {formatDate(payment.createdAt)}
          </p>
        </div>
      </div>

      <div className="space-y-6 p-5">
        {/* Payment information */}
        <section>
          <h3 className="mb-3 text-sm font-semibold">
            Transaction information
          </h3>

          <div className="grid gap-4 rounded-lg bg-muted/40 p-4 sm:grid-cols-2">
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">
                System payment reference
              </p>

              <p className="mt-1 break-all font-mono text-sm font-medium">
                {payment.reference}
              </p>
            </div>

            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">
                Bank transfer reference
              </p>

              <p className="mt-1 break-all font-mono text-sm font-medium">
                {payment.bankReference ?? 'Not provided'}
              </p>
            </div>

            <div>
              <p className="text-xs text-muted-foreground">
                Payment method
              </p>

              <p className="mt-1 text-sm font-medium">
                Bank Transfer
              </p>
            </div>

            <div>
              <p className="text-xs text-muted-foreground">
                Allocated invoices
              </p>

              <p className="mt-1 text-sm font-medium">
                {payment.allocations.length}
              </p>
            </div>
          </div>
        </section>

        {/* Allocation details */}
        <section>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold">
              Payment allocation
            </h3>

            <span className="text-xs text-muted-foreground">
              {payment.allocations.length} allocation(s)
            </span>
          </div>

          {payment.allocations.length === 0 ? (
            <div className="rounded-lg border border-dashed p-5 text-center">
              <AlertCircle className="mx-auto size-5 text-amber-600" />
              <p className="mt-2 text-sm font-medium">
                No invoice allocations found
              </p>
            </div>
          ) : (
            <div className="overflow-hidden rounded-lg border">
              {payment.allocations.map((allocation) => (
                <div
                  key={allocation.id}
                  className="flex flex-col justify-between gap-2 border-b p-3 last:border-b-0 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0">
                    <p className="font-medium">
                      {allocation.feeName}
                    </p>

                    <p className="mt-1 text-xs text-muted-foreground">
                      {formatEnum(allocation.feeType)}
                      {' · '}
                      {allocation.session}
                      {' · '}
                      {formatEnum(allocation.semester)}
                    </p>
                  </div>

                  <p className="font-semibold tabular-nums sm:text-right">
                    {formatNaira(allocation.amount)}
                  </p>
                </div>
              ))}
            </div>
          )}

          <div className="mt-3 flex flex-col gap-2 rounded-lg bg-muted/40 p-4 text-sm">
            <div className="flex justify-between gap-3">
              <span className="text-muted-foreground">
                Allocation total
              </span>
              <span className="font-medium tabular-nums">
                {formatNaira(String(allocationTotal))}
              </span>
            </div>

            <div className="flex justify-between gap-3">
              <span className="text-muted-foreground">
                Submitted payment
              </span>
              <span className="font-semibold tabular-nums">
                {formatNaira(payment.amount)}
              </span>
            </div>

            <div className="flex items-center justify-between gap-3 border-t pt-2">
              <span className="font-medium">
                Allocation comparison
              </span>

              {allocationMatches && payment.allocations.length > 0 ? (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="size-4" />
                  Amounts match
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-destructive">
                  <AlertCircle className="size-4" />
                  Amounts differ
                </span>
              )}
            </div>
          </div>
        </section>

        {/* Student note */}
        {payment.proofNote && (
          <section>
            <h3 className="mb-2 text-sm font-semibold">
              Student payment note
            </h3>

            <div className="whitespace-pre-wrap wrap-break-word rounded-lg border bg-muted/20 p-4 text-sm leading-relaxed">
              {payment.proofNote}
            </div>
          </section>
        )}

        {/* Payment evidence */}
        <section>
          <h3 className="mb-3 text-sm font-semibold">
            Payment evidence
          </h3>

          {payment.proofImageUrl ? (
            <div className="flex flex-col gap-3 rounded-lg border p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <div className="rounded-lg bg-primary/10 p-2 text-primary">
                  <FileImage className="size-5" />
                </div>

                <div>
                  <p className="text-sm font-medium">
                    Uploaded transfer evidence
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Open the submitted document to inspect it.
                  </p>
                </div>
              </div>

              <a
                href={payment.proofImageUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition-colors hover:bg-muted"
              >
                View evidence
                <ArrowUpRight className="size-4" />
              </a>
            </div>
          ) : (
            <div className="flex items-center gap-3 rounded-lg border border-amber-200 bg-amber-50/50 p-4 text-sm dark:border-amber-900 dark:bg-amber-950/20">
              <AlertCircle className="size-5 shrink-0 text-amber-600" />
              <p>
                No proof image was uploaded with this transfer.
              </p>
            </div>
          )}
        </section>

        {/* Action feedback */}
        {approvalState.error && (
          <p
            role="alert"
            className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
          >
            {approvalState.error}
          </p>
        )}

        {approvalState.success && (
          <p
            role="status"
            className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-300"
          >
            {approvalState.success}
          </p>
        )}

        {rejectionState.error && (
          <p
            role="alert"
            className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
          >
            {rejectionState.error}
          </p>
        )}

        {rejectionState.success && (
          <p
            role="status"
            className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-300"
          >
            {rejectionState.success}
          </p>
        )}

        {/* Review actions */}
        <section className="border-t pt-5">
          <div className="mb-4 flex items-start gap-3">
            <ShieldCheck className="mt-0.5 size-5 text-muted-foreground" />

            <div>
              <h3 className="text-sm font-semibold">
                Review decision
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                Verify the bank transaction independently before approving.
                Approval will settle the payment and generate a receipt.
              </p>
            </div>
          </div>

          <div className="grid gap-3 lg:grid-cols-2">
            {/* Approval */}
            <form action={approveAction} className="space-y-3">
              <input
                type="hidden"
                name="paymentId"
                value={payment.id}
              />

              {!confirmApproval ? (
                <button
                  type="button"
                  disabled={busy || !allocationMatches || payment.allocations.length === 0}
                  onClick={() => setConfirmApproval(true)}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <CheckCircle2 className="size-4" />
                  Approve payment
                </button>
              ) : (
                <div className="space-y-3 rounded-lg border border-emerald-300 bg-emerald-50/50 p-3 dark:border-emerald-900 dark:bg-emerald-950/20">
                  <p className="text-sm font-medium">
                    Confirm payment approval?
                  </p>

                  <p className="text-xs text-muted-foreground">
                    This will settle {formatNaira(payment.amount)} and
                    generate a receipt.
                  </p>

                  <div className="flex gap-2">
                    <button
                      type="submit"
                      disabled={busy}
                      className="flex-1 rounded-lg bg-emerald-600 px-3 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                    >
                      {approving ? 'Approving...' : 'Confirm approval'}
                    </button>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setConfirmApproval(false)}
                      className="rounded-lg border px-3 py-2.5 text-sm font-medium hover:bg-muted"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </form>

            {/* Rejection */}
            <div className="space-y-3">
              {!showRejection ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setShowRejection(true)}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-destructive/40 px-4 py-3 text-sm font-semibold text-destructive transition-colors hover:bg-destructive/5 disabled:opacity-50"
                >
                  <XCircle className="size-4" />
                  Reject payment
                </button>
              ) : (
                <form action={rejectAction} className="space-y-3">
                  <input
                    type="hidden"
                    name="paymentId"
                    value={payment.id}
                  />

                  <label
                    htmlFor={reasonId}
                    className="text-sm font-medium"
                  >
                    Rejection reason
                  </label>

                  <textarea
                    id={reasonId}
                    name="reason"
                    required
                    minLength={5}
                    maxLength={500}
                    rows={3}
                    disabled={busy}
                    placeholder="Explain why this payment is being rejected..."
                    className="w-full resize-y rounded-lg border bg-background px-3 py-2 text-sm outline-none transition focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
                  />

                  <div className="flex gap-2">
                    <button
                      type="submit"
                      disabled={busy}
                      className="flex-1 rounded-lg bg-destructive px-3 py-2.5 text-sm font-semibold text-destructive-foreground hover:opacity-90 disabled:opacity-50"
                    >
                      {rejecting ? 'Rejecting...' : 'Confirm rejection'}
                    </button>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setShowRejection(false)}
                      className="rounded-lg border px-3 py-2.5 text-sm font-medium hover:bg-muted"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </section>
      </div>
    </article>
  );
}

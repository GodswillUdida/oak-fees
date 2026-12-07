
'use client';

import { useActionState } from 'react';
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
    createdAt: string;
    proofNote: string | null;
    proofImageUrl: string | null;
    student: {
      fullName: string;
      matricNo: string;
      department: string;
      level: string;
    };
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

function formatNaira(amount: string) {
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    minimumFractionDigits: 2,
  }).format(Number(amount));
}

function formatDate(date: string) {
  return new Intl.DateTimeFormat('en-NG', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(date));
}

export function PaymentReviewCard({
  payment,
}: PaymentReviewCardProps) {
  const [approvalState, approveAction, approving] = useActionState(
    approveTransferAction,
    initialState
  );

  const [rejectionState, rejectAction, rejecting] = useActionState(
    rejectTransferAction,
    initialState
  );

  return (
    <article className="rounded-xl border bg-card p-5 shadow-sm">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-semibold">{payment.student.fullName}</h2>
            <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-medium text-amber-800">
              Pending review
            </span>
          </div>

          <p className="mt-1 text-sm text-muted-foreground">
            {payment.student.matricNo}
          </p>

          <p className="text-sm text-muted-foreground">
            {payment.student.department} · {payment.student.level}
          </p>
        </div>

        <div className="sm:text-right">
          <p className="text-2xl font-bold tabular-nums">
            {formatNaira(payment.amount)}
          </p>
          <p className="text-xs text-muted-foreground">
            {formatDate(payment.createdAt)}
          </p>
        </div>
      </div>

      <div className="my-4 border-t" />

      <div className="grid gap-2 text-sm sm:grid-cols-2">
        <div>
          <p className="text-muted-foreground">Payment reference</p>
          <p className="break-all font-mono text-xs">
            {payment.reference}
          </p>
        </div>

        <div>
          <p className="text-muted-foreground">Payment method</p>
          <p className="font-medium">Bank transfer</p>
        </div>
      </div>

      <div className="mt-5">
        <h3 className="mb-3 text-sm font-semibold">
          Payment allocation
        </h3>

        <div className="overflow-hidden rounded-lg border">
          {payment.allocations.map((allocation) => (
            <div
              key={allocation.id}
              className="flex flex-col gap-1 border-b p-3 last:border-b-0 sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <p className="font-medium">{allocation.feeName}</p>
                <p className="text-xs text-muted-foreground">
                  {allocation.feeType.replaceAll('_', ' ')} ·{' '}
                  {allocation.session} ·{' '}
                  {allocation.semester.replaceAll('_', ' ')}
                </p>
              </div>

              <p className="font-semibold tabular-nums">
                {formatNaira(allocation.amount)}
              </p>
            </div>
          ))}
        </div>
      </div>

      {payment.proofNote && (
        <div className="mt-4 rounded-lg bg-muted/50 p-3">
          <p className="mb-1 text-xs font-semibold text-muted-foreground">
            Student payment note
          </p>
          <p className="whitespace-pre-wrap text-sm">
            {payment.proofNote}
          </p>
        </div>
      )}

      {payment.proofImageUrl && (
        <div className="mt-4">
          <p className="mb-2 text-xs font-semibold text-muted-foreground">
            Proof of payment
          </p>

          <a
            href={payment.proofImageUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex rounded-lg border px-3 py-2 text-sm font-medium hover:bg-muted"
          >
            View uploaded proof ↗
          </a>
        </div>
      )}

      <div className="my-5 border-t" />

      <div className="grid gap-4 lg:grid-cols-2">
        <form action={approveAction} className="space-y-2">
          <input
            type="hidden"
            name="paymentId"
            value={payment.id}
          />

          {approvalState.error && (
            <p role="alert" className="text-sm text-destructive">
              {approvalState.error}
            </p>
          )}

          {approvalState.success && (
            <p role="status" className="text-sm text-green-700">
              {approvalState.success}
            </p>
          )}

          <button
            type="submit"
            disabled={approving || rejecting}
            className="w-full rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {approving ? 'Approving...' : 'Approve payment'}
          </button>
        </form>

        <form action={rejectAction} className="space-y-2">
          <input
            type="hidden"
            name="paymentId"
            value={payment.id}
          />

          <label
            htmlFor={`reason-${payment.id}`}
            className="text-sm font-medium"
          >
            Rejection reason
          </label>

          <textarea
            id={`reason-${payment.id}`}
            name="reason"
            required
            minLength={5}
            maxLength={500}
            rows={2}
            placeholder="Explain why this payment is being rejected..."
            className="w-full rounded-lg border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
          />

          {rejectionState.error && (
            <p role="alert" className="text-sm text-destructive">
              {rejectionState.error}
            </p>
          )}

          {rejectionState.success && (
            <p role="status" className="text-sm text-green-700">
              {rejectionState.success}
            </p>
          )}

          <button
            type="submit"
            disabled={rejecting || approving}
            className="w-full rounded-lg border border-destructive px-4 py-2.5 text-sm font-semibold text-destructive transition hover:bg-destructive/10 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {rejecting ? 'Rejecting...' : 'Reject payment'}
          </button>
        </form>
      </div>
    </article>
  );
}

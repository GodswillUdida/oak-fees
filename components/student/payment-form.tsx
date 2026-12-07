
'use client';

import { useActionState, useMemo, useState } from 'react';
import {
  CreditCard,
  Loader2,
  ShieldCheck,
  Building2,
} from 'lucide-react';

import {
  initiatePaystackPaymentAction,
  submitBankTransferAction,
  type PaymentActionState,
} from '@/actions/payment';

export interface PayableInvoice {
  id: string;
  name: string;
  type: 'SCHOOL_FEES' | 'STUDY_MATERIAL';
  amountDue: string;
  amountPaid: string;
  pendingAmount: string;
  balance: string;
}

interface PaymentFormProps {
  invoices: PayableInvoice[];
  initialInvoiceId: string;
  session: string;
  semester: string;
}

const initialState: PaymentActionState = {};

function formatNaira(amount: number | string) {
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    minimumFractionDigits: 2,
  }).format(Number(amount));
}

export function PaymentForm({
  invoices,
  initialInvoiceId,
  session,
  semester,
}: PaymentFormProps) {
  const [paystackState, paystackAction, paystackPending] = useActionState(
    initiatePaystackPaymentAction,
    initialState,
  );

  const [transferState, transferAction, transferPending] = useActionState(
    submitBankTransferAction,
    initialState,
  );

  const [selectedIds, setSelectedIds] = useState<string[]>([
    initialInvoiceId,
  ]);

  const [amounts, setAmounts] = useState<Record<string, string>>(
    Object.fromEntries(
      invoices.map((invoice) => [invoice.id, invoice.balance]),
    ),
  );

  const [bankReference, setBankReference] = useState('');
  const [transferNote, setTransferNote] = useState('');

  const selectedInvoices = useMemo(
    () => invoices.filter((invoice) => selectedIds.includes(invoice.id)),
    [invoices, selectedIds],
  );

  const total = selectedInvoices.reduce(
    (sum, invoice) => sum + Number(amounts[invoice.id] ?? 0),
    0,
  );

  const allocations = selectedInvoices.map((invoice) => ({
    invoiceId: invoice.id,
    amount: amounts[invoice.id] ?? '',
  }));

  const hasInvalidAmount = selectedInvoices.some((invoice) => {
    const amount = Number(amounts[invoice.id]);

    return (
      !amounts[invoice.id]?.trim() ||
      !Number.isFinite(amount) ||
      amount <= 0 ||
      amount > Number(invoice.balance)
    );
  });

  const canSubmit =
    selectedInvoices.length > 0 &&
    !hasInvalidAmount &&
    total > 0 &&
    !paystackPending &&
    !transferPending;

  function toggleInvoice(invoiceId: string) {
    setSelectedIds((current) =>
      current.includes(invoiceId)
        ? current.filter((id) => id !== invoiceId)
        : [...current, invoiceId],
    );
  }

  function updateAmount(invoiceId: string, value: string) {
    setAmounts((current) => ({
      ...current,
      [invoiceId]: value,
    }));
  }

  const allocationInput = (
    <input
      type="hidden"
      name="allocations"
      value={JSON.stringify(allocations)}
    />
  );

  return (
    <div className="space-y-6">
      <section className="rounded-xl border bg-white p-5">
        <div className="mb-4">
          <h2 className="font-semibold text-slate-900">
            Select invoices
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Select one or both fee types for this semester. Different
            semesters must be paid separately.
          </p>
        </div>

        <div className="space-y-4">
          {invoices.map((invoice) => {
            const selected = selectedIds.includes(invoice.id);

            return (
              <div
                key={invoice.id}
                className={`rounded-lg border p-4 transition ${
                  selected
                    ? 'border-slate-900 bg-slate-50'
                    : 'border-slate-200'
                }`}
              >
                <label className="flex cursor-pointer items-start gap-3">
                  <input
                    type="checkbox"
                    checked={selected}
                    onChange={() => toggleInvoice(invoice.id)}
                    className="mt-1 size-4 accent-slate-900"
                  />

                  <span className="min-w-0 flex-1">
                    <span className="block font-medium text-slate-900">
                      {invoice.name}
                    </span>
                    <span className="mt-1 block text-xs text-muted-foreground">
                      {invoice.type === 'SCHOOL_FEES'
                        ? 'School fees'
                        : 'Study materials'}
                    </span>
                  </span>

                  <span className="text-right">
                    <span className="block text-sm font-semibold text-slate-900">
                      {formatNaira(invoice.balance)}
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      Available balance
                    </span>
                  </span>
                </label>

                {selected && (
                  <div className="mt-4 border-t pt-4">
                    <label
                      htmlFor={`amount-${invoice.id}`}
                      className="mb-2 block text-sm font-medium text-slate-700"
                    >
                      Amount to pay (₦)
                    </label>

                    <input
                      id={`amount-${invoice.id}`}
                      type="number"
                      inputMode="decimal"
                      min="0.01"
                      max={invoice.balance}
                      step="0.01"
                      required
                      value={amounts[invoice.id] ?? ''}
                      onChange={(event) =>
                        updateAmount(invoice.id, event.target.value)
                      }
                      className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10"
                    />

                    <p className="mt-1 text-xs text-muted-foreground">
                      Maximum: {formatNaira(invoice.balance)}
                    </p>
                  </div>
                )}

                {!selected && (
                  <p className="mt-2 pl-7 text-xs text-muted-foreground">
                    Paid: {formatNaira(invoice.amountPaid)}
                    {Number(invoice.pendingAmount) > 0 &&
                      ` · Reserved in pending payments: ${formatNaira(invoice.pendingAmount)}`}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <section className="rounded-xl border bg-white p-5">
        <h2 className="font-semibold text-slate-900">
          Payment summary
        </h2>

        <div className="mt-4 space-y-3 text-sm">
          <div className="flex justify-between gap-4 text-muted-foreground">
            <span>Academic session</span>
            <span className="font-medium text-slate-900">{session}</span>
          </div>

          <div className="flex justify-between gap-4 text-muted-foreground">
            <span>Semester</span>
            <span className="font-medium text-slate-900">
              {semester === 'FIRST' ? 'First Semester' : 'Second Semester'}
            </span>
          </div>

          <div className="flex justify-between gap-4 text-muted-foreground">
            <span>Selected invoices</span>
            <span className="font-medium text-slate-900">
              {selectedInvoices.length}
            </span>
          </div>

          <div className="flex justify-between gap-4 border-t pt-3">
            <span className="font-semibold text-slate-900">
              Total payment
            </span>
            <span className="text-xl font-bold text-slate-900">
              {formatNaira(total)}
            </span>
          </div>
        </div>

        {hasInvalidAmount && selectedInvoices.length > 0 && (
          <p className="mt-3 text-xs text-red-600">
            Enter a valid amount for every selected invoice. An amount
            cannot exceed its available balance.
          </p>
        )}
      </section>

      <section className="rounded-xl border bg-white p-5">
        <div className="flex items-center gap-2">
          <CreditCard className="size-5" />
          <h2 className="font-semibold text-slate-900">
            Pay online with Paystack
          </h2>
        </div>

        {paystackState.error && (
          <p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">
            {paystackState.error}
          </p>
        )}

        <form action={paystackAction}>
          {allocationInput}

          <button
            type="submit"
            disabled={!canSubmit || total < 100}
            className="mt-5 inline-flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {paystackPending ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                Preparing payment...
              </>
            ) : (
              <>
                <CreditCard className="size-4" />
                Continue to Paystack
              </>
            )}
          </button>
        </form>

        <p className="mt-3 flex items-center justify-center gap-2 text-xs text-muted-foreground">
          <ShieldCheck className="size-4 text-emerald-600" />
          Secure payment processing through Paystack. Minimum ₦100.
        </p>
      </section>

      <section className="rounded-xl border bg-white p-5">
        <div className="flex items-center gap-2">
          <Building2 className="size-5" />
          <h2 className="font-semibold text-slate-900">
            Pay by bank transfer
          </h2>
        </div>

        <p className="mt-2 text-sm text-muted-foreground">
          Transfer the selected amount to the school&apos;s official bank
          account. Enter your transfer reference and a short note below.
          Your payment will remain pending until an accountant verifies it.
        </p>

        {transferState.error && (
          <p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">
            {transferState.error}
          </p>
        )}

        {transferState.success && (
          <p role="status" className="mt-3 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">
            {transferState.success}
          </p>
        )}

        <form action={transferAction} className="mt-5 space-y-4">
          {allocationInput}

          <div>
            <label
              htmlFor="bankReference"
              className="mb-2 block text-sm font-medium text-slate-700"
            >
              Bank transfer reference
            </label>
            <input
              id="bankReference"
              name="bankReference"
              required
              minLength={4}
              maxLength={100}
              value={bankReference}
              onChange={(event) => setBankReference(event.target.value)}
              placeholder="Enter your bank transaction reference"
              className="h-11 w-full rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10"
            />
          </div>

          <div>
            <label
              htmlFor="transferNote"
              className="mb-2 block text-sm font-medium text-slate-700"
            >
              Payment note
            </label>
            <textarea
              id="transferNote"
              name="transferNote"
              required
              minLength={5}
              maxLength={500}
              rows={3}
              value={transferNote}
              onChange={(event) => setTransferNote(event.target.value)}
              placeholder="Add any useful details about your transfer"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10"
            />
          </div>

          <button
            type="submit"
            disabled={
              !canSubmit ||
              !bankReference.trim() ||
              !transferNote.trim()
            }
            className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {transferPending ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                Submitting transfer...
              </>
            ) : (
              <>
                <Building2 className="size-4" />
                Submit bank transfer
              </>
            )}
          </button>
        </form>
      </section>
    </div>
  );
}


import Link from 'next/link';
import { requireRole } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { verifyTransaction } from '@/lib/paystack';
import {
  settlePaystackPayment,
  SettlementError,
} from '@/lib/settlement';

export const instant = false;

interface CallbackPageProps {
  searchParams: Promise<{
    reference?: string;
    trxref?: string;
  }>;
}

type CallbackStatus = 'success' | 'pending' | 'error';

interface CallbackResultData {
  title: string;
  message: string;
  status: CallbackStatus;
}

export default async function StudentPaymentCallbackPage({
  searchParams,
}: CallbackPageProps) {
  const session = await requireRole(['STUDENT']);
  const params = await searchParams;

  const reference = (
    params.reference ??
    params.trxref ??
    ''
  ).trim();

  if (!reference || reference.length > 100) {
    return (
      <CallbackResult
        title="Invalid payment reference"
        message="We could not identify this payment. Please check your payment history."
        status="error"
      />
    );
  }

  const payment = await prisma.payment.findUnique({
    where: { reference },
    select: {
      id: true,
      method: true,
      status: true,
      allocations: {
        select: {
          invoice: {
            select: {
              studentId: true,
            },
          },
        },
      },
      receipt: {
        select: {
          receiptNo: true,
        },
      },
    },
  });

  if (
    !payment ||
    payment.method !== 'PAYSTACK' ||
    payment.allocations.length === 0 ||
    payment.allocations.some(
      (allocation) =>
        allocation.invoice.studentId !== session.student?.id
    )
  ) {
    return (
      <CallbackResult
        title="Payment not found"
        message="This payment could not be found in your account."
        status="error"
      />
    );
  }

  if (payment.status === 'SUCCESS' && payment.receipt) {
    return (
      <CallbackResult
        title="Payment successful"
        message={`Your payment has been confirmed. Receipt: ${payment.receipt.receiptNo}`}
        status="success"
      />
    );
  }

  if (payment.status === 'REJECTED') {
    return (
      <CallbackResult
        title="Payment unsuccessful"
        message="This payment was rejected. Please initiate a new payment if you still have an outstanding balance."
        status="error"
      />
    );
  }

  let result: CallbackResultData;

  try {
    const verified = await verifyTransaction(reference);

    if (
      verified.reference !== reference ||
      verified.status !== 'success'
    ) {
      result = {
        title: 'Payment awaiting confirmation',
        message:
          'Paystack has not confirmed this transaction as successful yet. Please check your payment history shortly.',
        status: 'pending',
      };
    } else {
      const outcome = await settlePaystackPayment({
        reference,
        verifiedAmountKobo: verified.amount,
        verifiedCurrency: verified.currency,
      });

      result = {
        title: 'Payment successful',
        message: `Your payment has been confirmed. Receipt: ${outcome.receiptNo}`,
        status: 'success',
      };
    }
  } catch (error) {
    if (error instanceof SettlementError) {
      console.error('[PAYMENT_SETTLEMENT_ERROR]', {
        reference,
        code: error.code,
      });

      result = {
        title: 'Payment confirmation pending',
        message:
          'We received your return from Paystack, but could not complete payment confirmation. Please check your payment history or contact the accountant.',
        status: 'pending',
      };
    } else {
      console.error('[PAYMENT_CALLBACK_ERROR]', error);

      result = {
        title: 'Unable to confirm payment',
        message:
          'We could not verify this transaction right now. Please check your payment history shortly. Do not make another payment until you confirm the status of this one.',
        status: 'pending',
      };
    }
  }

  return <CallbackResult {...result} />;
}

function CallbackResult({
  title,
  message,
  status,
}: CallbackResultData) {
  const styles: Record<CallbackStatus, string> = {
    success: 'text-emerald-700 bg-emerald-50',
    pending: 'text-amber-700 bg-amber-50',
    error: 'text-red-700 bg-red-50',
  };

  return (
    <main className="mx-auto flex min-h-[70vh] max-w-xl items-center justify-center px-4">
      <section className="w-full rounded-xl border bg-white p-8 text-center shadow-sm">
        <div
          className={`mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full text-2xl font-bold ${styles[status]}`}
        >
          {status === 'success'
            ? '✓'
            : status === 'pending'
              ? '…'
              : '!'}
        </div>

        <h1 className="text-2xl font-semibold">{title}</h1>

        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          {message}
        </p>

        <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
          <Link
            href="/student"
            className="rounded-md bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground"
          >
            Dashboard
          </Link>

          <Link
            href="/student/receipts"
            className="rounded-md border px-5 py-2.5 text-sm font-medium"
          >
            View receipts
          </Link>
        </div>
      </section>
    </main>
  );
}

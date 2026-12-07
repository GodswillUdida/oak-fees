import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { prisma } from '@/lib/prisma';
import {
  verifyWebhookSignature,
  verifyTransaction,
  type PaystackWebhookEvent,
} from '@/lib/paystack';
import { settlePaystackPayment, SettlementError } from '@/lib/settlement';

/**
 * Paystack Webhook Receiver (`POST /api/webhooks/paystack`)
 *
 * Configure this exact URL in your Paystack Dashboard -> Settings -> API Keys & Webhooks.
 */
export async function POST(request: Request): Promise<NextResponse> {
  // 1. Read raw body bytes BEFORE JSON parsing for exact HMAC-SHA512 verification
  const rawBody = await request.text();
  const signature = request.headers.get('x-paystack-signature');

  if (!verifyWebhookSignature(rawBody, signature)) {
    console.warn('[PAYSTACK_WEBHOOK_INVALID_SIGNATURE]');
    return NextResponse.json({ error: 'Invalid webhook signature' }, { status: 401 });
  }

  let event: PaystackWebhookEvent;
  try {
    event = JSON.parse(rawBody) as PaystackWebhookEvent;
  } catch {
    return NextResponse.json({ error: 'Malformed JSON payload' }, { status: 400 });
  }

  const reference = event?.data?.reference?.trim();
  if (!reference) {
    return NextResponse.json({ received: true, ignored: 'Missing reference' }, { status: 200 });
  }

  // 2. Handle failed charges cleanly (only if still PENDING)
  if (event.event === 'charge.failed') {
    await prisma.payment.updateMany({
      where: {
        reference,
        method: 'PAYSTACK',
        status: 'PENDING',
      },
      data: {
        status: 'REJECTED',
        rejectReason: event.data.gateway_response || 'Paystack charge failed',
      },
    });

    return NextResponse.json({ received: true, status: 'marked_rejected' }, { status: 200 });
  }

  // 3. Ignore non-settlement events (return 200 so Paystack doesn't retry)
  if (event.event !== 'charge.success') {
    return NextResponse.json(
      { received: true, ignoredEvent: event.event },
      { status: 200 }
    );
  }

  try {
    // 4. Defense-in-depth: Re-verify directly with Paystack's Verify API
    //    before crediting any student invoice
    const verifiedTx = await verifyTransaction(reference);

    if (verifiedTx.status !== 'success') {
      console.warn('[PAYSTACK_WEBHOOK_UNCONFIRMED_STATUS]', {
        reference,
        status: verifiedTx.status,
      });
      return NextResponse.json(
        { received: true, status: verifiedTx.status },
        { status: 200 }
      );
    }

    // 5. Atomically settle payment, update invoice status, and issue sequential receipt
    const outcome = await settlePaystackPayment({
      reference: verifiedTx.reference,
      verifiedAmountKobo: verifiedTx.amount,
      verifiedCurrency: verifiedTx.currency,
    });

    // 6. Revalidate student & accountant views
    revalidatePath('/student');
    revalidatePath('/student/receipts');
    revalidatePath('/accountant');
    revalidatePath('/admin');

    return NextResponse.json(
      {
        received: true,
        outcome: outcome.status,
        receiptNo: outcome.receiptNo,
      },
      { status: 200 }
    );
  } catch (error) {
    // Non-retryable business/integrity errors -> log alert and return 200 so Paystack stops retrying
    if (error instanceof SettlementError) {
      console.error('[PAYSTACK_WEBHOOK_SETTLEMENT_ERROR]', {
        code: error.code,
        message: error.message,
        reference,
      });
      return NextResponse.json(
        { received: true, error: error.code },
        { status: 200 }
      );
    }

    // Transient database or network errors -> return 500 so Paystack retries with exponential backoff
    console.error('[PAYSTACK_WEBHOOK_TRANSIENT_ERROR]', { reference, error });
    return NextResponse.json(
      { error: 'Temporary processing failure' },
      { status: 500 }
    );
  }
}

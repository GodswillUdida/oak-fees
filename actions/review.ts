
'use server';

import { revalidatePath } from 'next/cache';
import { requireRole } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { createAuditLog } from '@/lib/audit';
import {
  approveTransferPayment,
  SettlementError,
} from '@/lib/settlement';

export interface ReviewActionState {
  error?: string;
  success?: string;
}

function getPaymentId(formData: FormData): string {
  return String(formData.get('paymentId') ?? '').trim();
}

function revalidatePaymentPages() {
  revalidatePath('/accountant');
  revalidatePath('/accountant/payments');
  revalidatePath('/accountant/transactions');
  revalidatePath('/admin');
  revalidatePath('/admin/audit-logs');
  revalidatePath('/student');
  revalidatePath('/student/receipts');
}

// ============================================================================
// Approve Bank Transfer
// ============================================================================

export async function approveTransferAction(
  _prevState: ReviewActionState,
  formData: FormData,
): Promise<ReviewActionState> {
  const reviewer = await requireRole(['ACCOUNTANT', 'ADMIN']);
  const paymentId = getPaymentId(formData);

  if (!paymentId) {
    return { error: 'Invalid payment selected.' };
  }

  try {
    const outcome = await approveTransferPayment({
      paymentId,
      reviewerId: reviewer.id,
    });

    revalidatePaymentPages();

    return {
      success:
        outcome.status === 'ALREADY_SETTLED'
          ? `This payment was already approved. Receipt: ${outcome.receiptNo}`
          : `Payment approved successfully. Receipt: ${outcome.receiptNo}`,
    };
  } catch (error) {
    if (error instanceof SettlementError) {
      return { error: error.message };
    }

    console.error('[TRANSFER_APPROVAL_ERROR]', error);

    return {
      error: 'Unable to approve this payment. Please try again.',
    };
  }
}

// ============================================================================
// Reject Bank Transfer
// ============================================================================

export async function rejectTransferAction(
  _prevState: ReviewActionState,
  formData: FormData,
): Promise<ReviewActionState> {
  const reviewer = await requireRole(['ACCOUNTANT', 'ADMIN']);

  const paymentId = getPaymentId(formData);
  const reason = String(formData.get('reason') ?? '').trim();

  if (!paymentId) {
    return { error: 'Invalid payment selected.' };
  }

  if (reason.length < 5) {
    return {
      error: 'Please provide a rejection reason of at least 5 characters.',
    };
  }

  if (reason.length > 500) {
    return {
      error: 'The rejection reason cannot exceed 500 characters.',
    };
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      // Lock the payment to prevent simultaneous approval/rejection.
      const rows = await tx.$queryRaw<
        Array<{ id: string; method: string; status: string }>
      >`
        SELECT "id", "method", "status"
        FROM "Payment"
        WHERE "id" = ${paymentId}
        FOR UPDATE
      `;

      const lockedPayment = rows[0];

      if (!lockedPayment) {
        return { error: 'Payment not found.' };
      }

      if (lockedPayment.method !== 'TRANSFER') {
        return {
          error: 'Only bank transfers can be rejected here.',
        };
      }

      if (lockedPayment.status !== 'PENDING') {
        return {
          error: 'This payment is no longer pending review.',
        };
      }

      const payment = await tx.payment.findUnique({
        where: { id: paymentId },
        select: {
          id: true,
          amount: true,
          reference: true,
        },
      });

      if (!payment) {
        return { error: 'Payment not found.' };
      }

      await tx.payment.update({
        where: { id: paymentId },
        data: {
          status: 'REJECTED',
          rejectReason: reason,
          reviewedById: reviewer.id,
          reviewedAt: new Date(),
        },
      });

      // Audit record is part of the same transaction.
      await createAuditLog(
        {
          action: 'PAYMENT_REJECTED',
          entityType: 'Payment',
          entityId: paymentId,
          actorId: reviewer.id,
          description: `Bank transfer rejected. Reason: ${reason}`,
          before: {
            status: 'PENDING',
          },
          after: {
            status: 'REJECTED',
            rejectReason: reason,
          },
          metadata: {
            amount: payment.amount.toString(),
            method: 'TRANSFER',
            reference: payment.reference,
          },
        },
        tx,
      );

      return { success: true };
    });

    if (result.error) {
      return { error: result.error };
    }

    revalidatePaymentPages();

    return {
      success: 'Bank transfer rejected successfully.',
    };
  } catch (error) {
    console.error('[TRANSFER_REJECTION_ERROR]', error);

    return {
      error: 'Unable to reject this payment. Please try again.',
    };
  }
}

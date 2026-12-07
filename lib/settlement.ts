
import 'server-only';

import { prisma } from '@/lib/prisma';
import { nairaToKobo } from '@/lib/paystack';
import { Prisma } from '@/generated/prisma/client';
import { createAuditLog } from '@/lib/audit';

// ============================================================================
// Types
// ============================================================================

export type InvoiceSettlementStatus = 'UNPAID' | 'PARTIAL' | 'PAID';

export type SettlementOutcome =
  | {
    status: 'SETTLED';
    paymentId: string;
    invoiceIds: string[];
    receiptNo: string;
    invoiceStatuses: Array<{
      invoiceId: string;
      status: InvoiceSettlementStatus;
    }>;
  }
  | {
    status: 'ALREADY_SETTLED';
    paymentId: string;
    invoiceIds: string[];
    receiptNo: string;
  };

export interface SettlePaystackInput {
  reference: string;
  verifiedAmountKobo: number;
  verifiedCurrency: string;
}

export interface ApproveTransferInput {
  paymentId: string;
  reviewerId: string;
}

export class SettlementError extends Error {
  public readonly code:
    | 'PAYMENT_NOT_FOUND'
    | 'INVALID_PAYMENT_METHOD'
    | 'PAYMENT_REJECTED'
    | 'PAYMENT_NOT_PENDING'
    | 'AMOUNT_MISMATCH'
    | 'CURRENCY_MISMATCH'
    | 'MISSING_ALLOCATIONS'
    | 'INVALID_ALLOCATIONS'
    | 'INVOICE_NOT_FOUND'
    | 'OVERPAYMENT';

  constructor(
    code: SettlementError['code'],
    message: string
  ) {
    super(message);
    this.name = 'SettlementError';
    this.code = code;
  }
}

// ============================================================================
// Receipt Number
// ============================================================================

function formatReceiptNumber(
  year: number,
  sequenceNumber: number
): string {
  return `OBS/${year}/${String(sequenceNumber).padStart(6, '0')}`;
}

// ============================================================================
// Idempotent Settlement Result
// ============================================================================

async function getAlreadySettledOutcome(
  tx: Prisma.TransactionClient,
  paymentId: string
): Promise<SettlementOutcome> {
  const [receipt, allocations] = await Promise.all([
    tx.receipt.findUnique({
      where: { paymentId },
      select: { receiptNo: true },
    }),
    tx.paymentAllocation.findMany({
      where: { paymentId },
      select: { invoiceId: true },
    }),
  ]);

  if (!receipt || allocations.length === 0) {
    throw new SettlementError(
      'INVALID_ALLOCATIONS',
      'The settled payment is missing its receipt or allocations.'
    );
  }

  return {
    status: 'ALREADY_SETTLED',
    paymentId,
    invoiceIds: allocations.map((item) => item.invoiceId),
    receiptNo: receipt.receiptNo,
  };
}

// ============================================================================
// Shared Settlement Engine
// ============================================================================

async function settleLockedPayment(
  tx: Prisma.TransactionClient,
  params: {
    paymentId: string;
    reviewerId?: string;
  }
): Promise<SettlementOutcome> {
  const { paymentId, reviewerId } = params;

  // The caller must lock the Payment row before calling this function.
  const payment = await tx.payment.findUnique({
    where: { id: paymentId },
    select: {
      id: true,
      amount: true,
      status: true,
      method: true,
      reference: true,
    },
  });

  if (!payment) {
    throw new SettlementError(
      'PAYMENT_NOT_FOUND',
      'Payment record not found.'
    );
  }

  if (payment.status === 'SUCCESS') {
    return getAlreadySettledOutcome(tx, paymentId);
  }

  if (payment.status === 'REJECTED') {
    throw new SettlementError(
      'PAYMENT_REJECTED',
      'This payment has already been rejected.'
    );
  }

  if (payment.status !== 'PENDING') {
    throw new SettlementError(
      'PAYMENT_NOT_PENDING',
      'Only pending payments can be settled.'
    );
  }

  // Load payment allocations and their corresponding invoices.
  const allocations = await tx.paymentAllocation.findMany({
    where: { paymentId },
    include: {
      invoice: {
        select: {
          id: true,
          studentId: true,
          session: true,
          semester: true,
          amountDue: true,
          feeItem: {
            select: {
              name: true,
              type: true,
            },
          },
        },
      },
    },
  });

  if (allocations.length === 0) {
    throw new SettlementError(
      'MISSING_ALLOCATIONS',
      'This payment has no invoice allocations.'
    );
  }

  // Validate allocation amounts.
  let allocationTotal = new Prisma.Decimal(0);

  for (const allocation of allocations) {
    if (allocation.amount.lessThanOrEqualTo(0)) {
      throw new SettlementError(
        'INVALID_ALLOCATIONS',
        'Payment allocations must have positive amounts.'
      );
    }

    allocationTotal = allocationTotal.plus(allocation.amount);
  }

  if (!allocationTotal.equals(payment.amount)) {
    throw new SettlementError(
      'AMOUNT_MISMATCH',
      'Payment amount does not match its invoice allocations.'
    );
  }

  // Ensure all invoices belong to the same student, session and semester.
  const firstInvoice = allocations[0].invoice;

  for (const allocation of allocations) {
    const invoice = allocation.invoice;

    if (
      invoice.studentId !== firstInvoice.studentId ||
      invoice.session !== firstInvoice.session ||
      invoice.semester !== firstInvoice.semester
    ) {
      throw new SettlementError(
        'INVALID_ALLOCATIONS',
        'All payment allocations must belong to the same student, academic session and semester.'
      );
    }
  }

  // Lock invoices in a consistent order.
  const invoiceIds = [
    ...new Set(allocations.map((allocation) => allocation.invoiceId)),
  ].sort();

  const lockedInvoices = await tx.$queryRaw<Array<{ id: string }>>(
    Prisma.sql`
      SELECT "id"
      FROM "Invoice"
      WHERE "id" IN (${Prisma.join(invoiceIds)})
      ORDER BY "id"
      FOR UPDATE
    `
  );

  if (lockedInvoices.length !== invoiceIds.length) {
    throw new SettlementError(
      'INVOICE_NOT_FOUND',
      'One or more allocated invoices no longer exist.'
    );
  }

  // Mark the payment successful inside this transaction.
  await tx.payment.update({
    where: { id: paymentId },
    data: {
      status: 'SUCCESS',
      ...(reviewerId
        ? {
          reviewedById: reviewerId,
          reviewedAt: new Date(),
        }
        : {}),
    },
  });

  const invoiceStatuses: Array<{
    invoiceId: string;
    status: InvoiceSettlementStatus;
  }> = [];

  // Recalculate every invoice using successful payment allocations.
  for (const invoiceId of invoiceIds) {
    const invoice = allocations.find(
      (allocation) => allocation.invoiceId === invoiceId
    )!.invoice;

    const successfulAllocations =
      await tx.paymentAllocation.aggregate({
        where: {
          invoiceId,
          payment: {
            is: {
              status: 'SUCCESS',
            },
          },
        },
        _sum: {
          amount: true,
        },
      });

    const totalPaid =
      successfulAllocations._sum.amount ??
      new Prisma.Decimal(0);

    // Final protection against overpayment.
    if (totalPaid.greaterThan(invoice.amountDue)) {
      throw new SettlementError(
        'OVERPAYMENT',
        `Settlement would exceed the amount due for invoice ${invoiceId}.`
      );
    }

    const nextStatus: InvoiceSettlementStatus =
      totalPaid.equals(invoice.amountDue)
        ? 'PAID'
        : totalPaid.greaterThan(0)
          ? 'PARTIAL'
          : 'UNPAID';

    await tx.invoice.update({
      where: { id: invoiceId },
      data: {
        amountPaid: totalPaid,
        status: nextStatus,
      },
    });

    invoiceStatuses.push({
      invoiceId,
      status: nextStatus,
    });
  }

  // Generate a unique receipt number using an atomic sequence.
  const currentYear = new Date().getFullYear();

  const sequence = await tx.receiptSequence.upsert({
    where: { year: currentYear },
    create: {
      year: currentYear,
      lastNumber: 1,
    },
    update: {
      lastNumber: {
        increment: 1,
      },
    },
    select: {
      lastNumber: true,
    },
  });

  const receiptNo = formatReceiptNumber(
    currentYear,
    sequence.lastNumber
  );

  // Exactly one receipt per successful payment.
  const receipt = await tx.receipt.create({
    data: {
      receiptNo,
      paymentId,
    },
    select: {
      receiptNo: true,
    },
  });

  const auditMetadata = {
  amount: payment.amount.toString(),
  method: payment.method,
  reference: payment.reference,
  receiptNo: receipt.receiptNo,
  studentId: firstInvoice.studentId,
  session: firstInvoice.session,
  semester: firstInvoice.semester,
  allocations: allocations.map((allocation) => ({
    invoiceId: allocation.invoiceId,
    feeName: allocation.invoice.feeItem.name,
    feeType: allocation.invoice.feeItem.type,
    amount: allocation.amount.toString(),
  })),
  invoiceStatuses,
};

// Record manual approval separately from settlement.
if (reviewerId) {
  await createAuditLog(
    {
      action: 'PAYMENT_APPROVED',
      entityType: 'Payment',
      entityId: paymentId,
      actorId: reviewerId,
      description: `Bank transfer approved. Receipt: ${receipt.receiptNo}`,
      before: {
        status: 'PENDING',
      },
      after: {
        status: 'SUCCESS',
        receiptNo: receipt.receiptNo,
      },
      metadata: auditMetadata,
    },
    tx,
  );
}

// Record successful settlement.
// Paystack settlements have no human actor.
await createAuditLog(
  {
    action: 'PAYMENT_SETTLED',
    entityType: 'Payment',
    entityId: paymentId,
    actorId: reviewerId ?? null,
    description: `Payment successfully settled. Receipt: ${receipt.receiptNo}`,
    before: {
      status: 'PENDING',
    },
    after: {
      status: 'SUCCESS',
      receiptNo: receipt.receiptNo,
    },
    metadata: auditMetadata,
  },
  tx,
);

  return {
    status: 'SETTLED',
    paymentId,
    invoiceIds,
    receiptNo: receipt.receiptNo,
    invoiceStatuses,
  };
}

// ============================================================================
// Paystack Settlement
// ============================================================================

export async function settlePaystackPayment(
  input: SettlePaystackInput
): Promise<SettlementOutcome> {
  if (input.verifiedCurrency.toUpperCase() !== 'NGN') {
    throw new SettlementError(
      'CURRENCY_MISMATCH',
      'Paystack transaction currency must be NGN.'
    );
  }

  if (
    !Number.isSafeInteger(input.verifiedAmountKobo) ||
    input.verifiedAmountKobo <= 0
  ) {
    throw new SettlementError(
      'AMOUNT_MISMATCH',
      'Invalid verified payment amount.'
    );
  }

  return prisma.$transaction(
    async (tx) => {
      // Lock payment by its unique reference.
      const lockedRows = await tx.$queryRaw<
        Array<{
          id: string;
          method: string;
          status: string;
          amount: Prisma.Decimal;
        }>
      >`
        SELECT "id", "amount", "method", "status"
        FROM "Payment"
        WHERE "reference" = ${input.reference}
        FOR UPDATE
      `;

      const payment = lockedRows[0];

      if (!payment) {
        throw new SettlementError(
          'PAYMENT_NOT_FOUND',
          'No payment record found for this reference.'
        );
      }

      if (payment.method !== 'PAYSTACK') {
        throw new SettlementError(
          'INVALID_PAYMENT_METHOD',
          'This payment was not initiated through Paystack.'
        );
      }

      if (payment.status === 'SUCCESS') {
        return getAlreadySettledOutcome(tx, payment.id);
      }

      if (payment.status === 'REJECTED') {
        throw new SettlementError(
          'PAYMENT_REJECTED',
          'This payment has already been rejected.'
        );
      }

      if (payment.status !== 'PENDING') {
        throw new SettlementError(
          'PAYMENT_NOT_PENDING',
          'This payment is not pending.'
        );
      }

      const expectedKobo = nairaToKobo(
        payment.amount.toString()
      );

      if (input.verifiedAmountKobo !== expectedKobo) {
        throw new SettlementError(
          'AMOUNT_MISMATCH',
          'The verified Paystack amount does not match the payment record.'
        );
      }

      return settleLockedPayment(tx, {
        paymentId: payment.id,
      });
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
      maxWait: 5_000,
      timeout: 15_000,
    }
  );
}

// ============================================================================
// Bank Transfer Approval
// ============================================================================

export async function approveTransferPayment(
  input: ApproveTransferInput
): Promise<SettlementOutcome> {
  return prisma.$transaction(
    async (tx) => {
      // Lock payment before checking its current status.
      const lockedRows = await tx.$queryRaw<
        Array<{
          id: string;
          method: string;
          status: string;
        }>
      >`
        SELECT "id", "method", "status"
        FROM "Payment"
        WHERE "id" = ${input.paymentId}
        FOR UPDATE
      `;

      const payment = lockedRows[0];

      if (!payment) {
        throw new SettlementError(
          'PAYMENT_NOT_FOUND',
          'Payment record not found.'
        );
      }

      if (payment.method !== 'TRANSFER') {
        throw new SettlementError(
          'INVALID_PAYMENT_METHOD',
          'This payment is not a bank transfer.'
        );
      }

      if (payment.status === 'SUCCESS') {
        return getAlreadySettledOutcome(tx, payment.id);
      }

      if (payment.status === 'REJECTED') {
        throw new SettlementError(
          'PAYMENT_REJECTED',
          'This transfer has already been rejected.'
        );
      }

      if (payment.status !== 'PENDING') {
        throw new SettlementError(
          'PAYMENT_NOT_PENDING',
          'Only pending transfers can be approved.'
        );
      }

      return settleLockedPayment(tx, {
        paymentId: payment.id,
        reviewerId: input.reviewerId,
      });
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
      maxWait: 5_000,
      timeout: 15_000,
    }
  );
}

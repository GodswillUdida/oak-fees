'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { prisma } from '@/lib/prisma';
import { requireRole } from '@/lib/auth';
import {
  initializeTransaction,
  generatePaymentReference,
  nairaToKobo,
  PaystackError,
} from '@/lib/paystack';
import { Prisma } from '@/generated/prisma/client';

// ============================================================================
// Types
// ============================================================================

export interface PaymentActionState {
  error?: string;
  success?: string;
}

interface RequestedAllocation {
  invoiceId: string;
  amount?: string;
}

interface PreparedAllocation {
  invoiceId: string;
  amount: Prisma.Decimal;
}

class PaymentValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PaymentValidationError';
  }
}

function getAppBaseUrl(): string {
  const url = process.env.NEXT_PUBLIC_APP_URL;

  if (!url) {
    throw new Error('Missing environment variable: NEXT_PUBLIC_APP_URL');
  }

  return url.replace(/\/+$/, '');
}

function parseAllocations(formData: FormData): RequestedAllocation[] {
  const raw = formData.get('allocations');

  if (typeof raw !== 'string' || !raw.trim()) {
    throw new PaymentValidationError('Please select at least one invoice.');
  }

  let parsed: unknown;

  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new PaymentValidationError('Invalid payment allocation data.');
  }

  if (!Array.isArray(parsed) || parsed.length === 0 || parsed.length > 2) {
    throw new PaymentValidationError('Select one or two valid fee invoices.');
  }

  return parsed.map((item) => {
    if (
      !item ||
      typeof item !== 'object' ||
      typeof item.invoiceId !== 'string' ||
      !item.invoiceId.trim() ||
      (item.amount !== undefined && typeof item.amount !== 'string')
    ) {
      throw new PaymentValidationError('Invalid payment allocation data.');
    }

    return {
      invoiceId: item.invoiceId.trim(),
      amount: item.amount?.trim() || undefined,
    };
  });
}

// ============================================================================
// Shared Invoice Validation and Balance Reservation
// ============================================================================

async function createReservedPayment(params: {
  studentId: string;
  allocations: RequestedAllocation[];
  method: 'PAYSTACK' | 'TRANSFER';
  minimumAmount?: number;
  proofNote?: string;
}) {
  const { studentId, allocations, method, minimumAmount, proofNote } = params;

  const invoiceIds = allocations.map((item) => item.invoiceId);

  if (new Set(invoiceIds).size !== invoiceIds.length) {
    throw new PaymentValidationError(
      'An invoice cannot appear more than once in a payment.'
    );
  }

  const reference = generatePaymentReference(
    method === 'PAYSTACK' ? 'OAK' : 'TRF'
  );

  return prisma.$transaction(
    async (tx) => {
      const sortedIds = [...invoiceIds].sort();

      const lockedInvoices = await tx.$queryRaw<Array<{ id: string }>>(
        Prisma.sql`
          SELECT "id"
          FROM "Invoice"
          WHERE "id" IN (${Prisma.join(sortedIds)})
          ORDER BY "id"
          FOR UPDATE
        `
      );

      if (lockedInvoices.length !== invoiceIds.length) {
        throw new PaymentValidationError(
          'One or more selected invoices could not be found.'
        );
      }

      const invoices = await tx.invoice.findMany({
        where: {
          id: { in: invoiceIds },
          studentId,
        },
        include: {
          feeItem: {
            select: {
              name: true,
              type: true,
              session: true,
              semester: true,
            },
          },
        },
      });

      if (invoices.length !== invoiceIds.length) {
        throw new PaymentValidationError(
          'One or more invoices were not found or do not belong to you.'
        );
      }

      const invoiceMap = new Map(invoices.map((item) => [item.id, item]));
      const selectedInvoices = invoiceIds.map((id) => invoiceMap.get(id)!);
      const firstInvoice = selectedInvoices[0];

      if (
        selectedInvoices.some(
          (invoice) =>
            invoice.session !== firstInvoice.session ||
            invoice.semester !== firstInvoice.semester
        )
      ) {
        throw new PaymentValidationError(
          'You can only pay invoices for one academic session and semester at a time.'
        );
      }

      const feeTypes = selectedInvoices.map((invoice) => {
        if (
          invoice.feeItem.session !== invoice.session ||
          invoice.feeItem.semester !== invoice.semester
        ) {
          throw new PaymentValidationError(
            'An invoice has inconsistent academic session or semester details.'
          );
        }

        return invoice.feeItem.type;
      });

      if (new Set(feeTypes).size !== feeTypes.length) {
        throw new PaymentValidationError(
          'You can only select one invoice per fee type.'
        );
      }

      const existingAllocations = await tx.paymentAllocation.groupBy({
        by: ['invoiceId'],
        where: {
          invoiceId: { in: invoiceIds },
          payment: {
            is: {
              status: {
                in: ['PENDING', 'SUCCESS'],
              },
            },
          },
        },
        _sum: { amount: true },
      });

      const reservedAmounts = new Map(
        existingAllocations.map((item) => [
          item.invoiceId,
          item._sum.amount ?? new Prisma.Decimal(0),
        ])
      );

      const preparedAllocations: PreparedAllocation[] = [];

      for (const requested of allocations) {
        const invoice = invoiceMap.get(requested.invoiceId)!;

        const reserved =
          reservedAmounts.get(invoice.id) ?? new Prisma.Decimal(0);

        const remainingBalance = invoice.amountDue.minus(reserved);

        if (remainingBalance.lessThanOrEqualTo(0)) {
          throw new PaymentValidationError(
            `No outstanding balance remains for ${invoice.feeItem.name}.`
          );
        }

        let amount: Prisma.Decimal;

        if (requested.amount) {
          try {
            nairaToKobo(requested.amount);
            amount = new Prisma.Decimal(requested.amount);
          } catch {
            throw new PaymentValidationError(
              `Enter a valid Naira amount for ${invoice.feeItem.name}.`
            );
          }

          if (
            amount.lessThanOrEqualTo(0) ||
            amount.greaterThan(remainingBalance)
          ) {
            throw new PaymentValidationError(
              `The amount for ${invoice.feeItem.name} must be greater than zero and cannot exceed its outstanding balance of ₦${remainingBalance.toFixed(2)}.`
            );
          }
        } else {
          amount = remainingBalance;
        }

        preparedAllocations.push({
          invoiceId: invoice.id,
          amount,
        });
      }

      const totalAmount = preparedAllocations.reduce(
        (total, item) => total.plus(item.amount),
        new Prisma.Decimal(0)
      );

      if (minimumAmount && totalAmount.lessThan(minimumAmount)) {
        throw new PaymentValidationError(
          `The minimum payment amount is ₦${minimumAmount.toFixed(2)}.`
        );
      }

      if (totalAmount.lessThanOrEqualTo(0)) {
        throw new PaymentValidationError(
          'Payment amount must be greater than zero.'
        );
      }

      try {
        nairaToKobo(totalAmount.toFixed(2));
      } catch {
        throw new PaymentValidationError('The payment amount is invalid.');
      }

      const payment = await tx.payment.create({
        data: {
          amount: totalAmount,
          method,
          status: 'PENDING',
          reference,
          proofNote,
          allocations: {
            create: preparedAllocations.map((item) => ({
              invoiceId: item.invoiceId,
              amount: item.amount,
            })),
          },
        },
        select: {
          id: true,
          reference: true,
          amount: true,
        },
      });

      return {
        payment,
        session: firstInvoice.session,
        semester: firstInvoice.semester,
        feeNames: selectedInvoices.map((item) => item.feeItem.name),
      };
    },
    {
      maxWait: 10_000,
      timeout: 15_000,
    }
  );
}

// ============================================================================
// Paystack Payment
// ============================================================================

export async function initiatePaystackPaymentAction(
  _prevState: PaymentActionState,
  formData: FormData
): Promise<PaymentActionState> {
  const session = await requireRole(['STUDENT']);

  if (!session.student) {
    return { error: 'Student profile not found for this account.' };
  }

  let authorizationUrl = '';
  let paymentId = '';

  try {
    const allocations = parseAllocations(formData);

    const result = await createReservedPayment({
      studentId: session.student.id,
      allocations,
      method: 'PAYSTACK',
      minimumAmount: 100,
    });

    paymentId = result.payment.id;

    const paystackData = await initializeTransaction({
      email: session.email,
      amountNaira: result.payment.amount.toFixed(2),
      reference: result.payment.reference,
      callbackUrl: `${getAppBaseUrl()}/student/pay/callback`,
      metadata: {
        paymentId: result.payment.id,
        studentId: session.student.id,
        matricNo: session.student.matricNo,
        session: result.session,
        semester: result.semester,
        feeNames: result.feeNames,
      },
    });

    authorizationUrl = paystackData.authorization_url;

    if (!authorizationUrl) {
      throw new Error('Paystack did not return an authorization URL.');
    }
  } catch (error) {
    if (paymentId) {
      await prisma.payment.updateMany({
        where: { id: paymentId, status: 'PENDING' },
        data: { status: 'REJECTED' },
      }).catch((updateError) => {
        console.error('[PAYMENT_RELEASE_ERROR]', updateError);
      });
    }

    if (error instanceof PaymentValidationError) {
      return { error: error.message };
    }

    if (error instanceof PaystackError) {
      console.error('[PAYSTACK_INIT_ERROR]', {
        message: error.message,
        statusCode: error.statusCode,
      });

      return {
        error: 'Unable to connect to Paystack right now. Please try again.',
      };
    }

    console.error('[PAYMENT_INIT_ERROR]', error);

    return {
      error: 'An unexpected error occurred while preparing your payment.',
    };
  }

  redirect(authorizationUrl);
}

// ============================================================================
// Bank Transfer Submission
// ============================================================================

export async function submitBankTransferAction(
  _prevState: PaymentActionState,
  formData: FormData
): Promise<PaymentActionState> {
  const session = await requireRole(['STUDENT']);

  if (!session.student) {
    return { error: 'Student profile not found for this account.' };
  }

  try {
    const bankReference = String(
      formData.get('bankReference') ?? ''
    ).trim();

    const transferNote = String(
      formData.get('transferNote') ?? ''
    ).trim();

    if (bankReference.length < 4 || bankReference.length > 100) {
      throw new PaymentValidationError(
        'Enter a valid bank transfer reference (4–100 characters).'
      );
    }

    if (transferNote.length < 5 || transferNote.length > 500) {
      throw new PaymentValidationError(
        'The payment note must be between 5 and 500 characters.'
      );
    }

    const allocations = parseAllocations(formData);

    const proofNote =
      `Bank transfer reference: ${bankReference}\n\n` +
      `Student note: ${transferNote}`;

    await createReservedPayment({
      studentId: session.student.id,
      allocations,
      method: 'TRANSFER',
      proofNote,
    });

    // Invalidate the staff-facing views so a newly submitted transfer appears
    // immediately in both dashboards and the accountant review queue.
    revalidatePath('/admin');
    revalidatePath('/accountant');
    revalidatePath('/accountant/payments');
    revalidatePath('/accountant/transactions');

    return {
      success:
        'Your bank transfer has been submitted successfully. It is awaiting accountant verification.',
    };
  } catch (error) {
    if (error instanceof PaymentValidationError) {
      return { error: error.message };
    }

    console.error('[BANK_TRANSFER_SUBMISSION_ERROR]', error);

    return {
      error: 'Unable to submit your bank transfer. Please try again.',
    };
  }
}

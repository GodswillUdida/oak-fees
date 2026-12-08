
import 'server-only';

import { Prisma } from '@/generated/prisma/client';
import { prisma } from '@/lib/prisma';

const ZERO = new Prisma.Decimal(0);

function sumAmounts(amounts: Prisma.Decimal[]) {
  return amounts.reduce(
    (total, amount) => total.add(amount),
    ZERO,
  );
}

export async function getPaymentReconciliation() {
  // Run independent database queries concurrently.
  const [successfulPayments, allocationGroups] = await Promise.all([
    prisma.payment.findMany({
      where: { status: 'SUCCESS' },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        reference: true,
        amount: true,
        method: true,
        createdAt: true,
        receipt: {
          select: { id: true },
        },
        allocations: {
          select: {
            id: true,
            invoiceId: true,
            amount: true,
            invoice: {
              select: {
                studentId: true,
                session: true,
                semester: true,
              },
            },
          },
        },
      },
    }),

    prisma.paymentAllocation.groupBy({
      by: ['invoiceId'],
      where: {
        payment: {
          is: { status: 'SUCCESS' },
        },
      },
      _sum: {
        amount: true,
      },
    }),
  ]);

  // --------------------------------------------------
  // Successful payments without receipts
  // --------------------------------------------------

  const paymentsWithoutReceipts = successfulPayments
    .filter((payment) => !payment.receipt)
    .map((payment) => ({
      id: payment.id,
      reference: payment.reference,
      amount: payment.amount.toString(),
      method: payment.method,
      createdAt: payment.createdAt,
    }));

  // --------------------------------------------------
  // Successful payments without allocations
  // --------------------------------------------------

  const paymentsWithoutAllocations = successfulPayments
    .filter((payment) => payment.allocations.length === 0)
    .map((payment) => ({
      id: payment.id,
      reference: payment.reference,
      amount: payment.amount.toString(),
      method: payment.method,
      createdAt: payment.createdAt,
    }));

  // --------------------------------------------------
  // Payment allocation mismatches
  // --------------------------------------------------

  const allocationMismatches = successfulPayments
    .map((payment) => {
      const allocated = sumAmounts(
        payment.allocations.map((allocation) => allocation.amount),
      );

      return {
        id: payment.id,
        reference: payment.reference,
        paymentAmount: payment.amount,
        allocatedAmount: allocated,
        difference: payment.amount.sub(allocated),
        createdAt: payment.createdAt,
      };
    })
    .filter(
      (payment) =>
        !payment.paymentAmount.equals(payment.allocatedAmount),
    )
    .map((payment) => ({
      id: payment.id,
      reference: payment.reference,
      paymentAmount: payment.paymentAmount.toString(),
      allocatedAmount: payment.allocatedAmount.toString(),
      difference: payment.difference.toString(),
      createdAt: payment.createdAt,
    }));

  // --------------------------------------------------
  // Invalid allocations
  // --------------------------------------------------

  const invalidAllocations = successfulPayments.flatMap((payment) => {
    const allocations = payment.allocations;

    if (allocations.length === 0) return [];

    const first = allocations[0].invoice;

    return allocations.flatMap((allocation) => {
      const invoice = allocation.invoice;
      const reasons: string[] = [];

      if (allocation.amount.lte(0)) {
        reasons.push('Allocation amount is zero or negative');
      }

      if (invoice.studentId !== first.studentId) {
        reasons.push('Allocation belongs to a different student');
      }

      if (invoice.session !== first.session) {
        reasons.push('Allocation belongs to a different academic session');
      }

      if (invoice.semester !== first.semester) {
        reasons.push('Allocation belongs to a different semester');
      }

      if (reasons.length === 0) return [];

      return [{
        id: allocation.id,
        paymentReference: payment.reference,
        invoiceId: allocation.invoiceId,
        amount: allocation.amount.toString(),
        reason: reasons.join('; '),
      }];
    });
  });

  // --------------------------------------------------
  // Successful allocation totals per invoice
  // --------------------------------------------------

  const allocatedByInvoice = new Map(
    allocationGroups.map((group) => [
      group.invoiceId,
      group._sum.amount ?? ZERO,
    ]),
  );

  const relevantInvoiceIds = allocationGroups.map(
    (group) => group.invoiceId,
  );

  // --------------------------------------------------
  // Retrieve invoices requiring reconciliation
  // --------------------------------------------------

  const invoices = await prisma.invoice.findMany({
    where: {
      OR: [
        ...(relevantInvoiceIds.length > 0
          ? [{ id: { in: relevantInvoiceIds } }]
          : []),
        { amountPaid: { gt: 0 } },
        { status: { in: ['PARTIAL', 'PAID'] } },
      ],
    },
    include: {
      student: {
        select: {
          matricNo: true,
          department: true,
          level: true,
          user: {
            select: {
              fullName: true,
            },
          },
        },
      },
      feeItem: {
        select: {
          name: true,
          type: true,
        },
      },
    },
    orderBy: {
      updatedAt: 'desc',
    },
  });

  // --------------------------------------------------
  // Invoice balance mismatches
  // --------------------------------------------------

  const invoiceBalanceMismatches = invoices
    .map((invoice) => {
      const successfulAllocations =
        allocatedByInvoice.get(invoice.id) ?? ZERO;

      return {
        id: invoice.id,
        studentName: invoice.student.user.fullName,
        matricNo: invoice.student.matricNo,
        feeName: invoice.feeItem.name,
        session: invoice.session,
        semester: invoice.semester,
        amountDue: invoice.amountDue,
        recordedAmountPaid: invoice.amountPaid,
        successfulAllocations,
        difference: invoice.amountPaid.sub(successfulAllocations),
        status: invoice.status,
      };
    })
    .filter(
      (invoice) =>
        !invoice.recordedAmountPaid.equals(invoice.successfulAllocations),
    )
    .map((invoice) => ({
      ...invoice,
      amountDue: invoice.amountDue.toString(),
      recordedAmountPaid: invoice.recordedAmountPaid.toString(),
      successfulAllocations: invoice.successfulAllocations.toString(),
      difference: invoice.difference.toString(),
    }));

  // --------------------------------------------------
  // Fully covered invoices not marked as paid
  // --------------------------------------------------

  const fullyCoveredInvoices = invoices
    .filter((invoice) => {
      const allocated = allocatedByInvoice.get(invoice.id) ?? ZERO;

      // Exact coverage only. Overpayments belong in their own section.
      return (
        allocated.equals(invoice.amountDue) &&
        invoice.status !== 'PAID'
      );
    })
    .map((invoice) => ({
      id: invoice.id,
      studentName: invoice.student.user.fullName,
      matricNo: invoice.student.matricNo,
      feeName: invoice.feeItem.name,
      amountDue: invoice.amountDue.toString(),
      successfulAllocations: (
        allocatedByInvoice.get(invoice.id) ?? ZERO
      ).toString(),
      status: invoice.status,
    }));

  // --------------------------------------------------
  // Overpaid invoices
  // --------------------------------------------------

  const overpaidInvoices = invoices
    .filter((invoice) => {
      const allocated = allocatedByInvoice.get(invoice.id) ?? ZERO;

      return allocated.gt(invoice.amountDue);
    })
    .map((invoice) => {
      const allocated =
        allocatedByInvoice.get(invoice.id) ?? ZERO;

      return {
        id: invoice.id,
        studentName: invoice.student.user.fullName,
        matricNo: invoice.student.matricNo,
        feeName: invoice.feeItem.name,
        amountDue: invoice.amountDue.toString(),
        successfulAllocations: allocated.toString(),
        excess: allocated.sub(invoice.amountDue).toString(),
      };
    });

  // --------------------------------------------------
  // Overall reconciliation summary
  // --------------------------------------------------

  const issueCount =
    paymentsWithoutReceipts.length +
    paymentsWithoutAllocations.length +
    allocationMismatches.length +
    invalidAllocations.length +
    invoiceBalanceMismatches.length +
    fullyCoveredInvoices.length +
    overpaidInvoices.length;

  return {
    checkedAt: new Date(),

    summary: {
      successfulPaymentsChecked: successfulPayments.length,
      invoicesChecked: invoices.length,
      issueCount,

      paymentsWithoutReceipts: paymentsWithoutReceipts.length,
      paymentsWithoutAllocations: paymentsWithoutAllocations.length,
      allocationMismatches: allocationMismatches.length,
      invalidAllocations: invalidAllocations.length,
      invoiceBalanceMismatches: invoiceBalanceMismatches.length,
      fullyCoveredInvoices: fullyCoveredInvoices.length,
      overpaidInvoices: overpaidInvoices.length,
    },

    paymentsWithoutReceipts,
    paymentsWithoutAllocations,
    allocationMismatches,
    invalidAllocations,
    invoiceBalanceMismatches,
    fullyCoveredInvoices,
    overpaidInvoices,
  };
}

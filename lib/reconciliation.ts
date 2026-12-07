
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
  const successfulPayments = await prisma.payment.findMany({
    where: { status: 'SUCCESS' },
    orderBy: { createdAt: 'desc' },
    include: {
      receipt: {
        select: {
          id: true,
          receiptNo: true,
          issuedAt: true,
        },
      },
      allocations: {
        include: {
          invoice: {
            select: {
              id: true,
              studentId: true,
              session: true,
              semester: true,
            },
          },
        },
      },
    },
  });

  const paymentsWithoutReceipts = successfulPayments
    .filter((payment) => !payment.receipt)
    .map((payment) => ({
      id: payment.id,
      reference: payment.reference,
      amount: payment.amount.toString(),
      method: payment.method,
      createdAt: payment.createdAt,
    }));

  const paymentsWithoutAllocations = successfulPayments
    .filter((payment) => payment.allocations.length === 0)
    .map((payment) => ({
      id: payment.id,
      reference: payment.reference,
      amount: payment.amount.toString(),
      method: payment.method,
      createdAt: payment.createdAt,
    }));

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
    .filter((payment) => !payment.paymentAmount.equals(payment.allocatedAmount))
    .map((payment) => ({
      id: payment.id,
      reference: payment.reference,
      paymentAmount: payment.paymentAmount.toString(),
      allocatedAmount: payment.allocatedAmount.toString(),
      difference: payment.difference.toString(),
      createdAt: payment.createdAt,
    }));

  const invalidAllocations = successfulPayments.flatMap((payment) => {
    const allocations = payment.allocations;

    if (allocations.length === 0) return [];

    const first = allocations[0].invoice;

    const invalid = allocations.filter((allocation) => {
      const invoice = allocation.invoice;

      return (
        allocation.amount.lte(0) ||
        invoice.studentId !== first.studentId ||
        invoice.session !== first.session ||
        invoice.semester !== first.semester
      );
    });

    return invalid.map((allocation) => ({
      id: allocation.id,
      paymentReference: payment.reference,
      invoiceId: allocation.invoiceId,
      amount: allocation.amount.toString(),
      reason: allocation.amount.lte(0)
        ? 'Allocation amount is zero or negative'
        : 'Payment allocations span different students, sessions, or semesters',
    }));
  });

  const allocationGroups = await prisma.paymentAllocation.groupBy({
    by: ['invoiceId'],
    where: {
      payment: {
        is: { status: 'SUCCESS' },
      },
    },
    _sum: {
      amount: true,
    },
  });

  const allocatedByInvoice = new Map(
    allocationGroups.map((group) => [
      group.invoiceId,
      group._sum.amount ?? ZERO,
    ]),
  );

  const relevantInvoiceIds = allocationGroups.map(
    (group) => group.invoiceId,
  );

  const invoices = await prisma.invoice.findMany({
    where: {
      OR: [
        ...(relevantInvoiceIds.length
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
            select: { fullName: true },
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
    orderBy: { updatedAt: 'desc' },
  });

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

  const fullyCoveredInvoices = invoices
    .filter((invoice) => {
      const allocated = allocatedByInvoice.get(invoice.id) ?? ZERO;

      return (
        allocated.gte(invoice.amountDue) &&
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

  const overpaidInvoices = invoices
    .filter((invoice) => {
      const allocated = allocatedByInvoice.get(invoice.id) ?? ZERO;
      return allocated.gt(invoice.amountDue);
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
      excess: (
        (allocatedByInvoice.get(invoice.id) ?? ZERO).sub(invoice.amountDue)
      ).toString(),
    }));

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

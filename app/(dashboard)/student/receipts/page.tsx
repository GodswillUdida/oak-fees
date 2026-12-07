
import { requireRole } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { PaymentMethod } from '@/generated/prisma/client';
import Link from 'next/link';

export const instant = false;

function formatNaira(amount: number) {
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    maximumFractionDigits: 2,
  }).format(amount);
}

function formatDate(date: Date) {
  return new Intl.DateTimeFormat('en-NG', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export default async function StudentReceiptsPage() {
  const session = await requireRole(['STUDENT']);

  if (!session.student) {
    throw new Error('Student profile not found.');
  }

  const receipts = await prisma.receipt.findMany({
    where: {
      payment: {
        status: 'SUCCESS',
        allocations: {
          some: {
            invoice: {
              studentId: session.student.id,
            },
          },
        },
      },
    },
    include: {
      payment: {
        include: {
          allocations: {
            include: {
              invoice: {
                include: {
                  feeItem: true,
                },
              },
            },
          },
        },
      },
    },
    orderBy: {
      issuedAt: 'desc',
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          My Receipts
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          View your payment receipts and transaction history.
        </p>
      </div>

      <div className="rounded-xl border bg-card">
        {receipts.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <h2 className="font-medium">No receipts yet</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Receipts will appear here after your payments are confirmed.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b bg-muted/40 text-left">
                <tr>
                  <th className="px-5 py-3 font-medium">Receipt No.</th>
                  <th className="px-5 py-3 font-medium">Date</th>
                  <th className="px-5 py-3 font-medium">Description</th>
                  <th className="px-5 py-3 font-medium">Method</th>
                  <th className="px-5 py-3 text-right font-medium">Amount</th>
                  <th className="px-5 py-3 text-right font-medium">Action</th>
                </tr>
              </thead>

              <tbody className="divide-y">
                {receipts.map((receipt) => {
                  const payment = receipt.payment;
                  const feeNames = [
                    ...new Set(
                      payment.allocations.map(
                        (allocation) => allocation.invoice.feeItem.name,
                      ),
                    ),
                  ];

                  const methods: Record<PaymentMethod, string> = {
                    PAYSTACK: 'Paystack',
                    TRANSFER: 'Bank Transfer',
                  };

                  return (
                    <tr key={receipt.id}>
                      <td className="whitespace-nowrap px-5 py-4 font-medium">
                        {receipt.receiptNo}
                      </td>

                      <td className="whitespace-nowrap px-5 py-4 text-muted-foreground">
                        {formatDate(receipt.issuedAt)}
                      </td>

                      <td className="px-5 py-4">
                        <div>{feeNames.join(', ')}</div>
                        <div className="mt-1 text-xs text-muted-foreground">
                          {payment.allocations[0]?.invoice.session} ·{' '}
                          {payment.allocations[0]?.invoice.semester === 'FIRST'
                            ? 'First Semester'
                            : 'Second Semester'}
                        </div>
                      </td>

                      <td className="whitespace-nowrap px-5 py-4">
                        {methods[payment.method]}
                      </td>

                      <td className="whitespace-nowrap px-5 py-4 text-right font-medium">
                        {formatNaira(Number(payment.amount))}
                      </td>

                      <td className="whitespace-nowrap px-5 py-4 text-right">
                        <Link
                          href={`/student/receipts/${receipt.id}`}
                          className="font-medium text-primary hover:underline"
                        >
                          View receipt
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <p className="text-xs text-muted-foreground">
        Only successfully confirmed payments appear in your receipt history.
      </p>
    </div>
  );
}

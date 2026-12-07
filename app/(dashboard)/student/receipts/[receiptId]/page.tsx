import { notFound } from "next/navigation";
import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PrintReceiptButton } from "@/components/student/print-receipt-button";

export const instant = false;

interface ReceiptPageProps {
  params: Promise<{
    receiptId: string;
  }>;
}

function formatNaira(amount: number) {
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    minimumFractionDigits: 2,
  }).format(amount);
}

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("en-NG", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export default async function IndividualReceiptPage({
  params,
}: ReceiptPageProps) {
  const session = await requireRole(["STUDENT"]);
  const { receiptId } = await params;

  if (!session.student) {
    notFound();
  }

  const receipt = await prisma.receipt.findFirst({
    where: {
      id: receiptId,
      payment: {
        status: "SUCCESS",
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
            where: {
              invoice: {
                studentId: session.student.id,
              },
            },
            include: {
              invoice: {
                include: {
                  feeItem: true,
                  student: {
                    include: {
                      user: true,
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  });

  if (!receipt || receipt.payment.allocations.length === 0) {
    notFound();
  }

  const payment = receipt.payment;
  const allocations = payment.allocations;
  const student = allocations[0].invoice.student;
  const semester = allocations[0].invoice.semester;
  const academicSession = allocations[0].invoice.session;

  const bankReference =
    payment.method === "TRANSFER"
      ? payment.proofNote
          ?.match(/Bank transfer reference:\s*([^\r\n]+)/)?.[1]
          ?.trim()
      : null;

  const totalPaid = allocations.reduce(
    (total, allocation) => total + Number(allocation.amount),
    0,
  );

  const paymentMethod =
    payment.method === "PAYSTACK" ? "Paystack Online Payment" : "Bank Transfer";

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <style>{`
        @page {
          size: A4;
          margin: 15mm;
        }

        @media print {
          body * {
            visibility: hidden !important;
          }

          .receipt-print-area,
          .receipt-print-area * {
            visibility: visible !important;
          }

          .receipt-print-area {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            max-width: none;
            border: none !important;
            box-shadow: none !important;
          }
        }
      `}</style>

      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div>
          <Link
            href="/student/receipts"
            className="text-sm text-muted-foreground hover:text-foreground"
          >
            ← Back to receipts
          </Link>

          <h1 className="mt-2 text-2xl font-semibold tracking-tight">
            Payment Receipt
          </h1>
        </div>

        <PrintReceiptButton />
      </div>

      <div className="receipt-print-area overflow-hidden rounded-xl border bg-white text-slate-900 shadow-sm">
        {/* Receipt header */}
        <div className="border-b-4 border-slate-900 px-6 py-8 text-center sm:px-10">
          <h2 className="text-2xl font-bold uppercase tracking-wide">
            Oak Business School
          </h2>

          <p className="mt-2 text-sm text-slate-600">
            Official School Fee Payment Receipt
          </p>

          <div className="mx-auto mt-5 h-px max-w-xs bg-slate-300" />

          <p className="mt-5 text-xs font-semibold uppercase tracking-[0.2em] text-emerald-700">
            Payment Confirmed
          </p>
        </div>

        <div className="space-y-8 px-6 py-8 sm:px-10">
          {/* Receipt metadata */}
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <p className="text-xs uppercase tracking-wide text-slate-500">
                Receipt Number
              </p>
              <p className="mt-1 font-semibold">{receipt.receiptNo}</p>
            </div>

            <div>
              <p className="text-xs uppercase tracking-wide text-slate-500">
                Date Issued
              </p>
              <p className="mt-1 font-semibold">
                {formatDate(receipt.issuedAt)}
              </p>
            </div>

            <div>
              <p className="text-xs uppercase tracking-wide text-slate-500">
                Payment Reference
              </p>
              <p className="mt-1 break-all font-mono text-sm font-medium">
                {payment.reference}
              </p>
            </div>

            <div>
              <p className="text-xs uppercase tracking-wide text-slate-500">
                Payment Method
              </p>
              <p className="mt-1 font-semibold">{paymentMethod}</p>
            </div>

            {bankReference && (
              <div className="sm:col-span-2">
                <p className="text-xs uppercase tracking-wide text-slate-500">
                  Bank Transaction Reference
                </p>
                <p className="mt-1 break-all font-medium">{bankReference}</p>
              </div>
            )}
          </div>

          {/* Student information */}
          <section>
            <h3 className="border-b border-slate-200 pb-2 text-sm font-bold uppercase tracking-wide">
              Student Information
            </h3>

            <div className="mt-4 grid gap-5 sm:grid-cols-2">
              <div>
                <p className="text-xs text-slate-500">Full Name</p>
                <p className="mt-1 font-semibold">{student.user.fullName}</p>
              </div>

              <div>
                <p className="text-xs text-slate-500">Matriculation Number</p>
                <p className="mt-1 font-semibold">{student.matricNo}</p>
              </div>

              <div>
                <p className="text-xs text-slate-500">Department</p>
                <p className="mt-1 font-semibold">{student.department}</p>
              </div>

              <div>
                <p className="text-xs text-slate-500">Academic Level</p>
                <p className="mt-1 font-semibold">{student.level}</p>
              </div>

              <div>
                <p className="text-xs text-slate-500">Academic Session</p>
                <p className="mt-1 font-semibold">{academicSession}</p>
              </div>

              <div>
                <p className="text-xs text-slate-500">Semester</p>
                <p className="mt-1 font-semibold">
                  {semester === "FIRST" ? "First Semester" : "Second Semester"}
                </p>
              </div>
            </div>
          </section>

          {/* Payment breakdown */}
          <section>
            <h3 className="border-b border-slate-200 pb-2 text-sm font-bold uppercase tracking-wide">
              Payment Breakdown
            </h3>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-300 text-left">
                    <th className="py-3 pr-3 font-semibold">Description</th>
                    <th className="py-3 text-right font-semibold">
                      Amount Paid
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {allocations.map((allocation) => (
                    <tr
                      key={allocation.id}
                      className="border-b border-slate-100"
                    >
                      <td className="py-4 pr-3">
                        {allocation.invoice.feeItem.name}
                      </td>

                      <td className="whitespace-nowrap py-4 text-right font-medium">
                        {formatNaira(Number(allocation.amount))}
                      </td>
                    </tr>
                  ))}
                </tbody>

                <tfoot>
                  <tr>
                    <td className="py-5 font-bold">Total Amount Paid</td>
                    <td className="whitespace-nowrap py-5 text-right text-lg font-bold">
                      {formatNaira(totalPaid)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </section>

          {/* Confirmation */}
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-5 text-center">
            <p className="font-bold text-emerald-800">
              Payment Successfully Confirmed
            </p>

            <p className="mt-1 text-sm text-emerald-700">
              This receipt confirms that the payment shown above was
              successfully received and recorded by Oak Business School.
            </p>
          </div>

          <div className="border-t border-slate-200 pt-5 text-center">
            <p className="text-xs text-slate-500">
              This is a computer-generated receipt. No physical signature is
              required.
            </p>

            <p className="mt-2 text-xs font-medium text-slate-600">
              Receipt No: {receipt.receiptNo}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

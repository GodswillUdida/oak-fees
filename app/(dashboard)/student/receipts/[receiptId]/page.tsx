import { notFound } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  CheckCircle2,
  GraduationCap,
  ReceiptText,
  ShieldCheck,
} from 'lucide-react';

import { requireRole } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { Prisma } from '@/generated/prisma/client';
import { PrintReceiptButton } from '@/components/student/print-receipt-button';

export const instant = false;

interface ReceiptPageProps {
  params: Promise<{
    receiptId: string;
  }>;
}

const nairaFormatter = new Intl.NumberFormat('en-NG', {
  style: 'currency',
  currency: 'NGN',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function formatNaira(amount: Prisma.Decimal | number | string) {
  return nairaFormatter.format(Number(amount));
}

function formatDate(date: Date) {
  return new Intl.DateTimeFormat('en-NG', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

function getSemesterLabel(semester: string) {
  return semester === 'FIRST' ? 'First Semester' : 'Second Semester';
}

export default async function IndividualReceiptPage({
  params,
}: ReceiptPageProps) {
  const session = await requireRole(['STUDENT']);
  const { receiptId } = await params;

  if (!session.student) {
    notFound();
  }

  const studentId = session.student.id;

  const receipt = await prisma.receipt.findFirst({
    where: {
      id: receiptId,
      payment: {
        status: 'SUCCESS',
        allocations: {
          some: {
            invoice: {
              studentId,
            },
          },
        },
      },
    },
    select: {
      id: true,
      receiptNo: true,
      issuedAt: true,
      payment: {
        select: {
          amount: true,
          reference: true,
          method: true,
          proofNote: true,
          allocations: {
            where: {
              invoice: {
                studentId,
              },
            },
            select: {
              id: true,
              amount: true,
              invoice: {
                select: {
                  session: true,
                  semester: true,
                  feeItem: {
                    select: {
                      name: true,
                    },
                  },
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
  const firstAllocation = allocations[0];

  if (!firstAllocation) {
    notFound();
  }

  const student = firstAllocation.invoice.student;
  const academicSession = firstAllocation.invoice.session;
  const semester = firstAllocation.invoice.semester;

  const bankReference =
    payment.method === 'TRANSFER'
      ? payment.proofNote
          ?.match(/Bank transfer reference:\s*([^\r\n]+)/)?.[1]
          ?.trim() ?? null
      : null;

  const totalPaid = allocations.reduce(
    (total, allocation) => total.plus(allocation.amount),
    new Prisma.Decimal(0),
  );

  const paymentMethod =
    payment.method === 'PAYSTACK'
      ? 'Paystack Online Payment'
      : 'Bank Transfer';

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Print styles */}
      <style>{`
        @page {
          size: A4;
          margin: 14mm;
        }

        @media print {
          html,
          body {
            background: white !important;
            print-color-adjust: exact;
            -webkit-print-color-adjust: exact;
          }

          body * {
            visibility: hidden !important;
          }

          .receipt-print-area,
          .receipt-print-area * {
            visibility: visible !important;
          }

          .receipt-print-area {
            position: absolute !important;
            top: 0 !important;
            left: 0 !important;
            width: 100% !important;
            max-width: none !important;
            margin: 0 !important;
            border: none !important;
            border-radius: 0 !important;
            box-shadow: none !important;
          }

          .receipt-print-area section,
          .receipt-print-area table,
          .receipt-print-area .receipt-summary {
            break-inside: avoid;
          }

          .receipt-no-print {
            display: none !important;
          }
        }
      `}</style>

      {/* Page actions */}
      <div className="receipt-no-print flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            href="/student/receipts"
            className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground transition hover:text-slate-900"
          >
            <ArrowLeft className="size-4" />
            Back to receipts
          </Link>

          <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900">
            Payment receipt
          </h1>

          <p className="mt-1 text-sm text-muted-foreground">
            Official record of your confirmed school fee payment.
          </p>
        </div>

        <PrintReceiptButton />
      </div>

      {/* Printable receipt */}
      <article className="receipt-print-area overflow-hidden rounded-xl border border-slate-200 bg-white text-slate-900 shadow-sm">
        {/* School heading */}
        <header className="border-b-4 border-slate-900 px-6 py-8 text-center sm:px-10">
          <div className="mx-auto flex size-12 items-center justify-center rounded-xl bg-slate-900 text-white">
            <GraduationCap className="size-7" />
          </div>

          <h2 className="mt-4 text-2xl font-extrabold uppercase tracking-wide">
            Oak Business School
          </h2>

          <p className="mt-2 text-sm text-slate-600">
            Official School Fee Payment Receipt
          </p>

          <div className="mx-auto mt-5 h-px max-w-xs bg-slate-300" />

          <div className="mt-5 inline-flex items-center gap-2 rounded-full bg-emerald-50 px-4 py-2 text-xs font-bold uppercase tracking-wider text-emerald-800">
            <CheckCircle2 className="size-4" />
            Payment confirmed
          </div>
        </header>

        <div className="space-y-8 px-6 py-8 sm:px-10">
          {/* Receipt identity */}
          <section className="grid gap-5 rounded-xl border border-slate-200 bg-slate-50 p-5 sm:grid-cols-2">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Receipt number
              </p>
              <p className="mt-1 break-all text-lg font-bold text-slate-900">
                {receipt.receiptNo}
              </p>
            </div>

            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Date issued
              </p>
              <p className="mt-1 font-semibold text-slate-900">
                {formatDate(receipt.issuedAt)}
              </p>
            </div>

            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Payment reference
              </p>
              <p className="mt-1 break-all font-mono text-sm font-medium text-slate-800">
                {payment.reference}
              </p>
            </div>

            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Payment method
              </p>
              <p className="mt-1 font-semibold text-slate-900">
                {paymentMethod}
              </p>
            </div>

            {bankReference && (
              <div className="sm:col-span-2">
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Bank transaction reference
                </p>
                <p className="mt-1 break-all font-medium text-slate-800">
                  {bankReference}
                </p>
              </div>
            )}
          </section>

          {/* Student details */}
          <section>
            <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
              <GraduationCap className="size-4 text-slate-500" />
              <h3 className="text-sm font-bold uppercase tracking-wide text-slate-800">
                Student information
              </h3>
            </div>

            <div className="mt-4 grid gap-x-8 gap-y-5 sm:grid-cols-2">
              <div>
                <p className="text-xs text-slate-500">Full name</p>
                <p className="mt-1 font-semibold">{student.user.fullName}</p>
              </div>

              <div>
                <p className="text-xs text-slate-500">
                  Matriculation number
                </p>
                <p className="mt-1 font-semibold">{student.matricNo}</p>
              </div>

              <div>
                <p className="text-xs text-slate-500">Department</p>
                <p className="mt-1 font-semibold">{student.department}</p>
              </div>

              <div>
                <p className="text-xs text-slate-500">Academic level</p>
                <p className="mt-1 font-semibold">{student.level}</p>
              </div>

              <div>
                <p className="text-xs text-slate-500">Academic session</p>
                <p className="mt-1 font-semibold">{academicSession}</p>
              </div>

              <div>
                <p className="text-xs text-slate-500">Semester</p>
                <p className="mt-1 font-semibold">
                  {getSemesterLabel(semester)}
                </p>
              </div>
            </div>
          </section>

          {/* Payment breakdown */}
          <section>
            <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
              <ReceiptText className="size-4 text-slate-500" />
              <h3 className="text-sm font-bold uppercase tracking-wide text-slate-800">
                Payment breakdown
              </h3>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-300 text-left">
                    <th className="py-3 pr-4 font-semibold text-slate-700">
                      Description
                    </th>
                    <th className="whitespace-nowrap py-3 text-right font-semibold text-slate-700">
                      Amount paid
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {allocations.map((allocation) => (
                    <tr
                      key={allocation.id}
                      className="border-b border-slate-100"
                    >
                      <td className="py-4 pr-4 text-slate-700">
                        {allocation.invoice.feeItem.name}
                      </td>

                      <td className="whitespace-nowrap py-4 text-right font-medium tabular-nums text-slate-900">
                        {formatNaira(allocation.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>

                <tfoot>
                  <tr>
                    <td className="py-5 font-bold text-slate-900">
                      Total amount paid
                    </td>
                    <td className="whitespace-nowrap py-5 text-right text-lg font-extrabold tabular-nums text-slate-900">
                      {formatNaira(totalPaid)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </section>

          {/* Confirmation */}
          <section className="receipt-summary rounded-xl border border-emerald-200 bg-emerald-50 p-5">
            <div className="flex items-start gap-3">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-emerald-100">
                <ShieldCheck className="size-5 text-emerald-700" />
              </div>

              <div>
                <h3 className="font-bold text-emerald-900">
                  Payment successfully confirmed
                </h3>

                <p className="mt-1 text-sm leading-relaxed text-emerald-800">
                  This receipt confirms that the payment recorded above was
                  successfully received and settled by Oak Business School.
                </p>
              </div>
            </div>
          </section>

          {/* Footer */}
          <footer className="border-t border-slate-200 pt-5 text-center">
            <p className="text-xs leading-relaxed text-slate-500">
              This is a computer-generated receipt. No physical signature is
              required.
            </p>

            <p className="mt-2 text-xs font-semibold text-slate-700">
              Receipt No: {receipt.receiptNo}
            </p>

            <p className="mt-2 text-[11px] text-slate-400">
              Oak Business School · Official Payment Record
            </p>
          </footer>
        </div>
      </article>
    </div>
  );
}
import Link from 'next/link';
import { requireRole } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { PaymentMethod, Prisma } from '@/generated/prisma/client';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  FileText,
  ReceiptText,
  Wallet,
} from 'lucide-react';

export const instant = false;

const PAGE_SIZE = 10;

interface StudentReceiptsPageProps {
  searchParams: Promise<{
    page?: string;
    method?: string;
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
    month: 'short',
    year: 'numeric',
  }).format(date);
}

const paymentMethods: Record<PaymentMethod, string> = {
  PAYSTACK: 'Paystack',
  TRANSFER: 'Bank Transfer',
};

function getMethodLabel(method: PaymentMethod) {
  return paymentMethods[method];
}

function getPageUrl(page: number, method: string) {
  const params = new URLSearchParams();

  if (page > 1) params.set('page', String(page));
  if (method !== 'ALL') params.set('method', method);

  const query = params.toString();
  return query ? `/student/receipts?${query}` : '/student/receipts';
}

export default async function StudentReceiptsPage({
  searchParams,
}: StudentReceiptsPageProps) {
  const session = await requireRole(['STUDENT']);

  if (!session.student) {
    throw new Error('Student profile not found.');
  }

  const studentId = session.student.id;
  const params = await searchParams;

  const requestedPage = Number.parseInt(params.page ?? '1', 10);
  const currentPage =
    Number.isSafeInteger(requestedPage) && requestedPage > 0
      ? requestedPage
      : 1;

  const selectedMethod =
    params.method === 'PAYSTACK' || params.method === 'TRANSFER'
      ? params.method
      : 'ALL';

  const paymentWhere: Prisma.PaymentWhereInput = {
    status: 'SUCCESS',
    ...(selectedMethod !== 'ALL'
      ? { method: selectedMethod as PaymentMethod }
      : {}),
    allocations: {
      some: {
        invoice: {
          studentId,
        },
      },
    },
  };

  const receiptWhere: Prisma.ReceiptWhereInput = {
    payment: paymentWhere,
  };

  const [receiptCount, paymentSummary] = await Promise.all([
    prisma.receipt.count({
      where: receiptWhere,
    }),

    prisma.payment.aggregate({
      where: {
        ...paymentWhere,
        receipt: {
          isNot: null,
        },
      },
      _sum: {
        amount: true,
      },
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(receiptCount / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);

  const receipts = await prisma.receipt.findMany({
    where: receiptWhere,
    select: {
      id: true,
      receiptNo: true,
      issuedAt: true,
      payment: {
        select: {
          amount: true,
          method: true,
          reference: true,
          allocations: {
            where: {
              invoice: {
                studentId,
              },
            },
            select: {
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
    skip: (safePage - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
  });

  const totalReceipted = paymentSummary._sum.amount ?? new Prisma.Decimal(0);

  return (
    <div className="space-y-7">
      {/* Page heading */}
      <section className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <ReceiptText className="size-4" />
            Student portal
          </div>

          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
            My receipts
          </h1>

          <p className="mt-1 text-sm text-muted-foreground">
            View and print receipts for your successfully confirmed payments.
          </p>
        </div>

        <Link
          href="/student"
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 transition hover:text-slate-950"
        >
          <ArrowLeft className="size-4" />
          Back to dashboard
        </Link>
      </section>

      {/* Summary */}
      <section className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border bg-white p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">Total receipts</p>
            <FileText className="size-5 text-slate-400" />
          </div>
          <p className="mt-3 text-2xl font-bold tabular-nums text-slate-900">
            {receiptCount.toLocaleString('en-NG')}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Successfully issued receipts
          </p>
        </div>

        <div className="rounded-xl border bg-white p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              Total receipted amount
            </p>
            <Wallet className="size-5 text-emerald-600" />
          </div>
          <p className="mt-3 text-2xl font-bold tabular-nums text-emerald-700">
            {formatNaira(totalReceipted)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Confirmed payments with issued receipts
          </p>
        </div>
      </section>

      {/* Filters and receipt list */}
      <section className="overflow-hidden rounded-xl border bg-white">
        <div className="flex flex-col gap-4 border-b px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-semibold text-slate-900">
              Payment history
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              {receiptCount.toLocaleString('en-NG')} receipt
              {receiptCount === 1 ? '' : 's'} found
            </p>
          </div>

          <form
            action="/student/receipts"
            method="GET"
            className="flex flex-wrap items-center gap-2"
          >
            <label htmlFor="method" className="text-sm text-muted-foreground">
              Payment method
            </label>

            <select
              id="method"
              name="method"
              defaultValue={selectedMethod}
              className="h-10 rounded-lg border bg-white px-3 text-sm text-slate-700 outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-200"
            >
              <option value="ALL">All methods</option>
              <option value="PAYSTACK">Paystack</option>
              <option value="TRANSFER">Bank transfer</option>
            </select>

            <button
              type="submit"
              className="h-10 rounded-lg bg-slate-900 px-4 text-sm font-medium text-white transition hover:bg-slate-700"
            >
              Apply
            </button>
          </form>
        </div>

        {receipts.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-slate-100">
              <ReceiptText className="size-6 text-slate-500" />
            </div>

            <h3 className="mt-4 font-semibold text-slate-900">
              {receiptCount === 0 && selectedMethod !== 'ALL'
                ? 'No receipts for this payment method'
                : 'No receipts yet'}
            </h3>

            <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">
              {selectedMethod !== 'ALL'
                ? 'Try selecting another payment method to view your receipts.'
                : 'Receipts will appear here after your payments have been successfully confirmed.'}
            </p>

            {selectedMethod !== 'ALL' && (
              <Link
                href="/student/receipts"
                className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-slate-900 hover:underline"
              >
                Clear filter
                <ArrowUpRight className="size-4" />
              </Link>
            )}
          </div>
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-sm">
                <thead className="border-b bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Receipt</th>
                    <th className="px-5 py-3 font-semibold">Date issued</th>
                    <th className="px-5 py-3 font-semibold">Description</th>
                    <th className="px-5 py-3 font-semibold">Method</th>
                    <th className="px-5 py-3 text-right font-semibold">
                      Amount
                    </th>
                    <th className="px-5 py-3 text-right font-semibold">
                      Action
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {receipts.map((receipt) => {
                    const feeNames = [
                      ...new Set(
                        receipt.payment.allocations.map(
                          (allocation) => allocation.invoice.feeItem.name,
                        ),
                      ),
                    ];

                    const firstAllocation = receipt.payment.allocations[0];
                    const academicDetails = firstAllocation
                      ? `${firstAllocation.invoice.session} · ${
                          firstAllocation.invoice.semester === 'FIRST'
                            ? 'First Semester'
                            : 'Second Semester'
                        }`
                      : 'Academic details unavailable';

                    return (
                      <tr
                        key={receipt.id}
                        className="transition hover:bg-slate-50/70"
                      >
                        <td className="whitespace-nowrap px-5 py-4">
                          <span className="font-semibold text-slate-900">
                            {receipt.receiptNo}
                          </span>
                        </td>

                        <td className="whitespace-nowrap px-5 py-4 text-slate-600">
                          {formatDate(receipt.issuedAt)}
                        </td>

                        <td className="max-w-xs px-5 py-4">
                          <p className="truncate font-medium text-slate-800">
                            {feeNames.join(', ') || 'School fee payment'}
                          </p>
                          <p className="mt-1 text-xs text-muted-foreground">
                            {academicDetails}
                          </p>
                        </td>

                        <td className="whitespace-nowrap px-5 py-4 text-slate-600">
                          {getMethodLabel(receipt.payment.method)}
                        </td>

                        <td className="whitespace-nowrap px-5 py-4 text-right font-semibold tabular-nums text-slate-900">
                          {formatNaira(receipt.payment.amount)}
                        </td>

                        <td className="whitespace-nowrap px-5 py-4 text-right">
                          <Link
                            href={`/student/receipts/${receipt.id}`}
                            className="inline-flex items-center gap-1.5 font-medium text-slate-800 hover:text-emerald-700"
                          >
                            View receipt
                            <ArrowUpRight className="size-4" />
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile cards */}
            <div className="divide-y divide-slate-100 md:hidden">
              {receipts.map((receipt) => {
                const feeNames = [
                  ...new Set(
                    receipt.payment.allocations.map(
                      (allocation) => allocation.invoice.feeItem.name,
                    ),
                  ),
                ];

                const firstAllocation = receipt.payment.allocations[0];

                return (
                  <article key={receipt.id} className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="break-all text-sm font-semibold text-slate-900">
                          {receipt.receiptNo}
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {formatDate(receipt.issuedAt)}
                        </p>
                      </div>

                      <span className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">
                        Confirmed
                      </span>
                    </div>

                    <div>
                      <p className="text-sm font-medium text-slate-800">
                        {feeNames.join(', ') || 'School fee payment'}
                      </p>
                      {firstAllocation && (
                        <p className="mt-1 text-xs text-muted-foreground">
                          {firstAllocation.invoice.session} ·{' '}
                          {firstAllocation.invoice.semester === 'FIRST'
                            ? 'First Semester'
                            : 'Second Semester'}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-3">
                      <div>
                        <p className="text-xs text-muted-foreground">
                          {getMethodLabel(receipt.payment.method)}
                        </p>
                        <p className="mt-1 font-semibold tabular-nums text-slate-900">
                          {formatNaira(receipt.payment.amount)}
                        </p>
                      </div>

                      <Link
                        href={`/student/receipts/${receipt.id}`}
                        className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-3 py-2 text-xs font-medium text-white transition hover:bg-slate-700"
                      >
                        View receipt
                        <ArrowUpRight className="size-3.5" />
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          </>
        )}

        {/* Pagination */}
        {receiptCount > 0 && (
          <div className="flex flex-col gap-3 border-t bg-slate-50/70 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-muted-foreground">
              Showing{' '}
              <span className="font-medium text-slate-700">
                {(safePage - 1) * PAGE_SIZE + 1}
              </span>
              {'–'}
              <span className="font-medium text-slate-700">
                {Math.min(safePage * PAGE_SIZE, receiptCount)}
              </span>{' '}
              of{' '}
              <span className="font-medium text-slate-700">
                {receiptCount}
              </span>
            </p>

            <div className="flex items-center gap-2">
              <Link
                href={getPageUrl(Math.max(1, safePage - 1), selectedMethod)}
                aria-disabled={safePage <= 1}
                className={`inline-flex h-9 items-center gap-2 rounded-lg border px-3 text-sm font-medium transition ${
                  safePage <= 1
                    ? 'pointer-events-none border-slate-200 text-slate-300'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                }`}
              >
                <ArrowLeft className="size-4" />
                Previous
              </Link>

              <span className="px-2 text-xs tabular-nums text-muted-foreground">
                Page {safePage} of {totalPages}
              </span>

              <Link
                href={getPageUrl(
                  Math.min(totalPages, safePage + 1),
                  selectedMethod,
                )}
                aria-disabled={safePage >= totalPages}
                className={`inline-flex h-9 items-center gap-2 rounded-lg border px-3 text-sm font-medium transition ${
                  safePage >= totalPages
                    ? 'pointer-events-none border-slate-200 text-slate-300'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                }`}
              >
                Next
                <ArrowRight className="size-4" />
              </Link>
            </div>
          </div>
        )}
      </section>

      <p className="text-xs leading-relaxed text-muted-foreground">
        Only successfully confirmed payments with issued receipts appear in
        this history. Contact the bursary department if you believe a confirmed
        payment is missing.
      </p>
    </div>
  );
}
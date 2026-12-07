import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, AlertCircle, CreditCard } from "lucide-react";
import { Prisma } from "@/generated/prisma/client";

import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  PaymentForm,
  type PayableInvoice,
} from "@/components/student/payment-form";

export const instant = false;

interface StudentPayInvoicePageProps {
  params: Promise<{
    invoiceId: string;
  }>;
}

export default async function StudentPayInvoicePage({
  params,
}: StudentPayInvoicePageProps) {
  const user = await requireRole(["STUDENT"]);

  if (!user.student) {
    notFound();
  }

  const { invoiceId } = await params;

  // First establish that this invoice belongs to the authenticated student.
  const requestedInvoice = await prisma.invoice.findFirst({
    where: {
      id: invoiceId,
      studentId: user.student.id,
    },
    select: {
      id: true,
      session: true,
      semester: true,
      feeItem: {
        select: {
          name: true,
        },
      },
    },
  });

  if (!requestedInvoice) {
    notFound();
  }

  // Load only invoices in the same session and semester.
  const invoices = await prisma.invoice.findMany({
    where: {
      studentId: user.student.id,
      session: requestedInvoice.session,
      semester: requestedInvoice.semester,
    },
    include: {
      feeItem: {
        select: {
          name: true,
          type: true,
        },
      },
    },
    orderBy: {
      feeItem: {
        type: "asc",
      },
    },
  });

  const invoiceIds = invoices.map((invoice) => invoice.id);

  // Only pending allocations are subtracted here.
  // Successful payments are already reflected in Invoice.amountPaid.
  const pendingAllocations = await prisma.paymentAllocation.groupBy({
    by: ["invoiceId"],
    where: {
      invoiceId: {
        in: invoiceIds,
      },
      payment: {
        is: {
          status: "PENDING",
        },
      },
    },
    _sum: {
      amount: true,
    },
  });

  const pendingByInvoice = new Map(
    pendingAllocations.map((allocation) => [
      allocation.invoiceId,
      allocation._sum.amount ?? new Prisma.Decimal(0),
    ]),
  );

  const payableInvoices: PayableInvoice[] = invoices
    .map((invoice) => {
      const pendingAmount =
        pendingByInvoice.get(invoice.id) ?? new Prisma.Decimal(0);

      const balance = invoice.amountDue
        .minus(invoice.amountPaid)
        .minus(pendingAmount);

      return {
        id: invoice.id,
        name: invoice.feeItem.name,
        type: invoice.feeItem.type,
        amountDue: invoice.amountDue.toFixed(2),
        amountPaid: invoice.amountPaid.toFixed(2),
        pendingAmount: pendingAmount.toFixed(2),
        balance: balance.greaterThan(0) ? balance.toFixed(2) : "0.00",
      };
    })
    .filter((invoice) => Number(invoice.balance) > 0);

  const requestedInvoiceIsPayable = payableInvoices.some(
    (invoice) => invoice.id === requestedInvoice.id,
  );

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link
          href="/student"
          className="inline-flex items-center gap-2 text-sm text-muted-foreground transition hover:text-slate-900"
        >
          <ArrowLeft className="size-4" />
          Back to dashboard
        </Link>

        <div className="mt-5 flex items-start gap-3">
          <div className="rounded-xl bg-slate-100 p-3">
            <CreditCard className="size-6 text-slate-700" />
          </div>

          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Make a payment
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {requestedInvoice.session} ·{" "}
              {requestedInvoice.semester === "FIRST"
                ? "First Semester"
                : "Second Semester"}
            </p>
          </div>
        </div>
      </div>

      {!requestedInvoiceIsPayable ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-5">
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 size-5 shrink-0 text-amber-700" />

            <div>
              <h2 className="font-semibold text-amber-900">
                No payment balance available
              </h2>
              <p className="mt-1 text-sm text-amber-800">
                {requestedInvoice.feeItem.name} has no currently available
                balance. It may already be paid or reserved by a pending
                payment.
              </p>
              <Link
                href="/student"
                className="mt-3 inline-flex text-sm font-semibold text-amber-900 underline underline-offset-4"
              >
                Return to dashboard
              </Link>
            </div>
          </div>
        </div>
      ) : (
        <>
          <div className="rounded-xl border bg-white p-5">
            <h2 className="font-semibold text-slate-900">
              Payment information
            </h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <p className="text-xs text-muted-foreground">
                  Academic session
                </p>
                <p className="mt-1 font-medium text-slate-900">
                  {requestedInvoice.session}
                </p>
              </div>

              <div>
                <p className="text-xs text-muted-foreground">Semester</p>
                <p className="mt-1 font-medium text-slate-900">
                  {requestedInvoice.semester === "FIRST"
                    ? "First Semester"
                    : "Second Semester"}
                </p>
              </div>

              <div className="sm:col-span-2">
                <p className="text-xs text-muted-foreground">
                  Starting invoice
                </p>
                <p className="mt-1 font-medium text-slate-900">
                  {requestedInvoice.feeItem.name}
                </p>
              </div>
            </div>
          </div>

          <PaymentForm
            invoices={payableInvoices}
            initialInvoiceId={requestedInvoice.id}
            session={requestedInvoice.session}
            semester={requestedInvoice.semester}
          />
        </>
      )}
    </div>
  );
}

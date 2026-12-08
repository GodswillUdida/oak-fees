import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PaymentReviewCard } from "@/components/accountant/payment-review-card";
import { Prisma } from "@/generated/prisma/client";

export const instant = false;

const nairaFormatter = new Intl.NumberFormat("en-NG", {
  style: "currency",
  currency: "NGN",
  maximumFractionDigits: 2,
});

export default async function AccountantPaymentsPage() {
  await requireRole(["ACCOUNTANT", "ADMIN"]);

  const payments = await prisma.payment.findMany({
    where: {
      method: "TRANSFER",
      status: "PENDING",
    },
    orderBy: {
      createdAt: "asc",
    },
    include: {
      allocations: {
        include: {
          invoice: {
            include: {
              student: {
                include: {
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
          },
        },
      },
    },
  });

  // const reviewPayments = payments.map((payment) => {
  //   const firstInvoice = payment.allocations[0]?.invoice;

  //   const bankReference =
  //     payment.proofNote
  //       ?.match(/Bank transfer reference:\s*([^\r\n]+)/)?.[1]
  //       ?.trim() ?? null;

  //   return {
  //     id: payment.id,
  //     amount: payment.amount.toString(),
  //     reference: payment.reference,
  //     bankReference,
  //     createdAt: payment.createdAt.toISOString(),
  //     proofNote: payment.proofNote,
  //     proofImageUrl: payment.proofImageUrl,

  //     student: {
  //       fullName: firstInvoice?.student.user.fullName ?? "Unknown student",
  //       matricNo: firstInvoice?.student.matricNo ?? "Unknown",
  //       department: firstInvoice?.student.department ?? "Unknown",
  //       level: firstInvoice?.student.level ?? "Unknown",
  //     },

  //     allocations: payment.allocations.map((allocation) => ({
  //       id: allocation.id,
  //       amount: allocation.amount.toString(),
  //       feeName: allocation.invoice.feeItem.name,
  //       feeType: allocation.invoice.feeItem.type,
  //       session: allocation.invoice.session,
  //       semester: allocation.invoice.semester,
  //     })),
  //   };
  // });

  // const totalPending = payments.reduce(
  //   (total, payment) => total.add(payment.amount),
  //   new (payments[0]?.amount.constructor ?? Object)(),
  // );

  // Calculate using Prisma Decimal to avoid floating-point errors.
  // const pendingAmount = payments.reduce(
  //   (total, payment) => total + Number(payment.amount.toString()),
  //   0,
  // );
 
 
const reviewPayments = payments.map((payment) => {
  const bankReference =
    payment.proofNote
      ?.match(/Bank transfer reference:\s*([^\r\n]+)/)?.[1]
      ?.trim() ?? null;

  const students = [
    ...new Map(
      payment.allocations.map((allocation) => {
        const student = allocation.invoice.student;

        return [
          student.id,
          {
            id: student.id,
            fullName: student.user.fullName,
            matricNo: student.matricNo,
            department: student.department,
            level: student.level,
          },
        ];
      }),
    ).values(),
  ];

  return {
    id: payment.id,
    amount: payment.amount.toString(),
    reference: payment.reference,
    bankReference,
    createdAt: payment.createdAt.toISOString(),
    proofNote: payment.proofNote,
    proofImageUrl: payment.proofImageUrl,
    students,
    allocations: payment.allocations.map((allocation) => ({
      id: allocation.id,
      amount: allocation.amount.toString(),
      feeName: allocation.invoice.feeItem.name,
      feeType: allocation.invoice.feeItem.type,
      session: allocation.invoice.session,
      semester: allocation.invoice.semester,
    })),
  };
});

 
 
  const pendingAmount = payments.reduce(
    (total, payment) => total.plus(payment.amount),
    new Prisma.Decimal(0),
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          Payment Management
        </h1>

        <p className="mt-1 text-sm text-muted-foreground">
          Review student bank transfers and verify submitted payment evidence.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border bg-card p-5">
          <p className="text-sm text-muted-foreground">Pending transfers</p>

          <p className="mt-2 text-3xl font-bold tabular-nums">
            {payments.length.toLocaleString("en-NG")}
          </p>
        </div>

        <div className="rounded-xl border bg-card p-5">
          <p className="text-sm text-muted-foreground">Total awaiting review</p>

          <p className="mt-2 text-2xl font-bold tabular-nums">
            {nairaFormatter.format(pendingAmount.toNumber())}
          </p>
        </div>
      </div>

      <div>
        <h2 className="text-lg font-semibold">Pending bank transfers</h2>

        <p className="text-sm text-muted-foreground">
          Oldest submissions appear first.
        </p>
      </div>

      {reviewPayments.length === 0 ? (
        <div className="rounded-xl border border-dashed p-10 text-center">
          <h3 className="font-semibold">No pending transfers</h3>

          <p className="mt-1 text-sm text-muted-foreground">
            All submitted bank transfers have been reviewed.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {reviewPayments.map((payment) => (
            <PaymentReviewCard key={payment.id} payment={payment} />
          ))}
        </div>
      )}
    </div>
  );
}

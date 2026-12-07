
import "dotenv/config";
import bcrypt from "bcryptjs";
import { prisma } from "../lib/prisma";

const SESSION = "2026/2027";
const RECEIPT_YEAR = 2026;

const SEMESTERS = ["FIRST", "SECOND"] as const;

type DemoSemester = (typeof SEMESTERS)[number];
type DemoStatus = "PAID" | "PARTIAL" | "UNPAID";
type DemoFeeType = "SCHOOL_FEES" | "STUDY_MATERIAL";
type DemoPaymentStatus = "SUCCESS" | "PENDING" | "REJECTED";
type AcademicLevel = "ND1" | "ND2" | "HND1" | "HND2";

const demoStudents = [
  { matricNo: "OBS/ND/26/COM/001", name: "Adebayo Daniel", department: "COM", level: "ND1" },
  { matricNo: "OBS/ND/26/COM/002", name: "Okafor Chiamaka", department: "COM", level: "ND2" },
  { matricNo: "OBS/ND/26/BUS/001", name: "Ibrahim Musa", department: "BUS", level: "ND1" },
  { matricNo: "OBS/ND/26/BUS/002", name: "Adeola Esther", department: "BUS", level: "ND2" },
  { matricNo: "OBS/ND/26/ACC/001", name: "Emeka David", department: "ACC", level: "ND1" },
  { matricNo: "OBS/ND/26/ACC/002", name: "Yusuf Fatima", department: "ACC", level: "ND2" },
  { matricNo: "OBS/ND/26/MKT/001", name: "Balogun Samuel", department: "MKT", level: "ND1" },
  { matricNo: "OBS/ND/26/MKT/002", name: "Okoro Grace", department: "MKT", level: "ND2" },

    // HND1 students
  { matricNo: "OBS/HND/26/COM/001", name: "Akinwale Peter", department: "COM", level: "HND1" },
  { matricNo: "OBS/HND/26/BUS/001", name: "Oluwaseun Mercy", department: "BUS", level: "HND1" },
  { matricNo: "OBS/HND/26/ACC/001", name: "Chukwu Michael", department: "ACC", level: "HND1" },
  { matricNo: "OBS/HND/26/MKT/001", name: "Abubakar Zainab", department: "MKT", level: "HND1" },

  // HND2 students
  { matricNo: "OBS/HND/26/COM/002", name: "Eze Emmanuel", department: "COM", level: "HND2" },
  { matricNo: "OBS/HND/26/BUS/002", name: "Ojo Deborah", department: "BUS", level: "HND2" },
  { matricNo: "OBS/HND/26/ACC/002", name: "Ibrahim Samuel", department: "ACC", level: "HND2" },
  { matricNo: "OBS/HND/26/MKT/002", name: "Okafor Blessing", department: "MKT", level: "HND2" },

] as const;

const semesterStatuses: Record<
  DemoSemester,
  Record<DemoFeeType, DemoStatus[]>
> = {
  FIRST: {
    SCHOOL_FEES: [
      "PAID", "PARTIAL", "UNPAID", "PAID",
      "PARTIAL", "UNPAID", "PAID", "UNPAID",
    ],
    STUDY_MATERIAL: [
      "PARTIAL", "PAID", "UNPAID", "PARTIAL",
      "UNPAID", "PAID", "UNPAID", "PAID",
    ],
  },
  SECOND: {
    SCHOOL_FEES: [
      "PARTIAL", "UNPAID", "PAID", "PARTIAL",
      "UNPAID", "PAID", "PARTIAL", "UNPAID",
    ],
    STUDY_MATERIAL: [
      "PAID", "PARTIAL", "UNPAID", "PAID",
      "PARTIAL", "UNPAID", "PAID", "PARTIAL",
    ],
  },
};

interface FeeDefinition {
  type: DemoFeeType;
  name: string;
  amount: number;
}

interface AllocationInput {
  invoiceId: string;
  amount: number;
}

function getFeeDefinitions(level: AcademicLevel): FeeDefinition[] {
  const fees: Record<
    AcademicLevel,
    { schoolFees: number; studyMaterials: number }
  > = {
    ND1: {
      schoolFees: 90000,
      studyMaterials: 12500,
    },
    ND2: {
      schoolFees: 82500,
      studyMaterials: 11000,
    },
    HND1: {
      schoolFees: 110000,
      studyMaterials: 15000,
    },
    HND2: {
      schoolFees: 100000,
      studyMaterials: 14000,
    },
  };

  return [
    {
      type: "SCHOOL_FEES",
      name: "School Fees",
      amount: fees[level].schoolFees,
    },
    {
      type: "STUDY_MATERIAL",
      name: "Study Materials",
      amount: fees[level].studyMaterials,
    },
  ];
}

function getPaidAmount(
  status: DemoStatus,
  feeType: DemoFeeType,
  semester: DemoSemester,
  feeAmount: number,
): number {
  if (status === "PAID") return feeAmount;
  if (status === "UNPAID") return 0;

  if (feeType === "SCHOOL_FEES") {
    return semester === "FIRST" ? 25000 : 30000;
  }

  return semester === "FIRST" ? 5000 : 6000;
}

function getFeeKey(
  department: string,
  level: string,
  type: DemoFeeType,
  semester: DemoSemester,
) {
  return `${department}-${level}-${type}-${semester}`;
}

function getInvoiceKey(
  studentId: string,
  type: DemoFeeType,
  semester: DemoSemester,
) {
  return `${studentId}-${type}-${semester}`;
}

async function clearPreviousDemoPayments() {
  const demoPayments = await prisma.payment.findMany({
    where: {
      reference: {
        startsWith: "SEED-",
      },
    },
    select: {
      id: true,
    },
  });

  const paymentIds = demoPayments.map(({ id }) => id);

  if (paymentIds.length === 0) return;

  await prisma.$transaction(async (tx) => {
    await tx.receipt.deleteMany({
      where: { paymentId: { in: paymentIds } },
    });

    await tx.paymentAllocation.deleteMany({
      where: { paymentId: { in: paymentIds } },
    });

    await tx.payment.deleteMany({
      where: { id: { in: paymentIds } },
    });
  });

  console.log(`Removed ${paymentIds.length} previous demo payments.`);
}

async function main() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Demo seeding is disabled in production.");
  }

  const [adminPasswordHash, accountantPasswordHash, studentPasswordHash] =
    await Promise.all([
      bcrypt.hash("Admin@12345", 12),
      bcrypt.hash("Accountant@12345", 12),
      bcrypt.hash("Student@12345", 12),
    ]);

  // 1. Create staff accounts.
  const admin = await prisma.user.upsert({
    where: { email: "admin@oakfees.test" },
    update: {
      fullName: "Oak School Administrator",
      passwordHash: adminPasswordHash,
      role: "ADMIN",
    },
    create: {
      fullName: "Oak School Administrator",
      email: "admin@oakfees.test",
      passwordHash: adminPasswordHash,
      role: "ADMIN",
    },
  });

  const accountant = await prisma.user.upsert({
    where: { email: "accountant@oakfees.test" },
    update: {
      fullName: "Oak School Accountant",
      passwordHash: accountantPasswordHash,
      role: "ACCOUNTANT",
    },
    create: {
      fullName: "Oak School Accountant",
      email: "accountant@oakfees.test",
      passwordHash: accountantPasswordHash,
      role: "ACCOUNTANT",
    },
  });

  console.log("Staff accounts created.");

  // 2. Create students.
  const students = [];

  for (const student of demoStudents) {
    const email = `${student.matricNo
      .toLowerCase()
      .replaceAll("/", "-")}@student.oakfees.test`;

    const user = await prisma.user.upsert({
      where: { email },
      update: {
        fullName: student.name,
        passwordHash: studentPasswordHash,
        role: "STUDENT",
      },
      create: {
        fullName: student.name,
        email,
        passwordHash: studentPasswordHash,
        role: "STUDENT",
      },
    });

    const studentRecord = await prisma.student.upsert({
      where: { matricNo: student.matricNo },
      update: {
        department: student.department,
        level: student.level,
        userId: user.id,
      },
      create: {
        matricNo: student.matricNo,
        department: student.department,
        level: student.level,
        userId: user.id,
      },
    });

    students.push(studentRecord);
  }

  console.log("Demo students created.");

  // 3. Remove previous demo transactions.
  await clearPreviousDemoPayments();

  // 4. Create or update fee items.
  const feeItems = new Map<string, { id: string; amount: number }>();

  for (const student of demoStudents) {
    for (const semester of SEMESTERS) {
      for (const fee of getFeeDefinitions(student.level)) {
        const existing = await prisma.feeItem.findFirst({
          where: {
            name: fee.name,
            type: fee.type,
            session: SESSION,
            semester,
            level: student.level,
            department: student.department,
          },
          select: { id: true },
        });

        const feeItem = existing
          ? await prisma.feeItem.update({
              where: { id: existing.id },
              data: {
                amount: fee.amount,
                active: true,
              },
            })
          : await prisma.feeItem.create({
              data: {
                name: fee.name,
                type: fee.type,
                amount: fee.amount,
                session: SESSION,
                semester,
                level: student.level,
                department: student.department,
                active: true,
              },
            });

        feeItems.set(
          getFeeKey(student.department, student.level, fee.type, semester),
          {
            id: feeItem.id,
            amount: fee.amount,
          },
        );
      }
    }
  }

  console.log("Fee items created.");

  // 5. Create invoices with initial zero balances.
  const invoiceIds = new Map<string, string>();

  for (let index = 0; index < demoStudents.length; index++) {
    const demoStudent = demoStudents[index];
    const student = students[index];

    if (!student) {
      throw new Error(`Student record missing for ${demoStudent.matricNo}`);
    }

    for (const semester of SEMESTERS) {
      for (const fee of getFeeDefinitions(demoStudent.level)) {
        const feeItem = feeItems.get(
          getFeeKey(
            demoStudent.department,
            demoStudent.level,
            fee.type,
            semester,
          ),
        );

        if (!feeItem) {
          throw new Error(`Fee item missing for ${demoStudent.matricNo}`);
        }

        const invoice = await prisma.invoice.upsert({
          where: {
            studentId_feeItemId_session_semester: {
              studentId: student.id,
              feeItemId: feeItem.id,
              session: SESSION,
              semester,
            },
          },
          update: {
            amountDue: feeItem.amount,
            amountPaid: 0,
            status: "UNPAID",
          },
          create: {
            studentId: student.id,
            feeItemId: feeItem.id,
            session: SESSION,
            semester,
            amountDue: feeItem.amount,
            amountPaid: 0,
            status: "UNPAID",
          },
        });

        invoiceIds.set(
          getInvoiceKey(student.id, fee.type, semester),
          invoice.id,
        );
      }
    }
  }

  console.log("Invoices initialized.");

  // 6. Create demo payments and allocations.
  const receiptNumbers: string[] = [];

  async function createDemoPayment(input: {
    reference: string;
    amount: number;
    allocations: AllocationInput[];
    status: DemoPaymentStatus;
    paidAt?: Date | null;
    proofNote: string;
    reviewedById?: string | null;
    reviewedAt?: Date | null;
    rejectReason?: string | null;
  }) {
    const allocationTotal = input.allocations.reduce(
      (total, allocation) => total + allocation.amount,
      0,
    );

    if (
      input.allocations.length === 0 ||
      allocationTotal !== input.amount
    ) {
      throw new Error(
        `Invalid allocation total for payment ${input.reference}.`,
      );
    }

    const payment = await prisma.payment.create({
      data: {
        amount: input.amount,
        method: "TRANSFER",
        status: input.status,
        reference: input.reference,
        paidAt: input.paidAt ?? null,
        proofNote: input.proofNote,
        reviewedById: input.reviewedById ?? null,
        reviewedAt: input.reviewedAt ?? null,
        rejectReason: input.rejectReason ?? null,
        allocations: {
          create: input.allocations.map((allocation) => ({
            invoiceId: allocation.invoiceId,
            amount: allocation.amount,
          })),
        },
      },
    });

    return payment;
  }

  // Successful payments: one combined payment per student and semester.
  for (let index = 0; index < demoStudents.length; index++) {
    const demoStudent = demoStudents[index];
    const student = students[index];

    if (!student) continue;

    for (const semester of SEMESTERS) {
      const allocations: AllocationInput[] = [];

      for (const feeType of [
        "SCHOOL_FEES",
        "STUDY_MATERIAL",
      ] as const) {
        const status = semesterStatuses[semester][feeType][index % 8                                                                                                              ];

        const feeItem = feeItems.get(
          getFeeKey(
            demoStudent.department,
            demoStudent.level,
            feeType,
            semester,
          ),
        );

        const invoiceId = invoiceIds.get(
          getInvoiceKey(student.id, feeType, semester),
        );    

        if (!feeItem || !invoiceId) {
          throw new Error(`Missing invoice for ${demoStudent.matricNo}`);
        }

        const amount = getPaidAmount(
          status,
          feeType,
          semester,
          feeItem.amount,
        );

        if (amount > 0) {
          allocations.push({ invoiceId, amount });
        }
      }

      if (allocations.length === 0) continue;

      const totalAmount = allocations.reduce(
        (total, allocation) => total + allocation.amount,
        0,
      );

      const paidAt = new Date(
        semester === "FIRST"
          ? "2026-11-15T10:00:00.000Z"
          : "2026-12-01T10:00:00.000Z",
      );

      await createDemoPayment({
        reference: `SEED-${RECEIPT_YEAR}-${demoStudent.matricNo
          .replaceAll("/", "-")}-${semester}`,
        amount: totalAmount,
        allocations,
        status: "SUCCESS",
        paidAt,
        proofNote: `Demo ${semester.toLowerCase()} semester bank transfer`,
        reviewedById: accountant.id,
        reviewedAt: paidAt,
      });
    }
  }

  // Pending transfer example.
  const pendingStudent = students[2];

  if (!pendingStudent) {
    throw new Error("Pending demo student not found.");
  }

  const pendingInvoiceId = invoiceIds.get(
    getInvoiceKey(pendingStudent.id, "SCHOOL_FEES", "FIRST"),
  );

  if (pendingInvoiceId) {
    await createDemoPayment({
      reference: "SEED-PENDING-TRANSFER-001",
      amount: 30000,
      allocations: [{ invoiceId: pendingInvoiceId, amount: 30000 }],
      status: "PENDING",
      proofNote: "Demo transfer awaiting accountant review",
    });
  }

  // Rejected transfer example.
  const rejectedStudent = students[5];

  if (!rejectedStudent) {
    throw new Error("Rejected demo student not found.");
  }

  const rejectedInvoiceId = invoiceIds.get(
    getInvoiceKey(rejectedStudent.id, "SCHOOL_FEES", "FIRST"),
  );

  if (rejectedInvoiceId) {
    await createDemoPayment({
      reference: "SEED-REJECTED-TRANSFER-001",
      amount: 20000,
      allocations: [{ invoiceId: rejectedInvoiceId, amount: 20000 }],
      status: "REJECTED",
      proofNote: "Demo transfer with invalid evidence",
      rejectReason: "Demo: payment evidence could not be verified.",
      reviewedById: accountant.id,
      reviewedAt: new Date("2026-11-16T10:00:00.000Z"),
    });
  }

  // 7. Recalculate invoice balances from successful allocations only.
  const successfulAllocations = await prisma.paymentAllocation.groupBy({
    by: ["invoiceId"],
    where: {
      payment: {
        is: { status: "SUCCESS" },
      },
    },
    _sum: {
      amount: true,
    },
  });

  for (const invoice of await prisma.invoice.findMany({
    where: {
      id: { in: [...invoiceIds.values()] },
    },
    select: {
      id: true,
      amountDue: true,
    },
  })) {
    const allocation = successfulAllocations.find(
      (item) => item.invoiceId === invoice.id,
    );

    const amountPaid = allocation?._sum.amount ?? 0;
    const paid = Number(amountPaid);

    const status =
      paid === 0
        ? "UNPAID"
        : paid >= Number(invoice.amountDue)
          ? "PAID"
          : "PARTIAL";

    await prisma.invoice.update({
      where: { id: invoice.id },
      data: {
        amountPaid: paid,
        status,
      },
    });
  }

  console.log("Invoice balances recalculated.");

  // 8. Generate receipts for successful demo payments.
  const successfulDemoPayments = await prisma.payment.findMany({
    where: {
      reference: { startsWith: "SEED-" },
      status: "SUCCESS",
    },
    select: {
      id: true,
      paidAt: true,
      createdAt: true,
    },
    orderBy: {
      createdAt: "asc",
    },
  });

  const existingSequence = await prisma.receiptSequence.findUnique({
    where: { year: RECEIPT_YEAR },
  });

  let lastReceiptNumber = existingSequence?.lastNumber ?? 0;

  for (const payment of successfulDemoPayments) {
    const existingReceipt = await prisma.receipt.findUnique({
      where: { paymentId: payment.id },
      select: { receiptNo: true },
    });

    if (existingReceipt) {
      receiptNumbers.push(existingReceipt.receiptNo);
      continue;
    }

    lastReceiptNumber++;

    const receiptNo = `OBS/${RECEIPT_YEAR}/${String(
      lastReceiptNumber,
    ).padStart(6, "0")}`;

    await prisma.receipt.create({
      data: {
        paymentId: payment.id,
        receiptNo,
      },
    });

    receiptNumbers.push(receiptNo);
  }

  const latestReceiptNumber = Math.max(
    lastReceiptNumber,
    existingSequence?.lastNumber ?? 0,
  );

  await prisma.receiptSequence.upsert({
    where: { year: RECEIPT_YEAR },
    update: {
      lastNumber: latestReceiptNumber,
    },
    create: {
      year: RECEIPT_YEAR,
      lastNumber: latestReceiptNumber,
    },
  });

  console.log("Successful payments and receipts created.");

  // 9. Final summary.
  console.log("-----------------------------------");
  console.log("Demo seed completed successfully.");
  console.log("-----------------------------------");
  console.log("Admin:", admin.email);
  console.log("Accountant:", accountant.email);
  console.log(`Students: ${students.length}`);
  console.log(`Semesters: ${SEMESTERS.length}`);
  console.log(`Successful payments: ${successfulDemoPayments.length}`);
  console.log(`Receipts: ${receiptNumbers.length}`);
  console.log(`Receipt sequence: ${latestReceiptNumber}`);
  console.log("-----------------------------------");
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

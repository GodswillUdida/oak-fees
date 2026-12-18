import "server-only";

import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

const DEPARTMENTS = ["COM", "BUS", "ACC", "MKT"] as const;
const LEVELS = ["ND1", "ND2", "HND1", "HND2"] as const;
const SEMESTERS = ["FIRST", "SECOND"] as const;
const STATUSES = ["ALL", "PAID", "PARTIAL", "UNPAID", "NO_INVOICES"] as const;

export type CollectionFilters = {
  session?: string;
  semester?: string;
  department?: string;
  level?: string;
  status?: string;
  q?: string;
  page?: string;
};

const departmentLabels: Record<string, string> = {
  COM: "Computer Science",
  BUS: "Business Administration",
  ACC: "Accountancy",
  MKT: "Marketing",
};

const money = (value: Prisma.Decimal | number | string | null | undefined) =>
  Number(value ?? 0);

function enumValue<T extends readonly string[]>(
  value: string | undefined,
  allowed: T,
): T[number] | undefined {
  return value && allowed.includes(value) ? (value as T[number]) : undefined;
}

function safePage(value?: string) {
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : 1;
}

export async function getCollectionDashboard(filters: CollectionFilters) {
  const department = enumValue(filters.department, DEPARTMENTS);
  const level = enumValue(filters.level, LEVELS);
  const studentWhere: Prisma.StudentWhereInput = {
    ...(department ? { department } : {}),
    ...(level ? { level } : {}),
  };

  const [sessions, populationGroups] = await Promise.all([
    prisma.feeItem.findMany({
      distinct: ["session"],
      select: { session: true },
      orderBy: { session: "desc" },
    }),
    prisma.student.groupBy({
      by: ["department", "level"],
      where: studentWhere,
      _count: { _all: true },
    }),
  ]);

  const availableSessions = sessions.map((item) => item.session);
  const requestedSession = filters.session?.trim();
  const session =
    filters.session === undefined
      ? availableSessions[0] ?? undefined
      : requestedSession && requestedSession !== "ALL" && availableSessions.includes(requestedSession)
        ? requestedSession
        : undefined;
  const semester = enumValue(filters.semester, SEMESTERS);
  const status = enumValue(filters.status, STATUSES) ?? "ALL";
  const query = filters.q?.trim().slice(0, 100) ?? "";
  const pageSize = 20;
  const requestedPage = safePage(filters.page);

  const invoiceWhere: Prisma.InvoiceWhereInput = {
    ...(session ? { session } : {}),
    ...(semester ? { semester } : {}),
    ...((department || level)
      ? {
          student: {
            is: {
              ...(department ? { department } : {}),
              ...(level ? { level } : {}),
            },
          },
        }
      : {}),
  };

  const [departmentRows, levelCollectionRows, pendingTransfers, studentCount] = await Promise.all([
    prisma.$queryRaw<
      Array<{
        department: string;
        studentCount: number;
        billed: string;
        paid: string;
        invoiceCount: number;
      }>
    >(Prisma.sql`
      SELECT
        s."department"::text AS department,
        COUNT(DISTINCT s."id")::int AS "studentCount",
        COALESCE(SUM(i."amountDue"), 0)::text AS billed,
        COALESCE(SUM(i."amountPaid"), 0)::text AS paid,
        COUNT(i."id")::int AS "invoiceCount"
      FROM "Student" s
      LEFT JOIN "Invoice" i
        ON i."studentId" = s."id"
        ${session ? Prisma.sql`AND i."session" = ${session}` : Prisma.empty}
        ${semester ? Prisma.sql`AND i."semester"::text = ${semester}` : Prisma.empty}
      WHERE 1 = 1
        ${department ? Prisma.sql`AND s."department"::text = ${department}` : Prisma.empty}
        ${level ? Prisma.sql`AND s."level"::text = ${level}` : Prisma.empty}
      GROUP BY s."department"
      ORDER BY s."department"
    `),
    prisma.$queryRaw<
      Array<{
        department: string;
        level: string;
        studentCount: number;
        billed: string;
        paid: string;
        invoiceCount: number;
      }>
    >(Prisma.sql`
      SELECT
        s."department"::text AS department,
        s."level"::text AS level,
        COUNT(DISTINCT s."id")::int AS "studentCount",
        COALESCE(SUM(i."amountDue"), 0)::text AS billed,
        COALESCE(SUM(i."amountPaid"), 0)::text AS paid,
        COUNT(i."id")::int AS "invoiceCount"
      FROM "Student" s
      LEFT JOIN "Invoice" i
        ON i."studentId" = s."id"
        ${session ? Prisma.sql`AND i."session" = ${session}` : Prisma.empty}
        ${semester ? Prisma.sql`AND i."semester"::text = ${semester}` : Prisma.empty}
      WHERE 1 = 1
        ${department ? Prisma.sql`AND s."department"::text = ${department}` : Prisma.empty}
        ${level ? Prisma.sql`AND s."level"::text = ${level}` : Prisma.empty}
      GROUP BY s."department", s."level"
      ORDER BY s."department", s."level"
    `),
    prisma.payment.aggregate({
      where: {
        method: "TRANSFER",
        status: "PENDING",
        allocations: { some: { invoice: invoiceWhere } },
      },
      _sum: { amount: true },
      _count: { id: true },
    }),
    prisma.student.count({ where: studentWhere }),
  ]);

  const departments = departmentRows.map((row) => {
    const billed = money(row.billed);
    const paid = money(row.paid);
    const outstanding = Math.max(0, billed - paid);
    return {
      code: row.department,
      name: departmentLabels[row.department] ?? row.department,
      studentCount: row.studentCount,
      invoiceCount: row.invoiceCount,
      billed,
      paid,
      outstanding,
      collectionRate: billed > 0 ? Math.min(100, (paid / billed) * 100) : 0,
    };
  });

  const levelCollections = levelCollectionRows.map((row) => {
    const billed = money(row.billed);
    const paid = money(row.paid);
    return {
      department: row.department,
      departmentName: departmentLabels[row.department] ?? row.department,
      level: row.level,
      studentCount: row.studentCount,
      invoiceCount: row.invoiceCount,
      billed,
      paid,
      outstanding: Math.max(0, billed - paid),
      collectionRate: billed > 0 ? Math.min(100, (paid / billed) * 100) : 0,
    };
  });

  const totals = departments.reduce(
    (result, row) => ({
      students: result.students + row.studentCount,
      billed: result.billed + row.billed,
      paid: result.paid + row.paid,
      outstanding: result.outstanding + row.outstanding,
      invoices: result.invoices + row.invoiceCount,
    }),
    { students: 0, billed: 0, paid: 0, outstanding: 0, invoices: 0 },
  );

  const visibleDepartments = department ? [department] : DEPARTMENTS;
  const visibleLevels = level ? [level] : LEVELS;

  const levelBreakdown = visibleLevels.map((item) => {
    const byDepartment = Object.fromEntries(
      visibleDepartments.map((code) => [
        code,
        populationGroups.find(
          (group) => group.department === code && group.level === item,
        )?._count._all ?? 0,
      ]),
    );
    return {
      level: item,
      ...byDepartment,
      total: populationGroups
        .filter((group) => group.level === item)
        .reduce((sum, group) => sum + group._count._all, 0),
    };
  });

  const statusExpression = Prisma.sql`
    CASE
      WHEN COUNT(i."id") = 0 THEN 'NO_INVOICES'
      WHEN COALESCE(SUM(i."amountDue"), 0) > 0
        AND COALESCE(SUM(i."amountPaid"), 0) >= COALESCE(SUM(i."amountDue"), 0)
        THEN 'PAID'
      WHEN COALESCE(SUM(i."amountPaid"), 0) > 0 THEN 'PARTIAL'
      ELSE 'UNPAID'
    END
  `;

  const studentSearchCondition = query
    ? Prisma.sql`AND (
        u."fullName" ILIKE ${"%" + query + "%"}
        OR s."matricNo" ILIKE ${"%" + query + "%"}
        OR u."email" ILIKE ${"%" + query + "%"}
      )`
    : Prisma.empty;

  const baseStudentCte = Prisma.sql`
    WITH student_balances AS (
      SELECT
        s."id",
        s."matricNo",
        s."department"::text AS department,
        s."level"::text AS level,
        u."fullName" AS "fullName",
        u."email" AS email,
        s."createdAt" AS "createdAt",
        COUNT(i."id")::int AS "invoiceCount",
        COALESCE(SUM(i."amountDue"), 0)::text AS billed,
        COALESCE(SUM(i."amountPaid"), 0)::text AS paid,
        ${statusExpression} AS status
      FROM "Student" s
      INNER JOIN "User" u ON u."id" = s."userId"
      LEFT JOIN "Invoice" i
        ON i."studentId" = s."id"
        ${session ? Prisma.sql`AND i."session" = ${session}` : Prisma.empty}
        ${semester ? Prisma.sql`AND i."semester"::text = ${semester}` : Prisma.empty}
      WHERE 1 = 1
        ${department ? Prisma.sql`AND s."department"::text = ${department}` : Prisma.empty}
        ${level ? Prisma.sql`AND s."level"::text = ${level}` : Prisma.empty}
        ${studentSearchCondition}
      GROUP BY s."id", s."matricNo", s."department", s."level",
        u."fullName", u."email", s."createdAt"
    )
  `;

  const statusCondition =
    status === "ALL" ? Prisma.empty : Prisma.sql`WHERE status = ${status}`;

  const [statusCounts, filteredCountResult] = await Promise.all([
    prisma.$queryRaw<
      Array<{ status: string; count: number }>
    >(Prisma.sql`
      ${baseStudentCte}
      SELECT status, COUNT(*)::int AS count
      FROM student_balances
      GROUP BY status
    `),
    prisma.$queryRaw<Array<{ count: number }>>(Prisma.sql`
      ${baseStudentCte}
      SELECT COUNT(*)::int AS count
      FROM student_balances
      ${statusCondition}
    `),
  ]);

  const totalFiltered = filteredCountResult[0]?.count ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalFiltered / pageSize));
  const page = Math.min(requestedPage, totalPages);
  const offset = (page - 1) * pageSize;

  const studentRows = await prisma.$queryRaw<
    Array<{
      id: string;
      matricNo: string;
      department: string;
      level: string;
      fullName: string;
      email: string;
      createdAt: Date;
      invoiceCount: number;
      billed: string;
      paid: string;
      status: string;
    }>
  >(Prisma.sql`
    ${baseStudentCte}
    SELECT *
    FROM student_balances
    ${statusCondition}
    ORDER BY "fullName" ASC, "matricNo" ASC
    LIMIT ${pageSize} OFFSET ${offset}
  `);

  const statusSummary = {
    PAID: 0,
    PARTIAL: 0,
    UNPAID: 0,
    NO_INVOICES: 0,
  };
  for (const row of statusCounts) {
    if (row.status in statusSummary) {
      statusSummary[row.status as keyof typeof statusSummary] = row.count;
    }
  }

  const students = studentRows.map((row) => {
    const billed = money(row.billed);
    const paid = money(row.paid);
    return {
      ...row,
      billed,
      paid,
      outstanding: Math.max(0, billed - paid),
      departmentName: departmentLabels[row.department] ?? row.department,
    };
  });

  return {
    filters: { session: session ?? "ALL", semester, department, level, status, q: query },
    availableSessions,
    departments,
    levelCollections,
    totals,
    population: {
      total: studentCount,
      levels: levelBreakdown,
      departments: visibleDepartments.map((code) => ({
        code,
        name: departmentLabels[code],
        total: populationGroups
          .filter((group) => group.department === code)
          .reduce((sum, group) => sum + group._count._all, 0),
      })),
    },
    pendingTransfers: {
      count: pendingTransfers._count.id,
      amount: money(pendingTransfers._sum.amount),
    },
    statusSummary,
    students,
    pagination: {
      page,
      pageSize,
      total: totalFiltered,
      totalPages,
    },
  };
}

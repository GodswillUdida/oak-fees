import 'server-only';

import { prisma } from '@/lib/prisma';
import { Prisma } from '@/generated/prisma/client';

const LEVELS = ['ND1', 'ND2', 'HND1', 'HND2'] as const;
const DEPARTMENTS = ['COM', 'BUS', 'ACC', 'MKT'] as const;
const SEMESTERS = ['FIRST', 'SECOND'] as const;
const FEE_TYPES = ['SCHOOL_FEES', 'STUDY_MATERIAL'] as const;

export interface ReportFilters {
  dateFrom?: string;
  dateTo?: string;
  session?: string;
  semester?: string;
  department?: string;
  level?: string;
  feeType?: string;
}

function validEnum<T extends readonly string[]>(
  value: string | undefined,
  allowed: T,
): T[number] | undefined {
  return value && allowed.includes(value)
    ? (value as T[number])
    : undefined;
}

function validDate(value?: string): Date | undefined {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return undefined;
  }

  const date = new Date(`${value}T00:00:00.000Z`);

  if (
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  ) {
    return undefined;
  }

  return date;
}

function buildDateFilter(filters: ReportFilters) {
  const from = validDate(filters.dateFrom);
  const to = validDate(filters.dateTo);

  const dateFilter: Prisma.DateTimeFilter = {};

  if (from) {
    dateFilter.gte = from;
  }

  if (to) {
    const exclusiveEnd = new Date(to);
    exclusiveEnd.setUTCDate(exclusiveEnd.getUTCDate() + 1);
    dateFilter.lt = exclusiveEnd;
  }

  if (from && to && from > to) {
    throw new Error('The start date cannot be after the end date.');
  }

  return Object.keys(dateFilter).length ? dateFilter : undefined;
}

function money(value: Prisma.Decimal) {
  return Number(value.toFixed(2));
}

export async function getAdminReportData(filters: ReportFilters) {
  const department = validEnum(filters.department, DEPARTMENTS);
  const level = validEnum(filters.level, LEVELS);
  const semester = validEnum(filters.semester, SEMESTERS);
  const feeType = validEnum(filters.feeType, FEE_TYPES);

  const dateFilter = buildDateFilter(filters);

  const invoiceFilter: Prisma.InvoiceWhereInput = {
    ...(filters.session ? { session: filters.session } : {}),
    ...(semester ? { semester } : {}),
    ...(department || level
      ? {
          student: {
            is: {
              ...(department ? { department } : {}),
              ...(level ? { level } : {}),
            },
          },
        }
      : {}),
    ...(feeType
      ? {
          feeItem: {
            is: { type: feeType },
          },
        }
      : {}),
  };

  const allocationWhere: Prisma.PaymentAllocationWhereInput = {
    payment: {
      is: {
        status: 'SUCCESS',
        ...(dateFilter ? { paidAt: dateFilter } : {}),
      },
    },
    invoice: {
      is: invoiceFilter,
    },
  };

  const outstandingWhere: Prisma.InvoiceWhereInput = {
    ...invoiceFilter,
    status: {
      in: ['UNPAID', 'PARTIAL'],
    },
  };

  const [allocations, outstandingInvoices, sessions] = await Promise.all([
    prisma.paymentAllocation.findMany({
      where: allocationWhere,
      include: {
        payment: {
          select: {
            id: true,
            reference: true,
            method: true,
            paidAt: true,
          },
        },
        invoice: {
          select: {
            session: true,
            semester: true,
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
        },
      },
      orderBy: {
        payment: {
          paidAt: 'desc',
        },
      },
    }),

    prisma.invoice.findMany({
      where: outstandingWhere,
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
      orderBy: {
        amountDue: 'desc',
      },
    }),

    prisma.invoice.findMany({
      distinct: ['session'],
      select: { session: true },
      orderBy: { session: 'desc' },
    }),
  ]);

  // Only successful payment allocations contribute to collections.
  let totalCollected = new Prisma.Decimal(0);
  const paymentIds = new Set<string>();

  const feeBreakdown = new Map<string, Prisma.Decimal>();
  const departmentBreakdown = new Map<string, Prisma.Decimal>();
  const levelBreakdown = new Map<string, Prisma.Decimal>();

  const collectionRows = allocations.map((allocation) => {
    const amount = allocation.amount;

    totalCollected = totalCollected.plus(amount);
    paymentIds.add(allocation.payment.id);

    const feeType = allocation.invoice.feeItem.type;
    const department = allocation.invoice.student.department;
    const level = allocation.invoice.student.level;

    feeBreakdown.set(
      feeType,
      (feeBreakdown.get(feeType) ?? new Prisma.Decimal(0)).plus(amount),
    );

    departmentBreakdown.set(
      department,
      (departmentBreakdown.get(department) ?? new Prisma.Decimal(0)).plus(amount),
    );

    levelBreakdown.set(
      level,
      (levelBreakdown.get(level) ?? new Prisma.Decimal(0)).plus(amount),
    );

    return {
      id: allocation.id,
      date: allocation.payment.paidAt,
      reference: allocation.payment.reference,
      method: allocation.payment.method,
      studentName: allocation.invoice.student.user.fullName,
      matricNo: allocation.invoice.student.matricNo,
      department,
      level,
      session: allocation.invoice.session,
      semester: allocation.invoice.semester,
      feeName: allocation.invoice.feeItem.name,
      feeType,
      amount: money(amount),
    };
  });

  let totalOutstanding = new Prisma.Decimal(0);
  let totalDue = new Prisma.Decimal(0);
  let totalPaid = new Prisma.Decimal(0);

  const outstandingRows = outstandingInvoices.map((invoice) => {
    const balance = invoice.amountDue.minus(invoice.amountPaid);

    totalOutstanding = totalOutstanding.plus(balance);
    totalDue = totalDue.plus(invoice.amountDue);
    totalPaid = totalPaid.plus(invoice.amountPaid);

    return {
      id: invoice.id,
      studentName: invoice.student.user.fullName,
      matricNo: invoice.student.matricNo,
      department: invoice.student.department,
      level: invoice.student.level,
      session: invoice.session,
      semester: invoice.semester,
      feeName: invoice.feeItem.name,
      feeType: invoice.feeItem.type,
      amountDue: money(invoice.amountDue),
      amountPaid: money(invoice.amountPaid),
      balance: money(balance),
      status: invoice.status,
    };
  });

  return {
    summary: {
      totalCollected: money(totalCollected),
      successfulPayments: paymentIds.size,
      totalOutstanding: money(totalOutstanding),
      outstandingInvoices: outstandingInvoices.length,
      totalDue: money(totalDue),
      totalPaid: money(totalPaid),
    },

    feeBreakdown: Array.from(feeBreakdown, ([type, amount]) => ({
      type,
      amount: money(amount),
    })),

    departmentBreakdown: Array.from(
      departmentBreakdown,
      ([department, amount]) => ({
        department,
        amount: money(amount),
      }),
    ),

    levelBreakdown: Array.from(levelBreakdown, ([level, amount]) => ({
      level,
      amount: money(amount),
    })),

    collections: collectionRows,
    outstanding: outstandingRows,
    sessions: sessions.map((item) => item.session),
  };
}
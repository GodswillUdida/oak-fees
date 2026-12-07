
import { NextRequest, NextResponse } from 'next/server';
import {
  getSessionFromToken,
  SESSION_COOKIE_NAME,
} from '@/lib/auth';
import {
  getAdminReportData,
  type ReportFilters,
} from '@/lib/admin-reports';

function escapeCsv(value: unknown): string {
  const text = value == null ? '' : String(value);
  return `"${text.replaceAll('"', '""')}"`;
}

export async function GET(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  
  try {
    // Authenticate directly from this HTTP request.
    const session = await getSessionFromToken(token);

    if (!session) {
      return NextResponse.json(
        { error: 'Authentication required.' },
        { status: 401 },
      );
    }

    if (session.role !== 'ADMIN') {
      return NextResponse.json(
        { error: 'You are not authorized to export reports.' },
        { status: 403 },
      );
    }

    const params = request.nextUrl.searchParams;

    const filters: ReportFilters = {
      dateFrom: params.get('dateFrom') ?? undefined,
      dateTo: params.get('dateTo') ?? undefined,
      session: params.get('session') ?? undefined,
      semester: params.get('semester') ?? undefined,
      department: params.get('department') ?? undefined,
      level: params.get('level') ?? undefined,
      feeType: params.get('feeType') ?? undefined,
    };

    const report = await getAdminReportData(filters);

    const rows: unknown[][] = [
      [
        'Report Type',
        'Date',
        'Student Name',
        'Matric Number',
        'Department',
        'Level',
        'Fee',
        'Fee Type',
        'Session',
        'Semester',
        'Reference',
        'Status',
        'Amount Due',
        'Amount Paid',
        'Balance',
      ],
    ];

    for (const item of report.collections) {
      rows.push([
        'COLLECTION',
        item.date?.toISOString() ?? '',
        item.studentName,
        item.matricNo,
        item.department,
        item.level,
        item.feeName,
        item.feeType,
        item.session,
        item.semester,
        item.reference,
        'SUCCESS',
        '',
        '',
        item.amount,
      ]);
    }

    for (const item of report.outstanding) {
      rows.push([
        'OUTSTANDING',
        '',
        item.studentName,
        item.matricNo,
        item.department,
        item.level,
        item.feeName,
        item.feeType,
        item.session,
        item.semester,
        '',
        item.status,
        item.amountDue,
        item.amountPaid,
        item.balance,
      ]);
    }

    const csv = rows
      .map((row) => row.map(escapeCsv).join(','))
      .join('\r\n');

    return new NextResponse(`\uFEFF${csv}`, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition':
          'attachment; filename="oak-school-financial-report.csv"',
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    console.error('[ADMIN_REPORT_EXPORT_ERROR]', error);

    return NextResponse.json(
      { error: 'Unable to export the financial report.' },
      { status: 500 },
    );
  }
}

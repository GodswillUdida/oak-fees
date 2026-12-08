
import { NextRequest, NextResponse } from 'next/server';

import {
  getSessionFromToken,
  SESSION_COOKIE_NAME,
} from '@/lib/auth';

import {
  getAdminReportData,
  type ReportFilters,
} from '@/lib/admin-reports';

// ============================================================================
// CSV Helpers
// ============================================================================

function escapeCsv(value: unknown): string {
  let text = value == null ? '' : String(value);

  // Prevent spreadsheet formula injection in untrusted text fields.
  if (
    typeof value === 'string' &&
    /^[\s\u0000-\u001F]*[=+\-@]/.test(text)
  ) {
    text = `'${text}`;
  }

  return `"${text.replaceAll('"', '""')}"`;
}

function createCsv(rows: unknown[][]): string {
  return rows
    .map((row) => row.map(escapeCsv).join(','))
    .join('\r\n');
}

// ============================================================================
// GET: Export Financial Report
// ============================================================================

export async function GET(request: NextRequest) {
  try {
    // ----------------------------------------------------------------------
    // 1. Authentication
    // ----------------------------------------------------------------------

    const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;

    const session = await getSessionFromToken(token);

    if (!session) {
      return NextResponse.json(
        { error: 'Authentication required.' },
        { status: 401 },
      );
    }

    // ----------------------------------------------------------------------
    // 2. Authorization
    // ----------------------------------------------------------------------

    if (session.role !== 'ADMIN') {
      return NextResponse.json(
        { error: 'You are not authorized to export reports.' },
        { status: 403 },
      );
    }

    // ----------------------------------------------------------------------
    // 3. Extract Filters
    // ----------------------------------------------------------------------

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

    // ----------------------------------------------------------------------
    // 4. Generate Report
    // ----------------------------------------------------------------------

    const report = await getAdminReportData(filters);

    // ----------------------------------------------------------------------
    // 5. Build CSV Rows
    // ----------------------------------------------------------------------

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
        'Amount Due (NGN)',
        'Amount Paid (NGN)',
        'Balance (NGN)',
      ],
    ];

    // Successful payment allocations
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
        item.amount,
        '',
      ]);
    }

    // Outstanding invoices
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

    // ----------------------------------------------------------------------
    // 6. Generate CSV
    // ----------------------------------------------------------------------

    const csv = createCsv(rows);

    const dateStamp = new Date().toISOString().slice(0, 10);

    const filename = `oak-school-financial-report-${dateStamp}.csv`;

    // ----------------------------------------------------------------------
    // 7. Return Download
    // ----------------------------------------------------------------------

    return new NextResponse(`\uFEFF${csv}`, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Cache-Control': 'private, no-store, max-age=0',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (error) {
    // Invalid date range is a client-side filter error.
    if (
      error instanceof Error &&
      error.message === 'The start date cannot be after the end date.'
    ) {
      return NextResponse.json(
        { error: error.message },
        { status: 400 },
      );
    }

    console.error('[ADMIN_REPORT_EXPORT_ERROR]', error);

    return NextResponse.json(
      { error: 'Unable to export the financial report.' },
      { status: 500 },
    );
  }
}

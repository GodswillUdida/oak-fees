
import Link from 'next/link';
import type { ReactNode } from 'react';
import {
  Activity,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  FileSearch,
  Filter,
  Search,
  ShieldCheck,
  UserRound,
} from 'lucide-react';

import { AuditAction, Prisma } from '@/generated/prisma/client';
import { requireRole } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export const instant = false;

const PAGE_SIZE = 25;

type SearchParams = Record<
  string,
  string | string[] | undefined
>;

const ENTITY_TYPES = ['Student', 'FeeItem', 'Payment'] as const;

function getParam(params: SearchParams, key: string) {
  const value = params[key];
  return typeof value === 'string' ? value : '';
}

function validDate(value?: string): Date | undefined {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return undefined;
  }

  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));

  // Reject normalized dates such as February 31.
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return undefined;
  }

  return date;
}

function formatDate(date: Date) {
  return new Intl.DateTimeFormat('en-NG', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

function formatAction(action: string) {
  return action.replaceAll('_', ' ');
}

function Snapshot({ value }: { value: unknown }) {
  if (value === null || value === undefined) {
    return (
      <p className="text-sm italic text-muted-foreground">
        No snapshot available
      </p>
    );
  }

  return (
    <pre className="max-h-80 overflow-auto rounded-xl border bg-muted/50 p-4 text-xs leading-6 text-foreground [overflow-wrap:anywhere]">
      {JSON.stringify(value, null, 2)}
    </pre>
  );
}

function pageUrl(params: SearchParams, page: number) {
  const query = new URLSearchParams();

  for (const key of ['q', 'action', 'entity', 'from', 'to']) {
    const value = getParam(params, key);

    if (value) {
      query.set(key, value);
    }
  }

  query.set('page', String(page));

  return `/admin/audit-logs?${query.toString()}`;
}

function SummaryCard({
  label,
  value,
  description,
  icon: Icon,
}: {
  label: string;
  value: string;
  description: string;
  icon: typeof Activity;
}) {
  return (
    <article className="rounded-2xl border bg-card p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-muted-foreground">
            {label}
          </p>

          <p className="mt-3 text-2xl font-bold tracking-tight tabular-nums">
            {value}
          </p>

          <p className="mt-1 text-xs text-muted-foreground">
            {description}
          </p>
        </div>

        <div className="rounded-xl bg-primary/10 p-3 text-primary">
          <Icon className="size-5" aria-hidden="true" />
        </div>
      </div>
    </article>
  );
}

function AuditDetail({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="min-w-0">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <div className="mt-2">{children}</div>
    </div>
  );
}

export default async function AdminAuditLogsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  await requireRole(['ADMIN']);

  const params = await searchParams;

  // --------------------------------------------------
  // Validate search parameters
  // --------------------------------------------------

  const q = getParam(params, 'q').trim().slice(0, 100);

  const requestedAction = getParam(params, 'action');

  const action = Object.values(AuditAction).includes(
    requestedAction as AuditAction,
  )
    ? (requestedAction as AuditAction)
    : undefined;

  const requestedEntity = getParam(params, 'entity');

  const entity = ENTITY_TYPES.includes(
    requestedEntity as (typeof ENTITY_TYPES)[number],
  )
    ? requestedEntity
    : undefined;

  const fromValue = getParam(params, 'from');
  const toValue = getParam(params, 'to');

  const from = validDate(fromValue);
  const to = validDate(toValue);

  const invalidFrom = Boolean(fromValue) && !from;
  const invalidTo = Boolean(toValue) && !to;

  const reversedDateRange = Boolean(
    from && to && from.getTime() > to.getTime(),
  );

  const dateError = invalidFrom
    ? 'The start date is invalid.'
    : invalidTo
      ? 'The end date is invalid.'
      : reversedDateRange
        ? 'The start date cannot be later than the end date.'
        : undefined;

  const validDateRange = !dateError;

  // --------------------------------------------------
  // Build Prisma filters
  // --------------------------------------------------

  const conditions: Prisma.AuditLogWhereInput[] = [];

  if (action) {
    conditions.push({ action });
  }

  if (entity) {
    conditions.push({ entityType: entity });
  }

  if (validDateRange && (from || to)) {
    conditions.push({
      createdAt: {
        ...(from ? { gte: from } : {}),
        ...(to
          ? {
              lt: new Date(
                to.getTime() + 24 * 60 * 60 * 1000,
              ),
            }
          : {}),
      },
    });
  }

  if (q) {
    conditions.push({
      OR: [
        {
          description: {
            contains: q,
            mode: 'insensitive',
          },
        },
        {
          entityId: {
            contains: q,
            mode: 'insensitive',
          },
        },
        {
          actor: {
            is: {
              fullName: {
                contains: q,
                mode: 'insensitive',
              },
            },
          },
        },
        {
          actor: {
            is: {
              email: {
                contains: q,
                mode: 'insensitive',
              },
            },
          },
        },
      ],
    });
  }

  const where: Prisma.AuditLogWhereInput = {
    AND: conditions,
  };

  // --------------------------------------------------
  // Pagination
  // --------------------------------------------------

  const requestedPage = Number(getParam(params, 'page'));

  const safeRequestedPage =
    Number.isSafeInteger(requestedPage) && requestedPage > 0
      ? requestedPage
      : 1;

  const total = await prisma.auditLog.count({ where });

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  // Clamp requested page to the actual available pages.
  const currentPage = Math.min(safeRequestedPage, totalPages);

  const logs = await prisma.auditLog.findMany({
    where,
    select: {
      id: true,
      action: true,
      description: true,
      entityType: true,
      entityId: true,
      before: true,
      after: true,
      metadata: true,
      createdAt: true,
      actor: {
        select: {
          fullName: true,
          email: true,
          role: true,
        },
      },
    },
    orderBy: [
      { createdAt: 'desc' },
      { id: 'desc' },
    ],
    skip: (currentPage - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
  });

  const actions = Object.values(AuditAction);

  const hasFilters = Boolean(
    q || action || entity || fromValue || toValue,
  );

  const firstRecord = total === 0
    ? 0
    : (currentPage - 1) * PAGE_SIZE + 1;

  const lastRecord = Math.min(currentPage * PAGE_SIZE, total);

  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-8 pb-10">
      {/* Page heading */}
      <section className="space-y-4">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <ShieldCheck className="size-4" aria-hidden="true" />
          <span>Administration</span>
          <span aria-hidden="true">/</span>
          <span>Audit logs</span>
        </div>

        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-primary/10 p-2.5 text-primary">
                <ClipboardList className="size-6" aria-hidden="true" />
              </div>

              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Audit logs
              </h1>
            </div>

            <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
              Monitor administrative activities, track record changes
              and investigate operations across the school fee system.
            </p>
          </div>

          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Activity className="size-4" aria-hidden="true" />
            Administrative activity history
          </div>
        </div>
      </section>

      {/* Overview */}
      <section
        aria-label="Audit log statistics"
        className="grid gap-4 sm:grid-cols-2"
      >
        <SummaryCard
          label="Matching audit records"
          value={total.toLocaleString('en-NG')}
          description={
            hasFilters
              ? 'Records matching your filters'
              : 'All recorded administrative activities'
          }
          icon={Activity}
        />

        <SummaryCard
          label="Current page"
          value={`${currentPage} / ${totalPages}`}
          description={`${PAGE_SIZE} records per page maximum`}
          icon={FileSearch}
        />
      </section>

      {/* Filters */}
      <section className="overflow-hidden rounded-2xl border bg-card shadow-sm">
        <div className="flex items-center gap-2 border-b p-5">
          <Filter className="size-4 text-muted-foreground" />
          <div>
            <h2 className="font-semibold">Filter audit records</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Narrow results by actor, action, entity or date.
            </p>
          </div>
        </div>

        <form
          method="GET"
          className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-3"
        >
          <div className="space-y-2 sm:col-span-2 lg:col-span-3">
            <label
              htmlFor="audit-search"
              className="text-sm font-medium"
            >
              Search
            </label>

            <div className="relative">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />

              <input
                id="audit-search"
                name="q"
                defaultValue={q}
                maxLength={100}
                placeholder="Search description, entity ID, name or email..."
                className="h-11 w-full rounded-xl border bg-background pl-10 pr-3 text-sm outline-none transition-shadow placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label
              htmlFor="audit-action"
              className="text-sm font-medium"
            >
              Action
            </label>

            <select
              id="audit-action"
              name="action"
              defaultValue={action ?? ''}
              className="h-11 w-full rounded-xl border bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="">All actions</option>

              {actions.map((item) => (
                <option key={item} value={item}>
                  {formatAction(item)}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <label
              htmlFor="audit-entity"
              className="text-sm font-medium"
            >
              Entity
            </label>

            <select
              id="audit-entity"
              name="entity"
              defaultValue={entity ?? ''}
              className="h-11 w-full rounded-xl border bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="">All entities</option>
              <option value="Student">Student</option>
              <option value="FeeItem">Fee item</option>
              <option value="Payment">Payment</option>
            </select>
          </div>

          <div className="space-y-2">
            <label
              htmlFor="audit-from"
              className="flex items-center gap-2 text-sm font-medium"
            >
              <CalendarDays className="size-4 text-muted-foreground" />
              From date
            </label>

            <input
              id="audit-from"
              type="date"
              name="from"
              defaultValue={from ? fromValue : ''}
              className="h-11 w-full rounded-xl border bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>

          <div className="space-y-2">
            <label
              htmlFor="audit-to"
              className="flex items-center gap-2 text-sm font-medium"
            >
              <CalendarDays className="size-4 text-muted-foreground" />
              To date
            </label>

            <input
              id="audit-to"
              type="date"
              name="to"
              defaultValue={to ? toValue : ''}
              className="h-11 w-full rounded-xl border bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>

          <div className="flex flex-wrap items-end gap-2">
            <button
              type="submit"
              className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
            >
              <Search className="size-4" />
              Apply filters
            </button>

            <Link
              href="/admin/audit-logs"
              className="inline-flex h-11 items-center justify-center rounded-xl border px-4 text-sm font-medium transition-colors hover:bg-muted"
            >
              Reset
            </Link>
          </div>
        </form>

        {dateError && (
          <div
            role="alert"
            className="border-t bg-amber-500/5 px-5 py-3 text-sm text-amber-700"
          >
            {dateError} The date filter was not applied.
          </div>
        )}
      </section>

      {/* Results heading */}
      <section className="space-y-4">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-lg font-semibold tracking-tight">
              Activity history
            </h2>

            <p className="mt-1 text-sm text-muted-foreground">
              {total === 0
                ? 'No matching records'
                : `Showing ${firstRecord.toLocaleString('en-NG')}–${lastRecord.toLocaleString('en-NG')} of ${total.toLocaleString('en-NG')} records`}
            </p>
          </div>

          {hasFilters && (
            <span className="w-fit rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
              Filters applied
            </span>
          )}
        </div>

        {logs.length === 0 ? (
          <div className="rounded-2xl border border-dashed bg-card px-5 py-14 text-center">
            <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-muted">
              <FileSearch className="size-6 text-muted-foreground" />
            </div>

            <h3 className="mt-4 font-semibold">
              No audit records found
            </h3>

            <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
              No activities match your current search criteria.
              Try changing your filters or resetting the search.
            </p>

            {hasFilters && (
              <Link
                href="/admin/audit-logs"
                className="mt-5 inline-flex items-center rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
              >
                Clear filters
              </Link>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {logs.map((log) => (
              <article
                key={log.id}
                className="overflow-hidden rounded-2xl border bg-card shadow-sm transition-shadow hover:shadow-md"
              >
                {/* Activity header */}
                <div className="p-5">
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                    <div className="min-w-0">
                      <span className="inline-flex max-w-full items-center rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                        {formatAction(log.action)}
                      </span>

                      <h3 className="mt-3 break-words font-semibold tracking-tight">
                        {log.description ?? 'Administrative activity'}
                      </h3>

                      <p className="mt-2 break-all text-xs text-muted-foreground">
                        {log.entityType} · {log.entityId}
                      </p>
                    </div>

                    <time
                      dateTime={log.createdAt.toISOString()}
                      className="shrink-0 text-xs text-muted-foreground"
                    >
                      {formatDate(log.createdAt)}
                    </time>
                  </div>

                  {/* Actor information */}
                  <div className="mt-5 grid gap-5 border-t pt-4 sm:grid-cols-2">
                    <AuditDetail label="Performed by">
                      <div className="flex items-center gap-2">
                        <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted">
                          <UserRound className="size-4 text-muted-foreground" />
                        </div>

                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">
                            {log.actor?.fullName ?? 'System'}
                          </p>

                          <p className="truncate text-xs text-muted-foreground">
                            {log.actor?.email ?? 'No associated user'}
                          </p>
                        </div>
                      </div>
                    </AuditDetail>

                    <AuditDetail label="Actor role">
                      <span className="inline-flex rounded-lg border bg-muted/50 px-3 py-1.5 text-xs font-semibold">
                        {log.actor?.role ?? 'SYSTEM'}
                      </span>
                    </AuditDetail>
                  </div>

                  {/* Audit snapshots */}
                  {(log.before !== null ||
                    log.after !== null ||
                    log.metadata !== null) && (
                    <details className="group mt-5 border-t pt-4">
                      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-lg py-2 text-sm font-medium text-primary outline-none hover:text-primary/80 focus-visible:ring-2 focus-visible:ring-ring">
                        <span>View audit details</span>
                        <span className="text-xs text-muted-foreground group-open:hidden">
                          Expand
                        </span>
                        <span className="hidden text-xs text-muted-foreground group-open:inline">
                          Collapse
                        </span>
                      </summary>

                      <div className="mt-4 grid gap-5 xl:grid-cols-2">
                        <AuditDetail label="Before">
                          <Snapshot value={log.before} />
                        </AuditDetail>

                        <AuditDetail label="After">
                          <Snapshot value={log.after} />
                        </AuditDetail>
                      </div>

                      {log.metadata !== null && (
                        <div className="mt-5">
                          <AuditDetail label="Additional metadata">
                            <Snapshot value={log.metadata} />
                          </AuditDetail>
                        </div>
                      )}
                    </details>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Pagination */}
      {total > 0 && (
        <nav
          aria-label="Audit log pagination"
          className="flex flex-col justify-between gap-4 rounded-2xl border bg-card p-4 sm:flex-row sm:items-center"
        >
          <p className="text-sm text-muted-foreground">
            Page{' '}
            <span className="font-semibold text-foreground">
              {currentPage}
            </span>{' '}
            of{' '}
            <span className="font-semibold text-foreground">
              {totalPages}
            </span>
          </p>

          <div className="flex items-center gap-2">
            {currentPage > 1 ? (
              <Link
                href={pageUrl(params, currentPage - 1)}
                rel="prev"
                className="inline-flex h-10 items-center gap-2 rounded-xl border px-4 text-sm font-medium transition-colors hover:bg-muted"
              >
                <ChevronLeft className="size-4" />
                Previous
              </Link>
            ) : (
              <span
                aria-disabled="true"
                className="inline-flex h-10 cursor-not-allowed items-center gap-2 rounded-xl border px-4 text-sm text-muted-foreground opacity-50"
              >
                <ChevronLeft className="size-4" />
                Previous
              </span>
            )}

            {currentPage < totalPages ? (
              <Link
                href={pageUrl(params, currentPage + 1)}
                rel="next"
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
              >
                Next
                <ChevronRight className="size-4" />
              </Link>
            ) : (
              <span
                aria-disabled="true"
                className="inline-flex h-10 cursor-not-allowed items-center gap-2 rounded-xl border px-4 text-sm text-muted-foreground opacity-50"
              >
                Next
                <ChevronRight className="size-4" />
              </span>
            )}
          </div>
        </nav>
      )}
    </div>
  );
}

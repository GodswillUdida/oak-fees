

import Link from 'next/link';
import { AuditAction } from '@/generated/prisma/client';
import { requireRole } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export const instant = false;

const PAGE_SIZE = 25;

type SearchParams = {
    q?: string;
    action?: string;
    entity?: string;
    from?: string;
    to?: string;
    page?: string;
};

function validDate(value?: string) {
    if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return undefined;
    }

    const date = new Date(`${value}T00:00:00.000Z`);

    return Number.isNaN(date.getTime()) ? undefined : date;
}

function formatDate(date: Date) {
    return new Intl.DateTimeFormat('en-NG', {
        dateStyle: 'medium',
        timeStyle: 'short',
    }).format(date);
}

function Snapshot({ value }: { value: unknown }) {
    if (value === null || value === undefined) {
        return <span className="text-gray-400">No snapshot</span>;
    }

    return (
        <pre className="max-h-64 overflow-auto rounded-lg bg-slate-950 p-4 text-xs text-emerald-300">
            {JSON.stringify(value, null, 2)}
        </pre>
    );
}

function pageUrl(params: SearchParams, page: number) {
    const query = new URLSearchParams();

    if (params.q) query.set('q', params.q);
    if (params.action) query.set('action', params.action);
    if (params.entity) query.set('entity', params.entity);
    if (params.from) query.set('from', params.from);
    if (params.to) query.set('to', params.to);

    query.set('page', String(page));

    return `/admin/audit-logs?${query.toString()}`;
}

export default async function AdminAuditLogsPage({
    searchParams,
}: {
    searchParams: Promise<SearchParams>;
}) {
    await requireRole(['ADMIN']);

    const params = await searchParams;

    const q = (params.q ?? '').trim().slice(0, 100);
    const action = Object.values(AuditAction).includes(
        params.action as AuditAction,
    )
        ? (params.action as AuditAction)
        : undefined;

    const entity = ['Student', 'FeeItem', 'Payment'].includes(
        params.entity ?? '',
    )
        ? params.entity
        : undefined;

    const from = validDate(params.from);
    const to = validDate(params.to);

    const pageNumber = Number(params.page);
    const currentPage =
        Number.isInteger(pageNumber) && pageNumber > 0
            ? Math.min(pageNumber, 100000)
            : 1;

    const dateFilter =
        from || to
            ? {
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
            }
            : {};

    const where = {
        AND: [
            action ? { action } : {},
            entity ? { entityType: entity } : {},
            dateFilter,
            q
                ? {
                    OR: [
                        {
                            description: {
                                contains: q,
                                mode: 'insensitive' as const,
                            },
                        },
                        {
                            entityId: {
                                contains: q,
                                mode: 'insensitive' as const,
                            },
                        },
                        {
                            actor: {
                                is: {
                                    fullName: {
                                        contains: q,
                                        mode: 'insensitive' as const,
                                    },
                                },
                            },
                        },
                        {
                            actor: {
                                is: {
                                    email: {
                                        contains: q,
                                        mode: 'insensitive' as const,
                                    },
                                },
                            },
                        },
                    ],
                }
                : {},
        ],
    };

  const [total, logs] = await Promise.all([
    prisma.auditLog.count({
        where,
    }),

    prisma.auditLog.findMany({
        where,
        include: {
            actor: {
                select: {
                    fullName: true,
                    email: true,
                    role: true,
                },
            },
        },
        orderBy: {
            createdAt: 'desc',
        },
        skip: (currentPage - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
    }),
]);

    const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

    const actions = Object.values(AuditAction);

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl font-bold text-slate-900">
                    Audit Logs
                </h1>
                <p className="mt-1 text-sm text-slate-500">
                    Track administrative activities and changes made across
                    the school fee management system.
                </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl border bg-white p-5 shadow-sm">
                    <p className="text-sm text-slate-500">
                        Matching audit records
                    </p>
                    <p className="mt-2 text-2xl font-bold text-slate-900">
                        {total.toLocaleString('en-NG')}
                    </p>
                </div>

                <div className="rounded-xl border bg-white p-5 shadow-sm">
                    <p className="text-sm text-slate-500">
                        Current page
                    </p>
                    <p className="mt-2 text-2xl font-bold text-slate-900">
                        {currentPage} / {totalPages}
                    </p>
                </div>
            </div>

            <form
                method="GET"
                className="grid gap-3 rounded-xl border bg-white p-5 shadow-sm sm:grid-cols-2 lg:grid-cols-3"
            >
                <input
                    name="q"
                    defaultValue={q}
                    placeholder="Search description, ID, actor..."
                    className="rounded-lg border px-3 py-2 text-sm"
                />

                <select
                    name="action"
                    defaultValue={action ?? ''}
                    className="rounded-lg border px-3 py-2 text-sm"
                >
                    <option value="">All actions</option>
                    {actions.map((item) => (
                        <option key={item} value={item}>
                            {item.replaceAll('_', ' ')}
                        </option>
                    ))}
                </select>

                <select
                    name="entity"
                    defaultValue={entity ?? ''}
                    className="rounded-lg border px-3 py-2 text-sm"
                >
                    <option value="">All entities</option>
                    <option value="Student">Student</option>
                    <option value="FeeItem">Fee Item</option>
                    <option value="Payment">Payment</option>
                </select>

                <input
                    type="date"
                    name="from"
                    defaultValue={from ? params.from : ''}
                    className="rounded-lg border px-3 py-2 text-sm"
                />

                <input
                    type="date"
                    name="to"
                    defaultValue={to ? params.to : ''}
                    className="rounded-lg border px-3 py-2 text-sm"
                />

                <div className="flex gap-2">
                    <button
                        type="submit"
                        className="flex-1 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
                    >
                        Apply filters
                    </button>

                    <Link
                        href="/admin/audit-logs"
                        className="rounded-lg border px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
                    >
                        Reset
                    </Link>
                </div>
            </form>

            <section className="space-y-3">
                {logs.length === 0 ? (
                    <div className="rounded-xl border border-dashed bg-white p-10 text-center">
                        <p className="font-medium text-slate-700">
                            No audit records found
                        </p>
                        <p className="mt-1 text-sm text-slate-500">
                            Try changing your search or filters.
                        </p>
                    </div>
                ) : (
                    logs.map((log) => (
                        <article
                            key={log.id}
                            className="rounded-xl border bg-white p-5 shadow-sm"
                        >
                            <div className="flex flex-wrap items-start justify-between gap-3">
                                <div>
                                    <span className="inline-flex rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                                        {log.action.replaceAll('_', ' ')}
                                    </span>

                                    <h2 className="mt-3 font-semibold text-slate-900">
                                        {log.description ?? 'Administrative activity'}
                                    </h2>

                                    <p className="mt-1 text-xs text-slate-500">
                                        {log.entityType} · {log.entityId}
                                    </p>
                                </div>

                                <time className="text-xs text-slate-500">
                                    {formatDate(log.createdAt)}
                                </time>
                            </div>

                            <div className="mt-4 grid gap-3 border-t pt-4 sm:grid-cols-2">
                                <div>
                                    <p className="text-xs font-medium uppercase text-slate-400">
                                        Performed by
                                    </p>
                                    <p className="mt-1 text-sm font-medium text-slate-800">
                                        {log.actor?.fullName ?? 'System'}
                                    </p>
                                    <p className="text-xs text-slate-500">
                                        {log.actor?.email ?? 'No associated user'}
                                    </p>
                                </div>

                                <div>
                                    <p className="text-xs font-medium uppercase text-slate-400">
                                        Actor role
                                    </p>
                                    <p className="mt-1 text-sm text-slate-800">
                                        {log.actor?.role ?? 'SYSTEM'}
                                    </p>
                                </div>
                            </div>

                            {(log.before !== null ||
                                log.after !== null ||
                                log.metadata !== null) && (
                                <details className="mt-4 border-t pt-4">
                                    <summary className="cursor-pointer text-sm font-medium text-blue-700 hover:text-blue-800">
                                        View audit details
                                    </summary>

                                    <div className="mt-4 grid gap-4 lg:grid-cols-2">
                                        <div>
                                            <p className="mb-2 text-xs font-semibold uppercase text-slate-500">
                                                Before
                                            </p>
                                            <Snapshot value={log.before} />
                                        </div>

                                        <div>
                                            <p className="mb-2 text-xs font-semibold uppercase text-slate-500">
                                                After
                                            </p>
                                            <Snapshot value={log.after} />
                                        </div>
                                    </div>

                                    {log.metadata !== null && (
                                        <div className="mt-4">
                                            <p className="mb-2 text-xs font-semibold uppercase text-slate-500">
                                                Metadata
                                            </p>
                                            <Snapshot value={log.metadata} />
                                        </div>
                                    )}
                                </details>
                            )}
                        </article>
                    ))
                )}
            </section>

            {total > PAGE_SIZE && (
                <div className="flex items-center justify-between rounded-xl border bg-white p-4">
                    <p className="text-sm text-slate-500">
                        Showing {(currentPage - 1) * PAGE_SIZE + 1}
                        {' '}to{' '}
                        {Math.min(currentPage * PAGE_SIZE, total)}
                        {' '}of {total}
                    </p>

                    <div className="flex gap-2">
                        <Link
                            href={pageUrl(params, currentPage - 1)}
                            aria-disabled={currentPage <= 1}
                            className={`rounded-lg border px-3 py-2 text-sm ${
                                currentPage <= 1
                                    ? 'pointer-events-none opacity-40'
                                    : 'hover:bg-slate-50'
                            }`}
                        >
                            Previous
                        </Link>

                        <Link
                            href={pageUrl(params, currentPage + 1)}
                            aria-disabled={currentPage >= totalPages}
                            className={`rounded-lg border px-3 py-2 text-sm ${
                                currentPage >= totalPages
                                    ? 'pointer-events-none opacity-40'
                                    : 'hover:bg-slate-50'
                            }`}
                        >
                            Next
                        </Link>
                    </div>
                </div>
            )}
        </div>
    );
}

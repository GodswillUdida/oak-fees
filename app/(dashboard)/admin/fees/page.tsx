
import {
  BookOpen,
  Layers3,
  PauseCircle,
  Receipt,
  Settings2,
  Wallet,
} from 'lucide-react';

import { requireRole } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { FeeManagement } from '@/components/admin/fee-management';

export const instant = false;

export default async function AdminFeesPage() {
  await requireRole(['ADMIN']);

  const [
    feeItems,
    totalCount,
    activeCount,
    schoolFeeCount,
    studyMaterialCount,
    sessionGroups,
  ] = await Promise.all([
    prisma.feeItem.findMany({
      orderBy: [
        { session: 'desc' },
        { semester: 'asc' },
        { level: 'asc' },
        { type: 'asc' },
      ],
    }),

    prisma.feeItem.count(),

    prisma.feeItem.count({
      where: { active: true },
    }),

    prisma.feeItem.count({
      where: { type: 'SCHOOL_FEES' },
    }),

    prisma.feeItem.count({
      where: { type: 'STUDY_MATERIAL' },
    }),

    prisma.feeItem.findMany({
      distinct: ['session'],
      select: { session: true },
      orderBy: { session: 'desc' },
    }),
  ]);

  const inactiveCount = totalCount - activeCount;
  const sessions = sessionGroups.map(({ session }) => session);

  const items = feeItems.map((item) => ({
    id: item.id,
    name: item.name,
    type: item.type,
    amount: item.amount.toString(),
    session: item.session,
    semester: item.semester,
    level: item.level,
    department: item.department,
    active: item.active,
  }));

  const stats = [
    {
      label: 'Total configurations',
      value: totalCount,
      description: 'All configured fee items',
      icon: Layers3,
      iconClass: 'bg-blue-500/10 text-blue-600',
    },
    {
      label: 'Active configurations',
      value: activeCount,
      description: 'Available for invoice generation',
      icon: Settings2,
      iconClass: 'bg-emerald-500/10 text-emerald-600',
    },
    {
      label: 'Inactive configurations',
      value: inactiveCount,
      description: 'Currently disabled fee items',
      icon: PauseCircle,
      iconClass: 'bg-amber-500/10 text-amber-600',
    },
    {
      label: 'School fee items',
      value: schoolFeeCount,
      description: 'School fee configurations',
      icon: Wallet,
      iconClass: 'bg-violet-500/10 text-violet-600',
    },
    {
      label: 'Study material items',
      value: studyMaterialCount,
      description: 'Study material configurations',
      icon: BookOpen,
      iconClass: 'bg-cyan-500/10 text-cyan-600',
    },
  ];

  const activePercentage =
    totalCount > 0 ? (activeCount / totalCount) * 100 : 0;

  const inactivePercentage =
    totalCount > 0 ? (inactiveCount / totalCount) * 100 : 0;

  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-8 pb-10">
      {/* Page heading */}
      <section className="space-y-4">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Settings2 className="size-4" aria-hidden="true" />
          <span>Administration</span>
          <span aria-hidden="true">/</span>
          <span>Fee management</span>
        </div>

        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Fee management
            </h1>

            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
              Configure school fees and study material charges across
              academic sessions, semesters, levels and departments.
            </p>
          </div>

          <div className="flex w-fit items-center gap-2 rounded-full border bg-card px-3 py-2 text-xs font-medium text-muted-foreground">
            <span
              className="size-2 rounded-full bg-emerald-500"
              aria-hidden="true"
            />
            {sessions.length} academic{' '}
            {sessions.length === 1 ? 'session' : 'sessions'}
          </div>
        </div>
      </section>

      {/* Summary statistics */}
      <section
        aria-label="Fee configuration statistics"
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5"
      >
        {stats.map((stat) => {
          const Icon = stat.icon;

          return (
            <article
              key={stat.label}
              className="rounded-2xl border bg-card p-5 shadow-sm transition-shadow hover:shadow-md"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-muted-foreground">
                    {stat.label}
                  </p>

                  <p className="mt-3 text-3xl font-bold tracking-tight tabular-nums">
                    {stat.value.toLocaleString('en-NG')}
                  </p>

                  <p className="mt-1 text-xs leading-5 text-muted-foreground">
                    {stat.description}
                  </p>
                </div>

                <div
                  className={`shrink-0 rounded-xl p-3 ${stat.iconClass}`}
                >
                  <Icon className="size-5" aria-hidden="true" />
                </div>
              </div>
            </article>
          );
        })}
      </section>

      {/* Configuration overview */}
      <section className="rounded-2xl border bg-card p-5 shadow-sm sm:p-6">
        <div className="mb-6">
          <h2 className="font-semibold tracking-tight">
            Configuration overview
          </h2>

          <p className="mt-1 text-sm text-muted-foreground">
            Distribution of configured fee items by category and status.
          </p>
        </div>

        <div className="grid gap-8 sm:grid-cols-2">
          {/* Fee categories */}
          <div className="space-y-4">
            <h3 className="text-sm font-medium text-muted-foreground">
              Fee categories
            </h3>

            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-sm">
                  <Receipt
                    className="size-4 text-violet-600"
                    aria-hidden="true"
                  />
                  School fees
                </div>

                <span className="font-semibold tabular-nums">
                  {schoolFeeCount.toLocaleString('en-NG')}
                </span>
              </div>

              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-sm">
                  <BookOpen
                    className="size-4 text-cyan-600"
                    aria-hidden="true"
                  />
                  Study materials
                </div>

                <span className="font-semibold tabular-nums">
                  {studyMaterialCount.toLocaleString('en-NG')}
                </span>
              </div>
            </div>
          </div>

          {/* Configuration status */}
          <div className="space-y-4">
            <h3 className="text-sm font-medium text-muted-foreground">
              Configuration status
            </h3>

            {totalCount > 0 ? (
              <>
                <div
                  className="flex h-3 overflow-hidden rounded-full bg-muted"
                  role="img"
                  aria-label={`${activeCount} active configurations and ${inactiveCount} inactive configurations`}
                >
                  <div
                    className="h-full bg-emerald-500 transition-all"
                    style={{ width: `${activePercentage}%` }}
                  />

                  <div
                    className="h-full bg-amber-500 transition-all"
                    style={{ width: `${inactivePercentage}%` }}
                  />
                </div>

                <div className="flex flex-wrap justify-between gap-3 text-xs">
                  <span className="flex items-center gap-2 text-muted-foreground">
                    <span
                      className="size-2 rounded-full bg-emerald-500"
                      aria-hidden="true"
                    />
                    Active: {activeCount}
                  </span>

                  <span className="flex items-center gap-2 text-muted-foreground">
                    <span
                      className="size-2 rounded-full bg-amber-500"
                      aria-hidden="true"
                    />
                    Inactive: {inactiveCount}
                  </span>
                </div>
              </>
            ) : (
              <div className="rounded-xl border border-dashed p-5 text-center">
                <p className="text-sm font-medium">
                  No configurations yet
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Create your first fee item to see its status distribution.
                </p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Fee management */}
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">
            Manage fee items
          </h2>

          <p className="mt-1 text-sm text-muted-foreground">
            Create, update, activate or deactivate fee configurations
            and generate missing student invoices.
          </p>
        </div>

        <FeeManagement items={items} />
      </section>
    </div>
  );
}

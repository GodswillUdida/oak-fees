
'use client';

import { Menu, GraduationCap } from 'lucide-react';
import type { DashboardRole } from './dashboard-sidebar';

interface DashboardHeaderProps {
  fullName: string;
  role: DashboardRole;
  mobileOpen: boolean;
  onMenuClick: () => void;
}

const roleLabels: Record<DashboardRole, string> = {
  STUDENT: 'Student',
  ACCOUNTANT: 'Accountant',
  ADMIN: 'Administrator',
};

export function DashboardHeader({
  fullName,
  role,
  mobileOpen,
  onMenuClick,
}: DashboardHeaderProps) {
  const initials = fullName
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200/80 bg-white/95 px-4 backdrop-blur-xl sm:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onMenuClick}
          aria-label="Open navigation menu"
          aria-controls="dashboard-navigation"
          aria-expanded={mobileOpen}
          className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-600 transition hover:bg-slate-50 hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 md:hidden"
        >
          <Menu size={20} />
        </button>

        <div className="hidden items-center gap-2 text-slate-500 sm:flex">
          <GraduationCap size={19} className="text-emerald-600" />
          <span className="text-sm font-medium">
            Oak Business School
          </span>
        </div>

        <div className="sm:hidden">
          <p className="text-sm font-bold tracking-wide text-slate-900">
            OAK FEES
          </p>
          <p className="text-[10px] text-slate-500">
            {roleLabels[role]} Portal
          </p>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <div className="hidden text-right sm:block">
          <p className="max-w-44 truncate text-sm font-semibold text-slate-800">
            {fullName}
          </p>
          <p className="text-xs text-slate-500">
            {roleLabels[role]} Portal
          </p>
        </div>

        <div
          aria-label={`Signed in as ${fullName}`}
          className="flex size-9 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-xs font-bold text-emerald-700 ring-1 ring-emerald-100"
        >
          {initials}
        </div>
      </div>
    </header>
  );
}

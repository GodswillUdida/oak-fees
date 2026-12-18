
'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  GraduationCap,
  LayoutDashboard,
  Users,
  ReceiptText,
  CreditCard,
  LogOut,
  Wallet,
  ChartColumnIncreasing,
  ClipboardList,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { logoutAction } from '@/actions/auth';

export type DashboardRole = 'STUDENT' | 'ACCOUNTANT' | 'ADMIN';

export interface DashboardUser {
  fullName: string;
  role: DashboardRole;
  student?: {
    matricNo: string;
  } | null;
}

interface NavigationItem {
  label: string;
  href: string;
  icon: LucideIcon;
}

interface DashboardSidebarProps {
  user: DashboardUser;
  mobileOpen: boolean;
  onClose: () => void;
}

const navigation: Record<DashboardRole, NavigationItem[]> = {
  STUDENT: [
    { label: 'Overview', href: '/student', icon: LayoutDashboard },
    { label: 'Receipts', href: '/student/receipts', icon: ReceiptText },
    { label: 'Invoices', href: '/student/invoices', icon: CreditCard },
    { label: "Profile", href: '/student/profile', icon: Users },
  ],

  ACCOUNTANT: [
    { label: 'Overview', href: '/accountant', icon: LayoutDashboard },
    { label: 'Payments', href: '/accountant/payments', icon: CreditCard },
    { label: 'Transactions', href: '/accountant/transactions', icon: Wallet },
    { label: 'Collection Analytics', href: '/accountant/collections', icon: ChartColumnIncreasing },
    { label: 'Reconciliation', href: '/accountant/reconciliation', icon: ShieldCheck },
  ],

  ADMIN: [
    { label: 'Overview', href: '/admin', icon: LayoutDashboard },
    { label: 'Students', href: '/admin/students', icon: Users },
    { label: 'Fee Management', href: '/admin/fees', icon: Wallet },
    { label: 'Collection Analytics', href: '/admin/collections', icon: ChartColumnIncreasing },
    { label: 'Reports', href: '/admin/reports', icon: ReceiptText },
    { label: 'Reconciliation', href: '/admin/reconciliation', icon: ShieldCheck },
    { label: 'Audit Logs', href: '/admin/audit-logs', icon: ClipboardList },
  ],
};

const roleLabels: Record<DashboardRole, string> = {
  STUDENT: 'Student',
  ACCOUNTANT: 'Accountant',
  ADMIN: 'Administrator',
};

export function DashboardSidebar({
  user,
  mobileOpen,
  onClose,
}: DashboardSidebarProps) {
  const pathname = usePathname();
  const links = navigation[user.role];

  const roleBasePath = `/${user.role.toLowerCase()}`;

  function isActive(href: string) {
    if (pathname === href) return true;

    // Do not mark Overview active on unrelated nested pages.
    if (href === roleBasePath) return false;

    return pathname.startsWith(`${href}/`);
  }

  return (
    <>
      {mobileOpen && (
        <button
          type="button"
          aria-label="Close navigation menu"
          onClick={onClose}
          className="fixed inset-0 z-40 bg-slate-950/50 backdrop-blur-[2px] md:hidden"
        />
      )}

      <aside
        id="dashboard-navigation"
        aria-label="Main navigation"
        className={`fixed inset-y-0 left-0 z-50 flex w-[min(18rem,calc(100vw-3rem))] flex-col border-r border-white/10 bg-[#101D2D] text-white shadow-2xl transition-transform duration-300 ease-out md:w-72 md:translate-x-0 md:shadow-none ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand */}
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-white/8 px-6">
          <Link
            href={roleBasePath}
            onClick={onClose}
            className="flex items-center gap-3 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
          >
            <div className="flex size-10 items-center justify-center rounded-xl bg-emerald-400/10 text-emerald-400">
              <GraduationCap size={25} strokeWidth={2.2} />
            </div>

            <div>
              <p className="text-sm font-bold tracking-[0.16em] text-white">
                OAK FEES
              </p>
              <p className="mt-0.5 text-[10px] font-medium tracking-wider text-slate-400">
                BUSINESS SCHOOL
              </p>
            </div>
          </Link>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation"
            className="rounded-lg p-2 text-slate-400 transition hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 md:hidden"
          >
            <X size={20} />
          </button>
        </div>

        {/* User profile */}
        <div className="border-b border-white/8 p-5">
          <div className="flex items-center gap-3 rounded-xl bg-white/5 p-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-emerald-400/15 text-sm font-bold text-emerald-300">
              {user.fullName
                .split(/\s+/)
                .slice(0, 2)
                .map((part) => part[0])
                .join('')
                .toUpperCase()}
            </div>

            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-white">
                {user.fullName}
              </p>

              <p className="mt-1 text-xs text-slate-400">
                {roleLabels[user.role]}
              </p>

              {user.student?.matricNo && (
                <p className="mt-1 truncate text-[11px] text-slate-500">
                  {user.student.matricNo}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 space-y-1 overflow-y-auto px-4 py-6">
          <p className="mb-3 px-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">
            Workspace
          </p>

          {links.map(({ label, href, icon: Icon }) => {
            const active = isActive(href);

            return (
              <Link
                key={href}
                href={href}
                onClick={onClose}
                aria-current={active ? 'page' : undefined}
                className={`group relative flex items-center gap-3 rounded-xl px-3 py-3 text-[13px] font-medium outline-none transition-all duration-200 focus-visible:ring-2 focus-visible:ring-emerald-400 ${
                  active
                    ? 'bg-emerald-400/10 text-emerald-300'
                    : 'text-slate-400 hover:bg-white/6 hover:text-white'
                }`}
              >
                {active && (
                  <span className="absolute inset-y-2 left-0 w-1 rounded-r-full bg-emerald-400" />
                )}

                <Icon
                  size={19}
                  strokeWidth={active ? 2.3 : 1.8}
                  className="shrink-0"
                />

                <span>{label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Logout */}
        <div className="shrink-0 border-t border-white/8 p-4">
          <form action={logoutAction}>
            <button
              type="submit"
              className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-slate-400 outline-none transition hover:bg-red-500/10 hover:text-red-300 focus-visible:ring-2 focus-visible:ring-red-400"
            >
              <LogOut size={19} />
              Sign out
            </button>
          </form>

          <p className="mt-4 text-center text-[10px] text-slate-600">
            Oak Business School · Oak Fees
          </p>
        </div>
      </aside>
    </>
  );
}

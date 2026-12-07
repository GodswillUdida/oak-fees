import Link from "next/link";
import {
  GraduationCap,
  LayoutDashboard,
  Users,
  ReceiptText,
  CreditCard,
  LogOut,
  Wallet,
  ClipboardList,
  ShieldCheck,
} from "lucide-react";
import { requireSession } from "@/lib/auth";
import { logoutAction } from "@/actions/auth";

const navigation = {
  STUDENT: [
    { label: "Overview", href: "/student", icon: LayoutDashboard },
    { label: "Receipts", href: "/student/receipts", icon: ReceiptText },
  ],
  ACCOUNTANT: [
    { label: "Overview", href: "/accountant", icon: LayoutDashboard },
    { label: "Payments", href: "/accountant/payments", icon: CreditCard },
    { label: "Transactions", href: "/accountant/transactions", icon: Wallet },
    // {label: "Reports", href: "/accountant/reports", icon: ReceiptText },
  ],
  ADMIN: [
  { label: "Overview", href: "/admin", icon: LayoutDashboard },
  { label: "Students", href: "/admin/students", icon: Users },
  { label: "Fee Management", href: "/admin/fees", icon: Wallet },
  { label: "Reports", href: "/admin/reports", icon: ReceiptText },
  { label: "Reconciliation", href: "/admin/reconciliation", icon: ShieldCheck },
  { label: "Audit Logs", href: "/admin/audit-logs", icon: ClipboardList }
],
};

const roleLabels = {
  STUDENT: "Student",
  ACCOUNTANT: "Accountant",
  ADMIN: "Administrator",
};

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireSession();
  const links = navigation[user.role];

  return (
    <div className="min-h-screen bg-slate-50 md:flex">
      <aside className="flex w-full flex-col bg-slate-950 text-white md:fixed md:inset-y-0 md:w-64">
        <div className="flex h-16 items-center gap-3 border-b border-white/10 px-6">
          <GraduationCap size={28} className="text-emerald-400" />
          <span className="font-bold tracking-wide">OAK FEES</span>
        </div>

        <div className="border-b border-white/10 px-6 py-5">
          <p className="text-sm font-semibold">{user.fullName}</p>
          <p className="mt-1 text-xs text-slate-400">{roleLabels[user.role]}</p>
          {user.student && (
            <p className="mt-1 text-xs text-slate-400">
              {user.student.matricNo}
            </p>
          )}
        </div>

        <nav className="flex-1 space-y-1 p-4">
          {links.map(({ label, href, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className="flex items-center gap-3 rounded-lg px-4 py-3 text-sm text-slate-300 transition hover:bg-white/10 hover:text-white"
            >
              <Icon size={18} />
              {label}
            </Link>
          ))}
        </nav>
        <form action={logoutAction} className="border-t border-white/10 p-4">
          <button
            type="submit"
            className="flex w-full items-center gap-3 rounded-lg px-4 py-3 text-sm text-slate-300 transition hover:bg-red-500/60 bg-red-500/40 cursor-pointer ease-in-out duration-300"
          >
            <LogOut size={18} />
            Sign out
          </button>
        </form>
      </aside>

      <div className="min-w-0 flex-1 md:ml-64">
        <header className="flex h-16 items-center justify-between border-b border-slate-200 bg-white px-6">
          <p className="text-sm font-medium text-slate-600">
            Oak Business School
          </p>
          <span className="text-xs text-slate-500">
            {roleLabels[user.role]} Portal
          </span>
        </header>

        <main className="p-5 sm:p-8">{children}</main>
      </div>
    </div>
  );
}

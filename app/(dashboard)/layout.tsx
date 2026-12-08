import { requireSession } from "@/lib/auth";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { Metadata } from "next";

export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false,
    googleBot: {
      index: false,
      follow: false,
    },
  },
};

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireSession();

  return (
    <DashboardShell
      user={{
        fullName: user.fullName,
        role: user.role,
        student: user.student ? { matricNo: user.student.matricNo } : null,
      }}
    >
      {children}
    </DashboardShell>
  );
}

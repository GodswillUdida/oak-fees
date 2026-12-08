
'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { DashboardSidebar, type DashboardUser } from './dashboard-sidebar';
import { DashboardHeader } from './dashboard-header';

interface DashboardShellProps {
  user: DashboardUser;
  children: ReactNode;
}

export function DashboardShell({
  user,
  children,
}: DashboardShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  function closeMobileMenu() {
    setMobileOpen(false);
  }

  useEffect(() => {
    if (!mobileOpen) return;

    const previousOverflow = document.body.style.overflow;

    document.body.style.overflow = 'hidden';

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setMobileOpen(false);
      }
    }

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [mobileOpen]);

  return (
    <div className="min-h-screen bg-[#F6F8FB]">
      <DashboardSidebar
        user={user}
        mobileOpen={mobileOpen}
        onClose={closeMobileMenu}
      />

      <div className="min-h-screen min-w-0 md:pl-72">
        <DashboardHeader
          fullName={user.fullName}
          role={user.role}
          mobileOpen={mobileOpen}
          onMenuClick={() => setMobileOpen(true)}
        />

        <main className="mx-auto w-full max-w-[1600px] p-4 sm:p-6 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}

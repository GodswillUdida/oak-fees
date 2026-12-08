import Link from "next/link";
import {
  ArrowRight,
  FileQuestion,
  Home,
  LayoutDashboard,
  Search,
  ShieldCheck,
} from "lucide-react";

export default function NotFoundPage() {
  return (
    <main className="relative flex min-h-screen flex-col overflow-hidden bg-[#f8fafc] text-slate-900">
      {/* Background decoration */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div className="absolute -right-32 -top-40 size-[420px] rounded-full bg-slate-200/40 blur-3xl" />
        <div className="absolute -bottom-48 -left-32 size-[420px] rounded-full bg-blue-100/30 blur-3xl" />

        <div
          className="absolute inset-0 opacity-[0.025]"
          style={{
            backgroundImage: "radial-gradient(#0f172a 1px, transparent 1px)",
            backgroundSize: "24px 24px",
          }}
        />
      </div>

      {/* Header */}
      <header className="relative z-10 border-b border-slate-200/80 bg-white/75 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-5 sm:px-8">
          <Link
            href="/"
            className="flex items-center gap-3 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2"
          >
            <div className="flex size-9 items-center justify-center rounded-xl bg-slate-950 text-white shadow-sm">
              <ShieldCheck className="size-5" />
            </div>

            <div>
              <p className="text-sm font-bold tracking-tight text-slate-950">
                Oak Business School
              </p>
              <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-slate-400">
                Fee Management System
              </p>
            </div>
          </Link>

          <span className="hidden rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-500 sm:inline-flex">
            Page unavailable
          </span>
        </div>
      </header>

      {/* Main content */}
      <div className="relative z-10 flex flex-1 items-center justify-center px-5 py-16 sm:px-8">
        <div className="w-full max-w-2xl">
          <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-[0_20px_70px_-30px_rgba(15,23,42,0.18)]">
            <div className="px-6 py-12 sm:px-12 sm:py-16">
              {/* Illustration */}
              <div className="relative mx-auto flex size-28 items-center justify-center">
                <div className="absolute inset-0 rounded-[2rem] border border-slate-200 bg-slate-50" />

                <div className="absolute -right-2 -top-2 flex size-9 items-center justify-center rounded-full border-4 border-white bg-slate-950 text-white shadow-sm">
                  <Search className="size-4" />
                </div>

                <div className="relative flex size-16 items-center justify-center rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
                  <FileQuestion className="size-8 text-slate-700" />
                </div>
              </div>

              {/* Error message */}
              <div className="mt-8 text-center">
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-slate-400">
                  Error 404 · Page unavailable
                </p>

                <h1 className="mt-4 text-7xl font-black tracking-tighter text-slate-950 sm:text-8xl">
                  404
                </h1>

                <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                  This page took a wrong turn.
                </h2>

                <p className="mx-auto mt-4 max-w-md text-sm leading-7 text-slate-500 sm:text-base">
                  We couldn&apos;t find the page you&apos;re looking for. It may
                  have been moved, deleted, or the address might be incorrect.
                </p>
              </div>

              {/* Recovery actions */}
              <div className="mx-auto mt-9 flex max-w-md flex-col gap-3 sm:flex-row">
                <Link
                  href="/"
                  className="group inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-slate-950 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2"
                >
                  <Home className="size-4" />
                  Go to homepage
                  <ArrowRight className="ml-auto size-4 opacity-60 transition-transform group-hover:translate-x-1" />
                </Link>

                {/* <Link
                  href="/"
                  className="inline-flex h-11 items-center justify-center rounded-lg bg-slate-900 px-5 text-sm font-medium text-white transition hover:bg-slate-700"
                >
                  Back to homepage
                </Link> */}
              </div>

              {/* Helpful navigation */}
              <div className="mx-auto mt-10 max-w-md border-t border-slate-100 pt-7">
                <p className="mb-4 text-center text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Looking for your workspace?
                </p>

                <Link
                  href="/login"
                  className="flex items-center justify-between rounded-xl border border-slate-200 p-4 transition hover:border-slate-300 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex size-10 items-center justify-center rounded-xl bg-slate-100">
                      <LayoutDashboard className="size-5 text-slate-600" />
                    </div>

                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        Access your account
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        Sign in to your school workspace
                      </p>
                    </div>
                  </div>

                  <ArrowRight className="size-4 text-slate-400" />
                </Link>
              </div>
            </div>
          </section>

          {/* Footer */}
          <footer className="mt-6 text-center">
            <p className="text-xs text-slate-400">
              © 2026 - Oak Business School. All rights reserved.
            </p>
          </footer>
        </div>
      </div>
    </main>
  );
}

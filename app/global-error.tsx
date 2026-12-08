
"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Copy,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  LifeBuoy,
} from "lucide-react";

export default function GlobalErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const [isRetrying, setIsRetrying] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    console.error("[GLOBAL_APPLICATION_ERROR]", {
      message: error.message,
      digest: error.digest,
      stack: error.stack,
    });
  }, [error]);

  function handleRetry() {
    if (isRetrying) return;

    setIsRetrying(true);

    try {
      reset();
    } finally {
      window.setTimeout(() => setIsRetrying(false), 1500);
    }
  }

  async function copyReference() {
    if (!error.digest) return;

    try {
      await navigator.clipboard.writeText(error.digest);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <html lang="en">
      <body className="min-h-screen bg-[#f8fafc] font-sans text-slate-900 antialiased">
        <main className="relative flex min-h-screen flex-col overflow-hidden">
          {/* Background */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-hidden"
          >
            <div className="absolute -right-32 -top-40 size-105 rounded-full bg-slate-200/40 blur-3xl" />
            <div className="absolute -bottom-48 -left-32 size-105 rounded-full bg-amber-100/40 blur-3xl" />

            <div
              className="absolute inset-0 opacity-[0.025]"
              style={{
                backgroundImage:
                  "radial-gradient(#0f172a 1px, transparent 1px)",
                backgroundSize: "24px 24px",
              }}
            />
          </div>

          {/* Minimal header: no application layout dependencies */}
          <header className="relative z-10 border-b border-slate-200/80 bg-white/75 backdrop-blur-xl">
            <div className="mx-auto flex h-16 max-w-7xl items-center px-5 sm:px-8">
              <div className="flex items-center gap-3">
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
              </div>
            </div>
          </header>

          {/* Recovery screen */}
          <div className="relative z-10 flex flex-1 items-center justify-center px-5 py-14 sm:px-8">
            <div className="w-full max-w-2xl">
              <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-[0_20px_70px_-30px_rgba(15,23,42,0.18)]">
                {/* Warning banner */}
                <div className="flex items-center gap-2 border-b border-amber-100 bg-amber-50/70 px-6 py-3.5 sm:px-10">
                  <AlertTriangle className="size-4 text-amber-600" />
                  <span className="text-xs font-semibold tracking-wide text-amber-800">
                    CRITICAL APPLICATION ERROR
                  </span>
                </div>

                <div className="px-6 py-10 sm:px-10 sm:py-12">
                  {/* Illustration */}
                  <div className="relative mx-auto mb-8 flex size-28 items-center justify-center">
                    <div className="absolute inset-0 rounded-[2rem] border border-amber-200 bg-amber-50" />

                    <div className="absolute -right-2 -top-2 flex size-9 items-center justify-center rounded-full border-4 border-white bg-slate-950 text-white shadow-sm">
                      <ShieldAlert className="size-4" />
                    </div>

                    <div className="relative flex size-16 items-center justify-center rounded-2xl bg-white shadow-sm ring-1 ring-amber-100">
                      <AlertTriangle className="size-8 text-amber-600" />
                    </div>
                  </div>

                  {/* Message */}
                  <div className="mx-auto max-w-lg text-center">
                    <p className="text-xs font-bold uppercase tracking-[0.2em] text-slate-400">
                      System recovery required
                    </p>

                    <h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">
                      We&apos;ve encountered a system error.
                    </h1>

                    <p className="mx-auto mt-4 max-w-md text-sm leading-7 text-slate-500 sm:text-base">
                      An unexpected problem prevented the application from
                      loading correctly. Your account information remains
                      protected. You can attempt to recover the application
                      below.
                    </p>
                  </div>

                  {/* Retry */}
                  <div className="mx-auto mt-9 max-w-md">
                    <button
                      type="button"
                      onClick={handleRetry}
                      disabled={isRetrying}
                      className="group inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-slate-950 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-70"
                    >
                      <RefreshCw
                        className={`size-4 ${
                          isRetrying
                            ? "animate-spin"
                            : "transition-transform group-hover:rotate-45"
                        }`}
                      />
                      {isRetrying ? "Recovering application..." : "Try again"}
                      {!isRetrying && (
                        <ArrowRight className="ml-auto size-4 opacity-60 transition-transform group-hover:translate-x-1" />
                      )}
                    </button>
                  </div>

                  {/* Diagnostic reference */}
                  {error.digest && (
                    <div className="mx-auto mt-9 max-w-md rounded-xl border border-slate-200 bg-slate-50 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
                            Diagnostic reference
                          </p>
                          <p className="mt-1 break-all font-mono text-xs font-medium text-slate-600">
                            {error.digest}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={copyReference}
                          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
                          aria-label="Copy diagnostic reference"
                        >
                          {copied ? (
                            <>
                              <Check className="size-3.5 text-emerald-600" />
                              Copied
                            </>
                          ) : (
                            <>
                              <Copy className="size-3.5" />
                              Copy
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Support */}
                  <div className="mt-8 flex items-start justify-center gap-2 text-center">
                    <LifeBuoy className="mt-0.5 size-4 shrink-0 text-slate-400" />
                    <p className="max-w-sm text-xs leading-5 text-slate-400">
                      If recovery fails, contact your system administrator
                      with the diagnostic reference so the issue can be
                      investigated.
                    </p>
                  </div>
                </div>
              </section>

              <footer className="mt-6 text-center">
                <p className="text-xs text-slate-400">
                  © {new Date().getFullYear()} Oak Business School. All rights
                  reserved.
                </p>
              </footer>
            </div>
          </div>
        </main>
      </body>
    </html>
  );
}

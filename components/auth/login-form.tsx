
"use client";

import { useActionState, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  CreditCard,
  Eye,
  EyeOff,
  GraduationCap,
  LockKeyhole,
  LoaderCircle,
  Mail,
  ReceiptText,
  ShieldCheck,
  UserRound,
} from "lucide-react";

import { loginAction, type LoginState } from "@/actions/auth";

const initialState: LoginState = {};

type LoginType = "student" | "staff";

export function LoginForm() {
  const [loginType, setLoginType] = useState<LoginType>("student");
  const [showPassword, setShowPassword] = useState(false);

  const [state, formAction, isPending] = useActionState(
    loginAction,
    initialState
  );

  function changeLoginType(type: LoginType) {
    setLoginType(type);
    setShowPassword(false);
  }

  return (
    <main className="relative min-h-dvh overflow-x-hidden bg-background lg:h-dvh lg:min-h-0 lg:overflow-hidden">
      {/* Animated desktop background */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 hidden overflow-hidden lg:block"
      >
        <div className="login-orb login-orb-one absolute -left-32 -top-32 size-96 rounded-full bg-emerald-400/10 blur-3xl" />
        <div className="login-orb login-orb-two absolute bottom-[-10rem] left-40 size-96 rounded-full bg-blue-400/10 blur-3xl" />
      </div>

      {/* Slanted institutional panel */}
      <section className="login-brand-panel relative isolate flex min-h-[260px] flex-col justify-between overflow-hidden bg-[#101d32] px-6 py-7 text-white sm:px-10 sm:py-9 lg:absolute lg:inset-y-0 lg:left-0 lg:z-10 lg:h-full lg:w-[56%] lg:min-h-0 lg:px-12 lg:py-8 xl:px-20">
        {/* Animated gradient decoration */}
        <div
          aria-hidden="true"
          className="login-gradient pointer-events-none absolute inset-0 opacity-80"
        />

        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-20 top-20 size-72 rounded-full border border-white/5"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-10 top-32 size-52 rounded-full border border-white/5"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-40 -left-20 size-96 rounded-full bg-emerald-400/10 blur-3xl"
        />

        {/* Brand */}
        <div className="relative z-10 flex items-center gap-3 animate-login-enter">
          <div className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/10 shadow-lg backdrop-blur">
            <GraduationCap className="size-6 text-emerald-400" />
          </div>

          <div>
            <p className="font-heading text-base font-semibold tracking-tight">
              Oak Business School
            </p>
            <p className="mt-0.5 text-xs text-slate-400">
              Academic & Financial Services
            </p>
          </div>
        </div>

        {/* Main branding content */}
        <div className="relative z-10 my-9 max-w-xl animate-login-enter animation-delay-150 lg:my-auto lg:py-8">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-3 py-1.5 text-xs font-medium text-emerald-300">
            <span className="relative flex size-2">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-50" />
              <span className="relative inline-flex size-2 rounded-full bg-emerald-400" />
            </span>
            Official School Portal
          </div>

          <h1 className="max-w-lg text-3xl font-bold leading-tight tracking-tight text-white sm:text-4xl lg:text-[clamp(2.2rem,3.5vw,3.5rem)] lg:leading-[1.12]">
            Manage your academic finances with confidence.
          </h1>

          <p className="mt-4 max-w-md text-sm leading-6 text-slate-300 sm:text-base">
            A secure and convenient platform for managing school fees,
            tracking payments, accessing invoices and retrieving official
            payment receipts.
          </p>

          {/* Platform features */}
          <div className="mt-7 hidden space-y-4 sm:block">
            <div className="flex items-center gap-3">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-white/10">
                <ShieldCheck className="size-[18px] text-emerald-400" />
              </div>
              <div>
                <p className="text-sm font-semibold text-white">
                  Secure account access
                </p>
                <p className="text-xs text-slate-400">
                  Protected student and staff accounts
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-white/10">
                <CreditCard className="size-[18px] text-emerald-400" />
              </div>
              <div>
                <p className="text-sm font-semibold text-white">
                  Convenient fee payments
                </p>
                <p className="text-xs text-slate-400">
                  Manage payments and outstanding balances
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-white/10">
                <ReceiptText className="size-[18px] text-emerald-400" />
              </div>
              <div>
                <p className="text-sm font-semibold text-white">
                  Accessible payment records
                </p>
                <p className="text-xs text-slate-400">
                  View invoices and official receipts
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Branding footer */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
          <p className="text-xs text-slate-400">
            © 2026 Oak Business School
          </p>

          <div className="flex items-center gap-2 text-xs text-slate-400">
            <ShieldCheck className="size-4 text-emerald-400" />
            Secure portal
          </div>
        </div>
      </section>

      {/* Login panel */}
      <section className="relative z-20 flex min-h-[calc(100dvh-260px)] items-center justify-center px-5 py-9 sm:px-8 lg:ml-auto lg:h-full lg:min-h-0 lg:w-1/2 lg:px-8 lg:py-5 xl:px-12">
        <div className="w-full max-w-[420px] animate-login-enter animation-delay-150">
          {/* Mobile brand */}
          <div className="mb-7 flex items-center gap-2 lg:hidden">
            <div className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <GraduationCap className="size-5" />
            </div>
            <span className="font-heading text-sm font-semibold text-foreground">
              Oak Fees
            </span>
          </div>

          <div className="mb-5">
            <div className="mb-4 flex size-11 items-center justify-center rounded-xl border border-border bg-muted text-foreground">
              <LockKeyhole className="size-5" />
            </div>

            <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Welcome back
            </h2>

            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Sign in to continue to the Oak Business School portal.
            </p>
          </div>

          {/* Login card */}
          <div className="rounded-2xl border border-border bg-card p-5 shadow-[0_12px_45px_-20px_rgba(15,23,42,0.2)] sm:p-6">
            <div className="mb-5">
              <p className="mb-3 text-sm font-semibold text-card-foreground">
                Select your account type
              </p>

              <div
                role="group"
                aria-label="Account type"
                className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1"
              >
                <button
                  type="button"
                  aria-pressed={loginType === "student"}
                  onClick={() => changeLoginType("student")}
                  className={`flex h-10 items-center justify-center gap-2 rounded-lg text-sm font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                    loginType === "student"
                      ? "bg-card text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <GraduationCap className="size-4" />
                  Student
                </button>

                <button
                  type="button"
                  aria-pressed={loginType === "staff"}
                  onClick={() => changeLoginType("staff")}
                  className={`flex h-10 items-center justify-center gap-2 rounded-lg text-sm font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                    loginType === "staff"
                      ? "bg-card text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <ShieldCheck className="size-4" />
                  Staff
                </button>
              </div>
            </div>

            <form action={formAction} className="space-y-4">
              <input type="hidden" name="loginType" value={loginType} />

              {/* Identifier */}
              <div className="space-y-2">
                <label
                  htmlFor="identifier"
                  className="text-sm font-medium text-card-foreground"
                >
                  {loginType === "student"
                    ? "Matriculation number"
                    : "Work email address"}
                </label>

                <div className="relative">
                  {loginType === "student" ? (
                    <UserRound
                      aria-hidden="true"
                      className="absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-muted-foreground"
                    />
                  ) : (
                    <Mail
                      aria-hidden="true"
                      className="absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-muted-foreground"
                    />
                  )}

                  <input
                    key={loginType}
                    id="identifier"
                    name="identifier"
                    type={loginType === "student" ? "text" : "email"}
                    autoComplete={
                      loginType === "student" ? "username" : "email"
                    }
                    placeholder={
                      loginType === "student"
                        ? "OBS/ND/24/COM/001"
                        : "name@oakfees.test"
                    }
                    required
                    maxLength={100}
                    spellCheck={false}
                    autoCapitalize="none"
                    className="h-11 w-full rounded-xl border border-input bg-background pl-11 pr-4 text-sm text-foreground outline-none transition placeholder:text-muted-foreground/70 hover:border-ring/50 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/20"
                  />
                </div>

                <p className="text-xs text-muted-foreground">
                  {loginType === "student"
                    ? "Enter the matriculation number issued by the school."
                    : "Use your registered school staff email address."}
                </p>
              </div>

              {/* Password */}
              <div className="space-y-2">
                <label
                  htmlFor="password"
                  className="text-sm font-medium text-card-foreground"
                >
                  Password
                </label>

                <div className="relative">
                  <LockKeyhole
                    aria-hidden="true"
                    className="absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-muted-foreground"
                  />

                  <input
                    id="password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    required
                    maxLength={128}
                    className="h-11 w-full rounded-xl border border-input bg-background pl-11 pr-12 text-sm text-foreground outline-none transition placeholder:text-muted-foreground/70 hover:border-ring/50 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/20"
                  />

                  <button
                    type="button"
                    onClick={() => setShowPassword((current) => !current)}
                    aria-label={
                      showPassword ? "Hide password" : "Show password"
                    }
                    aria-pressed={showPassword}
                    className="absolute right-3 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {showPassword ? (
                      <EyeOff className="size-[18px]" />
                    ) : (
                      <Eye className="size-[18px]" />
                    )}
                  </button>
                </div>
              </div>

              {/* Authentication error */}
              {state.error && (
                <div
                  role="alert"
                  aria-live="assertive"
                  className="flex items-start gap-2.5 rounded-xl border border-destructive/25 bg-destructive/10 px-3.5 py-3 text-sm text-destructive"
                >
                  <ShieldCheck className="mt-0.5 size-4 shrink-0" />
                  <p className="leading-5">{state.error}</p>
                </div>
              )}

              {/* Submit */}
              <button
                type="submit"
                disabled={isPending}
                className="group flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-sm transition hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isPending ? (
                  <>
                    <LoaderCircle className="size-4 animate-spin" />
                    Signing you in...
                  </>
                ) : (
                  <>
                    Sign in to your account
                    <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
                  </>
                )}
              </button>
            </form>

            <div className="mt-5 flex items-start gap-2.5 border-t border-border pt-4">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <p className="text-xs leading-5 text-muted-foreground">
                Your account is protected. Never share your password or
                login credentials with anyone.
              </p>
            </div>
          </div>

          {/* Support */}
          <div className="mt-5 text-center">
            <p className="text-sm text-muted-foreground">
              Having trouble accessing your account?
            </p>
            <p className="mt-1 text-sm font-medium text-foreground">
              Contact the school administrator for assistance.
            </p>
          </div>

          <p className="mt-5 text-center text-xs text-muted-foreground">
            Oak Business School · Fee Payment & Bursary Management
          </p>
        </div>
      </section>
    </main>
  );
}

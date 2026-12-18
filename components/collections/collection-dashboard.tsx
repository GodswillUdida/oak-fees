import Link from "next/link";
import { ArrowLeft, ArrowRight, Download, Filter, Users, Wallet } from "lucide-react";
import { getCollectionDashboard, type CollectionFilters } from "@/lib/collection-dashboard";

const currency = new Intl.NumberFormat("en-NG", {
  style: "currency",
  currency: "NGN",
  maximumFractionDigits: 2,
});

const inputClass =
  "h-11 w-full rounded-lg border bg-background px-3 text-sm outline-none transition focus-visible:ring-2 focus-visible:ring-ring";

function formatNaira(value: number) {
  return currency.format(value);
}

function StatCard({
  label,
  value,
  note,
  tone = "default",
}: {
  label: string;
  value: string;
  note: string;
  tone?: "default" | "success" | "warning" | "danger";
}) {
  const toneClass = {
    default: "text-foreground",
    success: "text-emerald-700 dark:text-emerald-400",
    warning: "text-amber-700 dark:text-amber-400",
    danger: "text-rose-700 dark:text-rose-400",
  }[tone];

  return (
    <article className="rounded-2xl border bg-card p-5 shadow-sm">
      <p className="text-sm font-medium text-muted-foreground">{label}</p>
      <p className={`mt-3 break-words text-2xl font-bold tracking-tight tabular-nums sm:text-3xl ${toneClass}`}>
        {value}
      </p>
      <p className="mt-2 text-xs text-muted-foreground">{note}</p>
    </article>
  );
}

function statusLabel(status: string) {
  switch (status) {
    case "PAID": return "Fully paid";
    case "PARTIAL": return "Partially paid";
    case "UNPAID": return "Unpaid";
    default: return "No invoice";
  }
}

function statusClass(status: string) {
  switch (status) {
    case "PAID": return "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300";
    case "PARTIAL": return "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300";
    case "UNPAID": return "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300";
    default: return "bg-muted text-muted-foreground";
  }
}

function buildHref(
  basePath: string,
  filters: CollectionFilters,
  overrides: Record<string, string | undefined>,
) {
  const params = new URLSearchParams();
  const values: Record<string, string | undefined> = {
    session: filters.session,
    semester: filters.semester,
    department: filters.department,
    level: filters.level,
    status: filters.status,
    q: filters.q,
    page: filters.page,
    ...overrides,
  };

  for (const [key, value] of Object.entries(values)) {
    if (value) params.set(key, value);
  }

  const query = params.toString();
  return query ? `${basePath}?${query}` : basePath;
}

export async function CollectionDashboard({
  role,
  searchParams,
}: {
  role: "ADMIN" | "ACCOUNTANT";
  searchParams: CollectionFilters;
}) {
  const data = await getCollectionDashboard(searchParams);
  const basePath = role === "ADMIN" ? "/admin/collections" : "/accountant/collections";
  const selectedFilters = {
    ...searchParams,
    ...data.filters,
  };
  const collectionRate = data.totals.billed > 0
    ? (data.totals.paid / data.totals.billed) * 100
    : 0;

  const levelByDepartment = data.population.levels;

  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-8 pb-10">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-medium text-muted-foreground">
            {role === "ADMIN" ? "Administration" : "Bursary workspace"} / Analytics
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
            Fee collection & student analytics
          </h1>
          <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
            Department-level fee performance, student population and individual payment status.
          </p>
        </div>
        <Link
          href={role === "ADMIN" ? "/admin/reports" : "/accountant/transactions"}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border bg-background px-4 text-sm font-medium transition-colors hover:bg-muted"
        >
          <Download className="size-4" />
          {role === "ADMIN" ? "Financial reports" : "Transactions"}
        </Link>
      </header>

      <section className="rounded-2xl border bg-card p-5 shadow-sm sm:p-6">
        <div className="mb-5 flex items-center gap-3">
          <div className="rounded-xl bg-primary/10 p-2.5 text-primary">
            <Filter className="size-5" />
          </div>
          <div>
            <h2 className="font-semibold">Reporting filters</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Defaults to the latest academic session. Student population counts are all-time registered records.
            </p>
          </div>
        </div>
        <form action={basePath} method="GET" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
          <div className="space-y-2 lg:col-span-2">
            <label htmlFor="session" className="text-sm font-medium">Academic session</label>
            <select id="session" name="session" defaultValue={data.filters.session ?? "ALL"} className={inputClass}>
              <option value="ALL">All sessions</option>
              {data.availableSessions.map((session) => <option key={session} value={session}>{session}</option>)}
            </select>
          </div>
          <div className="space-y-2">
            <label htmlFor="semester" className="text-sm font-medium">Semester</label>
            <select id="semester" name="semester" defaultValue={data.filters.semester ?? ""} className={inputClass}>
              <option value="">All semesters</option>
              <option value="FIRST">First semester</option>
              <option value="SECOND">Second semester</option>
            </select>
          </div>
          <div className="space-y-2">
            <label htmlFor="department" className="text-sm font-medium">Department</label>
            <select id="department" name="department" defaultValue={data.filters.department ?? ""} className={inputClass}>
              <option value="">All departments</option>
              <option value="COM">Computer Science</option>
              <option value="BUS">Business Administration</option>
              <option value="ACC">Accountancy</option>
              <option value="MKT">Marketing</option>
            </select>
          </div>
          <div className="space-y-2">
            <label htmlFor="level" className="text-sm font-medium">Level</label>
            <select id="level" name="level" defaultValue={data.filters.level ?? ""} className={inputClass}>
              <option value="">All levels</option>
              <option value="ND1">ND1</option>
              <option value="ND2">ND2</option>
              <option value="HND1">HND1</option>
              <option value="HND2">HND2</option>
            </select>
          </div>
          <div className="flex items-end gap-2">
            <button type="submit" className="h-11 flex-1 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground transition hover:bg-primary/90">
              Apply filters
            </button>
            <Link href={basePath} className="inline-flex h-11 items-center justify-center rounded-lg border px-3 text-sm hover:bg-muted" aria-label="Clear filters">
              Clear
            </Link>
          </div>
        </form>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Registered students" value={data.population.total.toLocaleString("en-NG")} note="All student accounts, including those without invoices" />
        <StatCard label="Total billed" value={formatNaira(data.totals.billed)} note={`${data.totals.invoices.toLocaleString("en-NG")} invoices in the selected scope`} />
        <StatCard label="Confirmed amount paid" value={formatNaira(data.totals.paid)} note={`${collectionRate.toFixed(1)}% of billed fees allocated`} tone="success" />
        <StatCard label="Outstanding balance" value={formatNaira(data.totals.outstanding)} note="Billed less confirmed invoice payments" tone="danger" />
      </section>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Fully paid students" value={data.statusSummary.PAID.toLocaleString("en-NG")} note="All invoices in scope are settled" tone="success" />
        <StatCard label="Partially paid students" value={data.statusSummary.PARTIAL.toLocaleString("en-NG")} note="At least one confirmed payment, with balance remaining" tone="warning" />
        <StatCard label="Unpaid students" value={data.statusSummary.UNPAID.toLocaleString("en-NG")} note="Invoices exist but no confirmed amount is allocated" tone="danger" />
        <StatCard label="Students without invoices" value={data.statusSummary.NO_INVOICES.toLocaleString("en-NG")} note="Registered students not billed in this scope" />
      </section>

      <section className="rounded-2xl border bg-card p-5 shadow-sm sm:p-6">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-semibold tracking-tight">Departmental collection performance</h2>
            <p className="mt-1 text-sm text-muted-foreground">Compare student population, billed fees, confirmed payments and outstanding balances.</p>
          </div>
          <span className="text-xs text-muted-foreground">{data.filters.session === "ALL" ? "All sessions" : data.filters.session}{data.filters.semester ? ` · ${data.filters.semester} semester` : ""}</span>
        </div>
        {data.departments.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">No student records match these filters.</p>
        ) : (
          <div className="mt-5 grid gap-4 xl:grid-cols-2">
            {data.departments.map((item) => (
              <article key={item.code} className="rounded-xl border p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="font-semibold">{item.name}</h3>
                    <p className="mt-1 text-xs text-muted-foreground">{item.studentCount.toLocaleString("en-NG")} registered students · {item.invoiceCount.toLocaleString("en-NG")} invoices</p>
                  </div>
                  <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">{item.collectionRate.toFixed(1)}% collected</span>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-4">
                  <div><p className="text-xs text-muted-foreground">Total billed</p><p className="mt-1 font-semibold tabular-nums">{formatNaira(item.billed)}</p></div>
                  <div><p className="text-xs text-muted-foreground">Confirmed paid</p><p className="mt-1 font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">{formatNaira(item.paid)}</p></div>
                  <div><p className="text-xs text-muted-foreground">Outstanding</p><p className="mt-1 font-semibold text-rose-700 dark:text-rose-400 tabular-nums">{formatNaira(item.outstanding)}</p></div>
                  <div><p className="text-xs text-muted-foreground">Students per scope</p><p className="mt-1 font-semibold tabular-nums">{item.studentCount.toLocaleString("en-NG")}</p></div>
                </div>
                <div className="mt-4 h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label={`${item.name} collection rate`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(item.collectionRate)}>
                  <div className="h-full rounded-full bg-emerald-600" style={{ width: `${item.collectionRate}%` }} />
                </div>
                <Link
                  href={buildHref(basePath, selectedFilters, { department: item.code, status: "ALL", page: "1" })}
                  className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline"
                >
                  View department students <ArrowRight className="size-4" />
                </Link>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="overflow-hidden rounded-2xl border bg-card shadow-sm">
        <div className="border-b p-5 sm:p-6">
          <h2 className="font-semibold tracking-tight">Collection by department and level</h2>
          <p className="mt-1 text-sm text-muted-foreground">Financial collection details for each ND and HND level.</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[850px] text-sm">
            <thead className="bg-muted/40 text-left text-muted-foreground">
              <tr>
                <th className="px-5 py-3 font-medium">Department</th>
                <th className="px-5 py-3 font-medium">Level</th>
                <th className="px-5 py-3 text-right font-medium">Students</th>
                <th className="px-5 py-3 text-right font-medium">Billed</th>
                <th className="px-5 py-3 text-right font-medium">Paid</th>
                <th className="px-5 py-3 text-right font-medium">Outstanding</th>
                <th className="px-5 py-3 text-right font-medium">Collection</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {data.levelCollections.length === 0 ? (
                <tr><td colSpan={7} className="px-5 py-8 text-center text-muted-foreground">No collection records for this selection.</td></tr>
              ) : data.levelCollections.map((item) => (
                <tr key={`${item.department}-${item.level}`} className="hover:bg-muted/30">
                  <td className="px-5 py-3 font-medium">{item.departmentName}</td>
                  <td className="px-5 py-3">{item.level}</td>
                  <td className="px-5 py-3 text-right tabular-nums">{item.studentCount.toLocaleString("en-NG")}</td>
                  <td className="px-5 py-3 text-right tabular-nums">{formatNaira(item.billed)}</td>
                  <td className="px-5 py-3 text-right font-medium text-emerald-700 tabular-nums">{formatNaira(item.paid)}</td>
                  <td className="px-5 py-3 text-right font-medium text-rose-700 tabular-nums">{formatNaira(item.outstanding)}</td>
                  <td className="px-5 py-3 text-right tabular-nums">{item.collectionRate.toFixed(1)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border bg-card shadow-sm">
        <div className="border-b p-5 sm:p-6">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-primary/10 p-2.5 text-primary"><Users className="size-5" /></div>
            <div>
              <h2 className="font-semibold tracking-tight">Student population by department and level</h2>
              <p className="mt-1 text-sm text-muted-foreground">Distinct registered student accounts, independent of invoice generation.</p>
            </div>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[650px] text-sm">
            <thead className="bg-muted/40 text-left text-muted-foreground">
              <tr><th className="px-5 py-3 font-medium">Academic level</th>{data.population.departments.map((item) => <th key={item.code} className="px-5 py-3 text-right font-medium">{item.name}</th>)}<th className="px-5 py-3 text-right font-medium">Total</th></tr>
            </thead>
            <tbody className="divide-y">
              {levelByDepartment.map((row) => (
                <tr key={row.level}>
                  <td className="px-5 py-3 font-semibold">{row.level}</td>
                  {data.population.departments.map((item) => <td key={item.code} className="px-5 py-3 text-right tabular-nums">{Number(row[item.code as keyof typeof row] ?? 0).toLocaleString("en-NG")}</td>)}
                  <td className="px-5 py-3 text-right font-semibold tabular-nums">{row.total.toLocaleString("en-NG")}</td>
                </tr>
              ))}
              <tr className="bg-muted/30 font-semibold">
                <td className="px-5 py-3">Total</td>
                {data.population.departments.map((item) => <td key={item.code} className="px-5 py-3 text-right tabular-nums">{item.total.toLocaleString("en-NG")}</td>)}
                <td className="px-5 py-3 text-right tabular-nums">{data.population.total.toLocaleString("en-NG")}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border bg-card shadow-sm">
        <div className="space-y-4 border-b p-5 sm:p-6">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
            <div>
              <h2 className="font-semibold tracking-tight">Student payment register</h2>
              <p className="mt-1 text-sm text-muted-foreground">Search by student name, email or matric number and filter by payment status.</p>
            </div>
            <span className="text-xs text-muted-foreground">{data.pagination.total.toLocaleString("en-NG")} matching student(s)</span>
          </div>
          <form action={basePath} method="GET" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <input type="hidden" name="session" value={data.filters.session ?? ""} />
            <input type="hidden" name="semester" value={data.filters.semester ?? ""} />
            <input type="hidden" name="department" value={data.filters.department ?? ""} />
            <input type="hidden" name="level" value={data.filters.level ?? ""} />
            <div className="lg:col-span-2">
              <label htmlFor="q" className="sr-only">Search students</label>
              <input id="q" name="q" type="search" defaultValue={data.filters.q} placeholder="Name, matric number or email..." className={inputClass} />
            </div>
            <div>
              <label htmlFor="status" className="sr-only">Payment status</label>
              <select id="status" name="status" defaultValue={data.filters.status} className={inputClass}>
                <option value="ALL">All payment statuses</option>
                <option value="PAID">Fully paid</option>
                <option value="PARTIAL">Partially paid</option>
                <option value="UNPAID">Unpaid</option>
                <option value="NO_INVOICES">No invoices</option>
              </select>
            </div>
            <button type="submit" className="h-11 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90">Search & filter</button>
            <Link href={buildHref(basePath, selectedFilters, { q: undefined, status: "ALL", page: "1" })} className="inline-flex h-11 items-center justify-center rounded-lg border px-4 text-sm font-medium hover:bg-muted">Reset search</Link>
          </form>
        </div>

        {data.students.length === 0 ? (
          <div className="px-5 py-14 text-center">
            <Wallet className="mx-auto size-8 text-muted-foreground" />
            <h3 className="mt-3 font-semibold">No matching students</h3>
            <p className="mt-1 text-sm text-muted-foreground">Try changing the filters or search terms.</p>
          </div>
        ) : (
          <>
            <div className="divide-y md:hidden">
              {data.students.map((student) => (
                <article key={student.id} className="space-y-3 p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0"><p className="truncate font-semibold">{student.fullName}</p><p className="mt-1 text-xs text-muted-foreground">{student.matricNo}</p></div>
                    <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${statusClass(student.status)}`}>{statusLabel(student.status)}</span>
                  </div>
                  <p className="text-xs text-muted-foreground">{student.department} · {student.level}</p>
                  <div className="grid grid-cols-3 gap-2 text-sm">
                    <div><p className="text-xs text-muted-foreground">Billed</p><p className="mt-1 font-medium tabular-nums">{formatNaira(student.billed)}</p></div>
                    <div><p className="text-xs text-muted-foreground">Paid</p><p className="mt-1 font-medium text-emerald-700 tabular-nums">{formatNaira(student.paid)}</p></div>
                    <div><p className="text-xs text-muted-foreground">Balance</p><p className="mt-1 font-medium text-rose-700 tabular-nums">{formatNaira(student.outstanding)}</p></div>
                  </div>
                </article>
              ))}
            </div>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[1000px] text-sm">
                <thead className="bg-muted/40 text-left text-muted-foreground">
                  <tr><th className="px-5 py-3 font-medium">Student</th><th className="px-5 py-3 font-medium">Matric number</th><th className="px-5 py-3 font-medium">Department</th><th className="px-5 py-3 font-medium">Level</th><th className="px-5 py-3 text-right font-medium">Billed</th><th className="px-5 py-3 text-right font-medium">Paid</th><th className="px-5 py-3 text-right font-medium">Outstanding</th><th className="px-5 py-3 font-medium">Status</th></tr>
                </thead>
                <tbody className="divide-y">
                  {data.students.map((student) => (
                    <tr key={student.id} className="transition-colors hover:bg-muted/30">
                      <td className="px-5 py-4"><p className="font-medium">{student.fullName}</p><p className="mt-1 text-xs text-muted-foreground">{student.email}</p></td>
                      <td className="whitespace-nowrap px-5 py-4 font-medium">{student.matricNo}</td>
                      <td className="whitespace-nowrap px-5 py-4">{student.departmentName}</td>
                      <td className="whitespace-nowrap px-5 py-4">{student.level}</td>
                      <td className="whitespace-nowrap px-5 py-4 text-right tabular-nums">{formatNaira(student.billed)}</td>
                      <td className="whitespace-nowrap px-5 py-4 text-right font-medium text-emerald-700 tabular-nums">{formatNaira(student.paid)}</td>
                      <td className="whitespace-nowrap px-5 py-4 text-right font-medium text-rose-700 tabular-nums">{formatNaira(student.outstanding)}</td>
                      <td className="whitespace-nowrap px-5 py-4"><span className={`rounded-full px-2.5 py-1 text-xs font-medium ${statusClass(student.status)}`}>{statusLabel(student.status)}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        <div className="flex flex-col justify-between gap-3 border-t p-4 sm:flex-row sm:items-center sm:px-6">
          <p className="text-sm text-muted-foreground">Page {data.pagination.page} of {data.pagination.totalPages} · {data.pagination.total.toLocaleString("en-NG")} records</p>
          <div className="flex items-center gap-2">
            {data.pagination.page > 1 && <Link href={buildHref(basePath, selectedFilters, { page: String(data.pagination.page - 1) })} className="inline-flex h-9 items-center gap-2 rounded-lg border px-3 text-sm font-medium hover:bg-muted"><ArrowLeft className="size-4" />Previous</Link>}
            {data.pagination.page < data.pagination.totalPages && <Link href={buildHref(basePath, selectedFilters, { page: String(data.pagination.page + 1) })} className="inline-flex h-9 items-center gap-2 rounded-lg border px-3 text-sm font-medium hover:bg-muted">Next<ArrowRight className="size-4" /></Link>}
          </div>
        </div>
      </section>

      <section className="flex flex-col justify-between gap-3 rounded-xl border border-amber-300/60 bg-amber-50/60 p-5 dark:bg-amber-950/20 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-semibold">Pending bank transfers</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {data.pendingTransfers.count.toLocaleString("en-NG")} transfer(s) totaling {formatNaira(data.pendingTransfers.amount)} awaiting verification. Pending transfers are excluded from confirmed collections.
          </p>
        </div>
        <Link href="/accountant/payments" className="inline-flex h-10 items-center justify-center rounded-lg border px-4 text-sm font-medium hover:bg-background">
          Review transfers <ArrowRight className="ml-2 size-4" />
        </Link>
      </section>
    </div>
  );
}

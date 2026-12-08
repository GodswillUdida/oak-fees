
"use client";

import { useMemo, useState, useActionState } from "react";
import {
  AlertCircle,
  ArrowDown,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  FilePlus2,
  FilterX,
  MoreHorizontal,
  Pencil,
  Plus,
  Power,
  RefreshCw,
  Search,
  Settings2,
  X,
} from "lucide-react";

import {
  createFeeItemAction,
  updateFeeItemAction,
  toggleFeeItemAction,
  generateMissingInvoicesAction,
  type FeeActionState,
} from "@/actions/fees";

type FeeItem = {
  id: string;
  name: string;
  type: "SCHOOL_FEES" | "STUDY_MATERIAL";
  amount: string;
  session: string;
  semester: "FIRST" | "SECOND";
  level: "ND1" | "ND2" | "HND1" | "HND2";
  department: "COM" | "BUS" | "ACC" | "MKT" | null;
  active: boolean;
};

type StatusTab = "ALL" | "ACTIVE" | "INACTIVE";

const initialState: FeeActionState = {};

const PAGE_SIZES = [10, 20, 50];

const inputClass =
  "h-10 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none transition placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60";

const labelClass = "text-sm font-medium";

const currencyFormatter = new Intl.NumberFormat("en-NG", {
  style: "currency",
  currency: "NGN",
  maximumFractionDigits: 2,
});

function formatNaira(amount: string) {
  const value = Number(amount);

  return Number.isFinite(value)
    ? currencyFormatter.format(value)
    : "—";
}

function formatDepartment(department: FeeItem["department"]) {
  const labels: Record<string, string> = {
    COM: "Computer Science",
    BUS: "Business Administration",
    ACC: "Accountancy",
    MKT: "Marketing",
  };

  return department ? labels[department] ?? department : "All departments";
}

function ActionMessage({ state }: { state: FeeActionState }) {
  if (!state.message) return null;

  return (
    <div
      role={state.success ? "status" : "alert"}
      className={`flex items-start gap-2 rounded-lg border p-3 text-sm ${
        state.success
          ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-300"
          : "border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-300"
      }`}
    >
      {state.success ? (
        <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
      ) : (
        <AlertCircle className="mt-0.5 size-4 shrink-0" />
      )}
      <span>{state.message}</span>
    </div>
  );
}

function FeeFields({
  item,
  disabled = false,
}: {
  item?: FeeItem;
  disabled?: boolean;
}) {
  const prefix = item?.id ?? "new";

  return (
    <>
      <div className="space-y-2">
        <label htmlFor={`${prefix}-name`} className={labelClass}>
          Fee name
        </label>
        <input
          id={`${prefix}-name`}
          name="name"
          required
          maxLength={100}
          disabled={disabled}
          defaultValue={item?.name ?? ""}
          placeholder="e.g. ND1 School Fees"
          className={inputClass}
        />
      </div>

      <div className="space-y-2">
        <label htmlFor={`${prefix}-type`} className={labelClass}>
          Fee type
        </label>
        <select
          id={`${prefix}-type`}
          name="type"
          required
          disabled={disabled}
          defaultValue={item?.type ?? "SCHOOL_FEES"}
          className={inputClass}
        >
          <option value="SCHOOL_FEES">School fees</option>
          <option value="STUDY_MATERIAL">Study materials</option>
        </select>
      </div>

      <div className="space-y-2">
        <label htmlFor={`${prefix}-amount`} className={labelClass}>
          Amount (₦)
        </label>
        <input
          id={`${prefix}-amount`}
          name="amount"
          type="number"
          required
          min="0.01"
          step="0.01"
          disabled={disabled}
          defaultValue={item?.amount ?? ""}
          placeholder="90000.00"
          className={inputClass}
        />
      </div>

      <div className="space-y-2">
        <label htmlFor={`${prefix}-session`} className={labelClass}>
          Academic session
        </label>
        <input
          id={`${prefix}-session`}
          name="session"
          required
          maxLength={20}
          disabled={disabled}
          defaultValue={item?.session ?? ""}
          placeholder="2026/2027"
          className={inputClass}
        />
      </div>

      <div className="space-y-2">
        <label htmlFor={`${prefix}-semester`} className={labelClass}>
          Semester
        </label>
        <select
          id={`${prefix}-semester`}
          name="semester"
          required
          disabled={disabled}
          defaultValue={item?.semester ?? "FIRST"}
          className={inputClass}
        >
          <option value="FIRST">First semester</option>
          <option value="SECOND">Second semester</option>
        </select>
      </div>

      <div className="space-y-2">
        <label htmlFor={`${prefix}-level`} className={labelClass}>
          Academic level
        </label>
        <select
          id={`${prefix}-level`}
          name="level"
          required
          disabled={disabled}
          defaultValue={item?.level ?? "ND1"}
          className={inputClass}
        >
          <option value="ND1">ND1</option>
          <option value="ND2">ND2</option>
          <option value="HND1">HND1</option>
          <option value="HND2">HND2</option>
        </select>
      </div>

      <div className="space-y-2 sm:col-span-2">
        <label htmlFor={`${prefix}-department`} className={labelClass}>
          Department
        </label>
        <select
          id={`${prefix}-department`}
          name="department"
          disabled={disabled}
          defaultValue={item?.department ?? ""}
          className={inputClass}
        >
          <option value="">All departments</option>
          <option value="COM">Computer Science</option>
          <option value="BUS">Business Administration</option>
          <option value="ACC">Accountancy</option>
          <option value="MKT">Marketing</option>
        </select>
        <p className="text-xs text-muted-foreground">
          Choose All departments when this fee applies to every department.
        </p>
      </div>
    </>
  );
}

function CreateFeeForm() {
  const [state, formAction, isPending] = useActionState(
    createFeeItemAction,
    initialState,
  );

  return (
    <details className="group overflow-hidden rounded-2xl border bg-card shadow-sm">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-5 sm:p-6 [&::-webkit-details-marker]:hidden">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-primary/10 p-3 text-primary">
            <Plus className="size-5" />
          </div>
          <div>
            <h2 className="font-semibold tracking-tight">
              Create fee item
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Add a new academic fee configuration.
            </p>
          </div>
        </div>
        <ArrowDown className="size-5 text-muted-foreground transition-transform group-open:rotate-180" />
      </summary>

      <form action={formAction} className="space-y-5 border-t p-5 sm:p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <FeeFields disabled={isPending} />
        </div>

        <ActionMessage state={state} />

        <div className="flex flex-col-reverse gap-3 border-t pt-5 sm:flex-row sm:justify-end">
          <button
            type="submit"
            disabled={isPending}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-primary px-5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
          >
            {isPending ? (
              <RefreshCw className="size-4 animate-spin" />
            ) : (
              <Plus className="size-4" />
            )}
            {isPending ? "Creating..." : "Create fee item"}
          </button>
        </div>
      </form>
    </details>
  );
}

function FeeItemRow({ item }: { item: FeeItem }) {
  const [editState, editAction, isEditing] = useActionState(
    updateFeeItemAction,
    initialState,
  );

  const [toggleState, toggleAction, isToggling] = useActionState(
    toggleFeeItemAction,
    initialState,
  );

  const [generateState, generateAction, isGenerating] = useActionState(
    generateMissingInvoicesAction,
    initialState,
  );

  const [expanded, setExpanded] = useState(false);
  const isBusy = isEditing || isToggling || isGenerating;

  return (
    <article className="border-b last:border-b-0">
      <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:gap-5">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <div className="mt-0.5 rounded-lg bg-primary/10 p-2.5 text-primary">
            {item.type === "SCHOOL_FEES" ? (
              <CircleDollarSign className="size-4" />
            ) : (
              <BookOpen className="size-4" />
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="wrap-break-word text-sm font-semibold">
                {item.name}
              </h3>
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                  item.active
                    ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
                    : "bg-muted text-muted-foreground"
                }`}
              >
                {item.active ? "Active" : "Inactive"}
              </span>
            </div>

            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              {item.session} · {item.semester === "FIRST" ? "First" : "Second"} semester · {item.level} · {formatDepartment(item.department)}
            </p>

            <p className="mt-2 text-sm font-semibold tabular-nums sm:hidden">
              {formatNaira(item.amount)}
            </p>
          </div>
        </div>

        <div className="hidden min-w-36 text-right sm:block">
          <p className="text-xs text-muted-foreground">Configured amount</p>
          <p className="mt-1 font-semibold tabular-nums">
            {formatNaira(item.amount)}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setExpanded((value) => !value)}
          aria-expanded={expanded}
          className="inline-flex h-9 items-center justify-center gap-2 self-start rounded-lg border px-3 text-xs font-medium transition-colors hover:bg-muted sm:self-auto"
        >
          {expanded ? (
            <>
              <X className="size-3.5" />
              Close
            </>
          ) : (
            <>
              <MoreHorizontal className="size-4" />
              Manage
            </>
          )}
        </button>
      </div>

      {expanded && (
        <div className="space-y-5 border-t bg-muted/20 p-4 sm:p-5">
          {/* Edit */}
          <details className="group rounded-xl border bg-card">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4 text-sm font-medium [&::-webkit-details-marker]:hidden">
              <span className="flex items-center gap-2">
                <Pencil className="size-4 text-muted-foreground" />
                Edit configuration
              </span>
              <ArrowDown className="size-4 text-muted-foreground transition-transform group-open:rotate-180" />
            </summary>

            <form action={editAction} className="space-y-4 border-t p-4">
              <input type="hidden" name="id" value={item.id} />

              <div className="grid gap-4 sm:grid-cols-2">
                <FeeFields item={item} disabled={isBusy} />
              </div>

              <ActionMessage state={editState} />

              <button
                type="submit"
                disabled={isBusy}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
              >
                {isEditing && <RefreshCw className="size-4 animate-spin" />}
                {isEditing ? "Saving..." : "Save changes"}
              </button>
            </form>
          </details>

          {/* Activation */}
          <div className="rounded-xl border bg-card p-4">
            <form action={toggleAction} className="space-y-3">
              <input type="hidden" name="id" value={item.id} />

              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3">
                  <Power className="mt-0.5 size-4 text-muted-foreground" />
                  <div>
                    <p className="text-sm font-medium">
                      {item.active ? "Deactivate fee item" : "Activate fee item"}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {item.active
                        ? "Prevents this fee from being used for new invoice generation."
                        : "Makes this fee available for invoice generation."}
                    </p>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isBusy}
                  className="h-9 rounded-lg border px-4 text-xs font-medium hover:bg-muted disabled:opacity-50"
                >
                  {isToggling
                    ? "Updating..."
                    : item.active
                      ? "Deactivate"
                      : "Activate"}
                </button>
              </div>

              <ActionMessage state={toggleState} />
            </form>
          </div>

          {/* Invoice generation */}
          <div className="rounded-xl border bg-card p-4">
            <form action={generateAction} className="space-y-3">
              <input type="hidden" name="id" value={item.id} />

              <div className="flex items-start gap-3">
                <FilePlus2 className="mt-0.5 size-4 text-emerald-600" />
                <div>
                  <p className="text-sm font-medium">Generate missing invoices</p>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">
                    Create invoices for eligible students matching this configuration.
                    Existing invoices should remain untouched.
                  </p>
                </div>
              </div>

              <button
                type="submit"
                disabled={isBusy || !item.active}
                className="inline-flex h-9 w-full items-center justify-center gap-2 rounded-lg border border-emerald-700 px-4 text-xs font-medium text-emerald-700 hover:bg-emerald-50 disabled:opacity-50 dark:border-emerald-800 dark:text-emerald-300 dark:hover:bg-emerald-950/30 sm:w-auto"
              >
                {isGenerating ? (
                  <RefreshCw className="size-4 animate-spin" />
                ) : (
                  <FilePlus2 className="size-4" />
                )}
                {isGenerating ? "Generating..." : "Generate missing invoices"}
              </button>

              {!item.active && (
                <p className="text-xs text-muted-foreground">
                  Activate this fee item before generating invoices.
                </p>
              )}

              <ActionMessage state={generateState} />
            </form>
          </div>
        </div>
      )}
    </article>
  );
}

export function FeeManagement({ items }: { items: FeeItem[] }) {
  const [tab, setTab] = useState<StatusTab>("ALL");
  const [search, setSearch] = useState("");
  const [type, setType] = useState("ALL");
  const [session, setSession] = useState("ALL");
  const [semester, setSemester] = useState("ALL");
  const [level, setLevel] = useState("ALL");
  const [department, setDepartment] = useState("ALL");
  const [pageSize, setPageSize] = useState(10);
  const [page, setPage] = useState(1);

  const sessions = useMemo(
    () => [...new Set(items.map((item) => item.session))].sort().reverse(),
    [items],
  );

  const counts = useMemo(
    () => ({
      ALL: items.length,
      ACTIVE: items.filter((item) => item.active).length,
      INACTIVE: items.filter((item) => !item.active).length,
    }),
    [items],
  );

  const filteredItems = useMemo(() => {
    const query = search.trim().toLowerCase();

    return items.filter((item) => {
      if (tab === "ACTIVE" && !item.active) return false;
      if (tab === "INACTIVE" && item.active) return false;

      if (type !== "ALL" && item.type !== type) return false;
      if (session !== "ALL" && item.session !== session) return false;
      if (semester !== "ALL" && item.semester !== semester) return false;
      if (level !== "ALL" && item.level !== level) return false;
      if (department !== "ALL" && item.department !== department) return false;

      if (query) {
        const searchable = [
          item.name,
          item.session,
          item.type,
          item.level,
          item.semester,
          item.department ?? "all departments",
          formatDepartment(item.department),
        ]
          .join(" ")
          .toLowerCase();

        if (!searchable.includes(query)) return false;
      }

      return true;
    });
  }, [items, tab, search, type, session, semester, level, department]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / pageSize));
  const currentPage = Math.min(page, totalPages);

  const paginatedItems = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredItems.slice(start, start + pageSize);
  }, [filteredItems, currentPage, pageSize]);

  const hasFilters =
    search !== "" ||
    type !== "ALL" ||
    session !== "ALL" ||
    semester !== "ALL" ||
    level !== "ALL" ||
    department !== "ALL";

  function resetFilters() {
    setSearch("");
    setType("ALL");
    setSession("ALL");
    setSemester("ALL");
    setLevel("ALL");
    setDepartment("ALL");
    setPage(1);
  }

  const start = filteredItems.length === 0
    ? 0
    : (currentPage - 1) * pageSize + 1;

  const end = Math.min(currentPage * pageSize, filteredItems.length);

  return (
    <div className="space-y-6">
      <CreateFeeForm />

      <section className="space-y-4">
        {/* Heading */}
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-lg font-semibold tracking-tight">
              Fee configurations
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Search, filter and manage academic fee configurations.
            </p>
          </div>

          <span className="text-sm text-muted-foreground">
            {items.length.toLocaleString("en-NG")} total items
          </span>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 overflow-x-auto border-b">
          {(
            [
              ["ALL", "All items"],
              ["ACTIVE", "Active"],
              ["INACTIVE", "Inactive"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => {
                setTab(value);
                setPage(1);
              }}
              aria-pressed={tab === value}
              className={`-mb-px inline-flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium transition-colors ${
                tab === value
                  ? "border-primary text-primary"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              {label}
              <span
                className={`rounded-full px-2 py-0.5 text-xs ${
                  tab === value
                    ? "bg-primary/10 text-primary"
                    : "bg-muted text-muted-foreground"
                }`}
              >
                {counts[value]}
              </span>
            </button>
          ))}
        </div>

        {/* Search and filters */}
        <div className="space-y-3 rounded-xl border bg-card p-4">
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
                placeholder="Search fee name, session, level..."
                aria-label="Search fee configurations"
                className={`${inputClass} pl-9`}
              />
              {search && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setPage(1);
                  }}
                  aria-label="Clear search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  <X className="size-4" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Settings2 className="size-4" />
              Filters
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <select
              aria-label="Filter by fee type"
              value={type}
              onChange={(event) => {
                setType(event.target.value);
                setPage(1);
              }}
              className={inputClass}
            >
              <option value="ALL">All fee types</option>
              <option value="SCHOOL_FEES">School fees</option>
              <option value="STUDY_MATERIAL">Study materials</option>
            </select>

            <select
              aria-label="Filter by academic session"
              value={session}
              onChange={(event) => {
                setSession(event.target.value);
                setPage(1);
              }}
              className={inputClass}
            >
              <option value="ALL">All sessions</option>
              {sessions.map((value) => (
                <option key={value} value={value}>{value}</option>
              ))}
            </select>

            <select
              aria-label="Filter by semester"
              value={semester}
              onChange={(event) => {
                setSemester(event.target.value);
                setPage(1);
              }}
              className={inputClass}
            >
              <option value="ALL">All semesters</option>
              <option value="FIRST">First semester</option>
              <option value="SECOND">Second semester</option>
            </select>

            <select
              aria-label="Filter by academic level"
              value={level}
              onChange={(event) => {
                setLevel(event.target.value);
                setPage(1);
              }}
              className={inputClass}
            >
              <option value="ALL">All levels</option>
              <option value="ND1">ND1</option>
              <option value="ND2">ND2</option>
              <option value="HND1">HND1</option>
              <option value="HND2">HND2</option>
            </select>

            <select
              aria-label="Filter by department"
              value={department}
              onChange={(event) => {
                setDepartment(event.target.value);
                setPage(1);
              }}
              className={inputClass}
            >
              <option value="ALL">All departments</option>
              <option value="COM">Computer Science</option>
              <option value="BUS">Business Administration</option>
              <option value="ACC">Accountancy</option>
              <option value="MKT">Marketing</option>
            </select>
          </div>

          {hasFilters && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
              <p className="text-xs text-muted-foreground">
                {filteredItems.length} matching configuration(s)
              </p>

              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
              >
                <FilterX className="size-3.5" />
                Clear filters
              </button>
            </div>
          )}
        </div>

        {/* Results */}
        <div className="overflow-hidden rounded-xl border bg-card shadow-sm">
          <div className="flex items-center justify-between border-b px-4 py-3 sm:px-5">
            <div>
              <h3 className="text-sm font-semibold">
                {tab === "ALL"
                  ? "All fee items"
                  : tab === "ACTIVE"
                    ? "Active fee items"
                    : "Inactive fee items"}
              </h3>
              <p className="mt-1 text-xs text-muted-foreground">
                Showing {start}–{end} of {filteredItems.length}
              </p>
            </div>
          </div>

          {paginatedItems.length > 0 ? (
            <div>
              {paginatedItems.map((item) => (
                <FeeItemRow key={item.id} item={item} />
              ))}
            </div>
          ) : (
            <div className="px-5 py-16 text-center">
              <div className="mx-auto flex size-12 items-center justify-center rounded-xl bg-muted">
                <Search className="size-5 text-muted-foreground" />
              </div>

              <h3 className="mt-4 font-semibold">
                No fee configurations found
              </h3>

              <p className="mt-1 text-sm text-muted-foreground">
                Try changing your search or filters.
              </p>

              {hasFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="mt-4 text-sm font-medium text-primary hover:underline"
                >
                  Clear all filters
                </button>
              )}
            </div>
          )}

          {/* Pagination */}
          {filteredItems.length > 0 && (
            <div className="flex flex-col gap-4 border-t p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2">
                <label
                  htmlFor="fee-page-size"
                  className="whitespace-nowrap text-xs text-muted-foreground"
                >
                  Rows per page
                </label>

                <select
                  id="fee-page-size"
                  value={pageSize}
                  onChange={(event) => {
                    setPageSize(Number(event.target.value));
                    setPage(1);
                  }}
                  className="h-9 rounded-lg border bg-background px-2 text-xs"
                >
                  {PAGE_SIZES.map((size) => (
                    <option key={size} value={size}>{size}</option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-between gap-3 sm:justify-end">
                <span className="text-xs tabular-nums text-muted-foreground">
                  Page {currentPage} of {totalPages}
                </span>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setPage((value) => Math.max(1, value - 1))}
                    disabled={currentPage <= 1}
                    aria-label="Previous page"
                    className="inline-flex size-9 items-center justify-center rounded-lg border hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <ChevronLeft className="size-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setPage((value) => Math.min(totalPages, value + 1))}
                    disabled={currentPage >= totalPages}
                    aria-label="Next page"
                    className="inline-flex size-9 items-center justify-center rounded-lg border hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <ChevronRight className="size-4" />
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

"use client";

import { useActionState } from "react";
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

const initialState: FeeActionState = {};

const inputClass =
  "w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100";

function ActionMessage({ state }: { state: FeeActionState }) {
  if (!state.message) return null;

  return (
    <p
      role="status"
      className={`rounded-lg p-3 text-sm ${
        state.success
          ? "bg-emerald-50 text-emerald-800"
          : "bg-red-50 text-red-700"
      }`}
    >
      {state.message}
    </p>
  );
}

function FeeFields({ item }: { item?: FeeItem }) {
  return (
    <>
      <div className="space-y-2">
        <label className="text-sm font-medium">Fee name</label>
        <input
          name="name"
          required
          maxLength={100}
          defaultValue={item?.name ?? ""}
          placeholder="e.g. ND1 School Fees"
          className={inputClass}
        />
      </div>

      <div className="space-y-2">
        <label className="text-sm font-medium">Fee type</label>
        <select
          name="type"
          required
          defaultValue={item?.type ?? "SCHOOL_FEES"}
          className={inputClass}
        >
          <option value="SCHOOL_FEES">School Fees</option>
          <option value="STUDY_MATERIAL">Study Materials</option>
        </select>
      </div>

      <div className="space-y-2">
        <label className="text-sm font-medium">Amount (₦)</label>
        <input
          name="amount"
          type="number"
          required
          min="0.01"
          step="0.01"
          defaultValue={item?.amount ?? ""}
          placeholder="90000.00"
          className={inputClass}
        />
      </div>

      <div className="space-y-2">
        <label className="text-sm font-medium">Academic session</label>
        <input
          name="session"
          required
          maxLength={20}
          defaultValue={item?.session ?? "2026/2027"}
          placeholder="2026/2027"
          className={inputClass}
        />
      </div>

      <div className="space-y-2">
        <label className="text-sm font-medium">Semester</label>
        <select
          name="semester"
          required
          defaultValue={item?.semester ?? "FIRST"}
          className={inputClass}
        >
          <option value="FIRST">First Semester</option>
          <option value="SECOND">Second Semester</option>
        </select>
      </div>

      <div className="space-y-2">
        <label className="text-sm font-medium">Academic level</label>
        <select
          name="level"
          required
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
        <label className="text-sm font-medium">Department</label>
        <select
          name="department"
          defaultValue={item?.department ?? ""}
          className={inputClass}
        >
          <option value="">All departments</option>
          <option value="COM">Computer Science</option>
          <option value="BUS">Business Administration</option>
          <option value="ACC">Accountancy</option>
          <option value="MKT">Marketing</option>
        </select>
        <p className="text-xs text-gray-500">
          Select All departments when this fee applies to every department.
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
    <section className="rounded-xl border bg-white p-5 shadow-sm sm:p-6">
      <div className="mb-5">
        <h2 className="font-semibold text-gray-900">Create fee item</h2>
        <p className="mt-1 text-sm text-gray-500">
          Configure a fee for a specific session, semester and student group.
        </p>
      </div>

      <form action={formAction} className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <FeeFields />
        </div>

        <ActionMessage state={state} />

        <button
          type="submit"
          disabled={isPending}
          className="rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-60"
        >
          {isPending ? "Creating..." : "Create fee item"}
        </button>
      </form>
    </section>
  );
}

function FeeItemEditor({ item }: { item: FeeItem }) {
  const [state, formAction, isPending] = useActionState(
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

  return (
    <article className="rounded-xl border bg-white p-5 shadow-sm">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold text-gray-900">{item.name}</h3>
          <p className="mt-1 text-sm text-gray-500">
            {item.session} · {item.semester === "FIRST" ? "First" : "Second"}{" "}
            Semester · {item.level}
          </p>
          <p className="mt-1 text-sm text-gray-500">
            {item.department ?? "All departments"} ·{" "}
            {item.type === "SCHOOL_FEES" ? "School Fees" : "Study Materials"}
          </p>
        </div>

        <span
          className={`rounded-full px-3 py-1 text-xs font-medium ${
            item.active
              ? "bg-emerald-50 text-emerald-700"
              : "bg-gray-100 text-gray-600"
          }`}
        >
          {item.active ? "Active" : "Inactive"}
        </span>
      </div>

      <form action={formAction} className="space-y-4 border-t pt-5">
        <input type="hidden" name="id" value={item.id} />

        <div className="grid gap-4 sm:grid-cols-2">
          <FeeFields item={item} />
        </div>

        <ActionMessage state={state} />

        <button
          type="submit"
          disabled={isPending}
          className="rounded-lg border border-blue-700 px-4 py-2 text-sm font-medium text-blue-700 hover:bg-blue-50 disabled:opacity-60"
        >
          {isPending ? "Saving..." : "Save changes"}
        </button>
      </form>

      <form action={toggleAction} className="mt-4 border-t pt-4">
        <input type="hidden" name="id" value={item.id} />

        <ActionMessage state={toggleState} />

        <button
          type="submit"
          disabled={isToggling}
          className={`text-sm font-medium disabled:opacity-60 ${
            item.active
              ? "text-red-600 hover:text-red-700"
              : "text-emerald-700 hover:text-emerald-800"
          }`}
        >
          {isToggling
            ? "Updating..."
            : item.active
              ? "Deactivate fee item"
              : "Activate fee item"}
        </button>
      </form>

      <div className="mt-4 border-t pt-4">
        <form action={generateAction} className="space-y-3">
          <input type="hidden" name="id" value={item.id} />

          <div>
            <p className="text-sm font-medium text-gray-900">
              Invoice generation
            </p>
            <p className="mt-1 text-xs text-gray-500">
              Generate missing invoices for existing {item.level} students
              matching this fee item. Existing invoices will not be duplicated.
            </p>
          </div>

          <ActionMessage state={generateState} />

          <button
            type="submit"
            disabled={isGenerating || !item.active}
            className="rounded-lg border border-emerald-700 px-4 py-2 text-sm font-medium text-emerald-700 hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isGenerating
              ? "Generating invoices..."
              : "Generate missing invoices"}
          </button>
        </form>
      </div>
    </article>
  );
}

export function FeeManagement({ items }: { items: FeeItem[] }) {
  return (
    <div className="space-y-8">
      <CreateFeeForm />

      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-gray-900">
            Configured fee items
          </h2>
          <p className="mt-1 text-sm text-gray-500">
            {items.length} fee item{items.length === 1 ? "" : "s"} configured.
          </p>
        </div>

        {items.length === 0 ? (
          <div className="rounded-xl border border-dashed p-8 text-center text-sm text-gray-500">
            No fee items have been configured yet.
          </div>
        ) : (
          <div className="grid gap-4 xl:grid-cols-2">
            {items.map((item) => (
              <FeeItemEditor key={item.id} item={item} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

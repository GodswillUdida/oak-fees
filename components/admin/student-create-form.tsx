
'use client';

import { useActionState, useState } from 'react';
import Link from 'next/link';
import { createStudentAction, type StudentActionState } from '@/actions/students';

const initialState: StudentActionState = {};

interface StudentCreateFormProps {
  sessions: string[];
}

export function StudentCreateForm({ sessions }: StudentCreateFormProps) {
  const [state, formAction, isPending] = useActionState(
    createStudentAction,
    initialState,
  );
  const [copied, setCopied] = useState(false);

  async function copyCredentials() {
    if (!state.credentials) return;

    const text = [
      `Matric number: ${state.credentials.matricNo}`,
      `Temporary password: ${state.credentials.password}`,
    ].join('\n');

    await navigator.clipboard.writeText(text);
    setCopied(true);
  }

  return (
    <div className="space-y-6">
      {state.message && (
        <div
          role="status"
          className={`rounded-lg border p-4 text-sm ${
            state.success
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          {state.message}
        </div>
      )}

      {state.credentials && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-5">
          <h2 className="font-semibold text-emerald-900">
            Student login credentials
          </h2>
          <p className="mt-1 text-sm text-emerald-800">
            Copy these credentials and give them to the student securely.
            The temporary password will not be shown again after leaving this
            page.
          </p>

          <div className="mt-4 space-y-3 rounded-lg bg-white p-4 text-sm">
            <div>
              <p className="text-gray-500">Matric number</p>
              <p className="font-mono font-semibold text-gray-900">
                {state.credentials.matricNo}
              </p>
            </div>
            <div>
              <p className="text-gray-500">Temporary password</p>
              <p className="break-all font-mono font-semibold text-gray-900">
                {state.credentials.password}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={copyCredentials}
            className="mt-4 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800"
          >
            {copied ? 'Copied' : 'Copy credentials'}
          </button>
        </div>
      )}

      <form action={formAction} className="space-y-5">
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="space-y-2">
            <label htmlFor="fullName" className="text-sm font-medium">
              Full name
            </label>
            <input
              id="fullName"
              name="fullName"
              required
              maxLength={120}
              placeholder="Enter student's full name"
              className="w-full rounded-lg border px-3 py-2.5 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="email" className="text-sm font-medium">
              Email address
            </label>
            <input
              id="email"
              name="email"
              type="email"
              required
              maxLength={254}
              placeholder="student@example.com"
              className="w-full rounded-lg border px-3 py-2.5 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="matricNo" className="text-sm font-medium">
              Matric number
            </label>
            <input
              id="matricNo"
              name="matricNo"
              required
              placeholder="OBS/ND/24/COM/001 or OBS/HND/24/COM/001"
              className="w-full rounded-lg border px-3 py-2.5 text-sm uppercase outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
            />
            <p className="text-xs text-gray-500">
              Format: OBS/ND/YY/DEPT/NNN or OBS/HND/YY/DEPT/NNN
            </p>
          </div>

          <div className="space-y-2">
            <label htmlFor="department" className="text-sm font-medium">
              Department
            </label>
            <select
              id="department"
              name="department"
              required
              defaultValue=""
              className="w-full rounded-lg border bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
            >
              <option value="" disabled>
                Select department
              </option>
              <option value="COM">Computer Science</option>
              <option value="BUS">Business Administration</option>
              <option value="ACC">Accountancy</option>
              <option value="MKT">Marketing</option>
            </select>
          </div>

          <div className="space-y-2">
            <label htmlFor="level" className="text-sm font-medium">
              Academic level
            </label>
            <select
              id="level"
              name="level"
              required
              defaultValue=""
              className="w-full rounded-lg border bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
            >
              <option value="" disabled>
                Select level
              </option>
              <option value="ND1">ND1</option>
              <option value="ND2">ND2</option>
              <option value="HND1">HND1</option>
              <option value="HND2">HND2</option>
            </select>
          </div>

          <div className="space-y-2">
            <label htmlFor="session" className="text-sm font-medium">
              Academic session
            </label>
            <select
              id="session"
              name="session"
              required
              defaultValue=""
              className="w-full rounded-lg border bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
            >
              <option value="" disabled>
                Select session
              </option>
              {sessions.map((session) => (
                <option key={session} value={session}>
                  {session}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 border-t pt-5">
          <button
            type="submit"
            disabled={isPending || sessions.length === 0}
            className="rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isPending ? 'Creating student...' : 'Create student account'}
          </button>

          <Link
            href="/admin/students"
            className="rounded-lg border px-5 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            Cancel
          </Link>
        </div>

        {sessions.length === 0 && (
          <p className="text-sm text-amber-700">
            No active fee sessions are configured. Set up fee items before
            creating student accounts.
          </p>
        )}
      </form>
    </div>
  );
}

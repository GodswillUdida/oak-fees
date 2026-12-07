
import Link from 'next/link';
import { requireRole } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { StudentCreateForm } from '@/components/admin/student-create-form';

export const instant = false;

export default async function NewStudentPage() {
  await requireRole(['ADMIN']);

  const feeSessions = await prisma.feeItem.findMany({
    where: { active: true },
    select: { session: true },
    distinct: ['session'],
    orderBy: { session: 'desc' },
  });

  const sessions = feeSessions.map((item) => item.session);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <Link
          href="/admin/students"
          className="text-sm text-gray-500 hover:text-gray-900"
        >
          ← Back to students
        </Link>

        <h1 className="mt-3 text-2xl font-semibold text-gray-900">
          Add student
        </h1>
        <p className="mt-1 text-sm text-gray-500">
          Create a student account and generate invoices from the active fee
          configuration.
        </p>
      </div>

      <div className="rounded-xl border bg-white p-5 shadow-sm sm:p-7">
        <StudentCreateForm sessions={sessions} />
      </div>
    </div>
  );
}

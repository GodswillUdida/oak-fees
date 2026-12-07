
import { requireRole } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { FeeManagement } from '@/components/admin/fee-management';

export const instant = false;

export default async function AdminFeesPage() {
  await requireRole(['ADMIN']);

  const feeItems = await prisma.feeItem.findMany({
    orderBy: [
      { session: 'desc' },
      { semester: 'asc' },
      { level: 'asc' },
      { type: 'asc' },
    ],
  });

  const items = feeItems.map((item) => ({
    id: item.id,
    name: item.name,
    type: item.type,
    amount: item.amount.toString(),
    session: item.session,
    semester: item.semester,
    level: item.level,
    department: item.department,
    active: item.active,
  }));

  const activeCount = feeItems.filter((item) => item.active).length;
  const inactiveCount = feeItems.length - activeCount;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900">
          Fee Management
        </h1>
        <p className="mt-1 text-sm text-gray-500">
          Configure school fees and study material charges by academic
          session, semester, level and department.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border bg-white p-5 shadow-sm">
          <p className="text-sm text-gray-500">Total fee items</p>
          <p className="mt-2 text-2xl font-semibold">{feeItems.length}</p>
        </div>

        <div className="rounded-xl border bg-white p-5 shadow-sm">
          <p className="text-sm text-gray-500">Active fee items</p>
          <p className="mt-2 text-2xl font-semibold text-emerald-700">
            {activeCount}
          </p>
        </div>

        <div className="rounded-xl border bg-white p-5 shadow-sm">
          <p className="text-sm text-gray-500">Inactive fee items</p>
          <p className="mt-2 text-2xl font-semibold text-gray-500">
            {inactiveCount}
          </p>
        </div>
      </div>

      <FeeManagement items={items} />
    </div>
  );
}

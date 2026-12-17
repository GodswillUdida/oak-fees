import { requireRole } from "@/lib/auth";
import { CollectionDashboard } from "@/components/collections/collection-dashboard";
import type { CollectionFilters } from "@/lib/collection-dashboard";

export const instant = false;

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function AccountantCollectionsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  await requireRole(["ACCOUNTANT", "ADMIN"]);
  const params = await searchParams;
  const get = (key: keyof CollectionFilters) => {
    const value = params[key];
    return typeof value === "string" ? value : undefined;
  };

  const filters: CollectionFilters = {
    session: get("session"),
    semester: get("semester"),
    department: get("department"),
    level: get("level"),
    status: get("status"),
    q: get("q"),
    page: get("page"),
  };

  return <CollectionDashboard role="ACCOUNTANT" searchParams={filters} />;
}

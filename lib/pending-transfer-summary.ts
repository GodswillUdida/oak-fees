import "server-only";

import { prisma } from "@/lib/prisma";

/**
 * One canonical pending bank-transfer query shared by all staff dashboards.
 * Only transfers awaiting review are included; rejected and settled records
 * are intentionally excluded.
 */
export function getPendingTransferSummary() {
  return prisma.payment.aggregate({
    where: {
      method: "TRANSFER",
      status: "PENDING",
    },
    _sum: { amount: true },
    _count: { id: true },
  });
}

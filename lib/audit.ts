import 'server-only';

import { prisma } from '@/lib/prisma';
import {
  AuditAction,
  Prisma,
} from '@/generated/prisma/client';

type AuditDb = Pick<Prisma.TransactionClient, 'auditLog'>;

export interface CreateAuditLogInput {
  action: AuditAction;
  entityType: string;
  entityId: string;
  actorId?: string | null;
  description?: string;
  before?: Prisma.InputJsonValue;
  after?: Prisma.InputJsonValue;
  metadata?: Prisma.InputJsonValue;
  requestId?: string;
  ipAddress?: string;
  userAgent?: string;
}

export async function createAuditLog(
  input: CreateAuditLogInput,
  db: AuditDb = prisma,
) {
  if (!input.entityType.trim() || !input.entityId.trim()) {
    throw new Error('Audit entity type and ID are required.');
  }

  return db.auditLog.create({
    data: {
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      actorId: input.actorId ?? null,
      description: input.description,
      before: input.before,
      after: input.after,
      metadata: input.metadata,
      requestId: input.requestId,
      ipAddress: input.ipAddress,
      userAgent: input.userAgent,
    },
  });
}
import { prisma } from "../config/prisma";
import { Prisma } from "../generated/prisma/client";

type AuditLogData = {
  organizationId: string;
  userId: string;
  action: string;
  description: string;
  metadata?: Prisma.InputJsonValue;
};

export const createAuditLog = async (
  data: AuditLogData,
  db: Prisma.TransactionClient = prisma
) => {
  return db.auditLog.create({
    data: {
      organizationId: data.organizationId,
      userId: data.userId,
      action: data.action,
      description: data.description,
      metadata: data.metadata,
    },
  });
};
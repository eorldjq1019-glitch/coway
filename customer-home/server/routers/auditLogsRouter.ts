import { z } from "zod";
import { firebaseAdminProcedure, router } from "../_core/trpc.js";
import { listAuditLogs } from "../db/admin.js";

export const auditLogsRouter = router({
  list: firebaseAdminProcedure
    .input(
      z.object({
        actorId: z.string().optional(),
        action: z.string().optional(),
        entityType: z.string().optional(),
        from: z.string().optional(),
        to: z.string().optional(),
        limit: z.number().min(1).max(1000).default(50),
      })
    )
    .query(async ({ input }) => {
      const logs = await listAuditLogs({
        actorId: input.actorId || undefined,
        action: input.action || undefined,
        entityType: input.entityType || undefined,
        from: input.from ? new Date(input.from) : undefined,
        to: input.to ? new Date(input.to) : undefined,
        limit: input.limit,
      });
      return logs;
    }),
});

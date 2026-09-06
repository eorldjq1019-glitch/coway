import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { firebaseAdminProcedure, superAdminProcedure, router } from "../_core/trpc.js";
import { listAuditLogs } from "../db/admin.js";
import { createAuditLog } from "../db.js";
import { ymdKst } from "../../shared/kst.js";

function escapeCsv(val: any): string {
  if (val === null || val === undefined) return '""';
  let str = typeof val === "object" ? JSON.stringify(val) : String(val);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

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

  exportCsv: superAdminProcedure
    .input(
      z.object({
        from: z.string().optional(),
        to: z.string().optional(),
        action: z.string().optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const fromDate = input.from ? new Date(input.from) : undefined;
      const toDate = input.to ? new Date(input.to) : undefined;

      if (fromDate && toDate && toDate.getTime() - fromDate.getTime() > 366 * 24 * 60 * 60 * 1000) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "내보내기 기간은 최대 1년까지 가능합니다.",
        });
      }

      const logs = await listAuditLogs({
        action: input.action && input.action !== "all" ? input.action : undefined,
        from: fromDate,
        to: toDate,
        limit: 1000,
      });

      // UTF-8 BOM (\uFEFF) + Header
      // 열: 시각(KST)·action·actorEmail·entityType·entityId·reason·before/after 요약
      const header = "\uFEFF시각(KST),action,actorEmail,entityType,entityId,reason,before/after 요약";

      const rows = logs.map((log: any) => {
        const time = log.createdAt ? (typeof log.createdAt?.toDate === "function" ? log.createdAt.toDate() : new Date(log.createdAt)) : new Date();
        const kstTime = time.toLocaleString("ko-KR", { timeZone: "Asia/Seoul" });
        const action = log.action || "";
        const email = log.actorEmail || log.actorId || "";
        const entityType = log.entityType || log.targetType || "";
        const entityId = log.entityId || log.targetId || "";
        const reason = log.reason || "";
        let diffSummary = "";
        if (log.beforeJson && log.afterJson) {
          diffSummary = `before: ${JSON.stringify(log.beforeJson)}, after: ${JSON.stringify(log.afterJson)}`;
        } else if (log.afterJson) {
          diffSummary = JSON.stringify(log.afterJson);
        } else if (log.beforeJson) {
          diffSummary = JSON.stringify(log.beforeJson);
        }

        return [
          escapeCsv(kstTime),
          escapeCsv(action),
          escapeCsv(email),
          escapeCsv(entityType),
          escapeCsv(entityId),
          escapeCsv(reason),
          escapeCsv(diffSummary),
        ].join(",");
      });

      const csvContent = [header, ...rows].join("\n");
      const fileName = `감사로그_${ymdKst()}.csv`;

      const actorId = ctx.user?.openId ?? ctx.user?.id ?? "super_admin";
      await createAuditLog({
        actorId,
        actorEmail: ctx.user?.email ?? null,
        action: "auditLogs.export_csv",
        entityType: "audit_log",
        entityId: null,
        afterJson: {
          rowCount: rows.length,
          filters: { from: input.from, to: input.to, action: input.action },
          exportedAt: new Date().toISOString(),
        },
      });

      return {
        csv: csvContent,
        csvContent,
        fileName,
        rowCount: rows.length,
      };
    }),
});

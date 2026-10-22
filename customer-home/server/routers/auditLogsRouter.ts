import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { presidentProcedure, superAdminProcedure, developerProcedure, router } from "../_core/trpc.js";
import { listAuditLogs, listUsers } from "../db/admin.js";
import { listAuditLogsSince } from "../db/auditLogs.js";
import { createAuditLog } from "../db.js";
import { ymdKst } from "../../shared/kst.js";
import { escapeCsv } from "../../shared/csvEscape.js";
import { summarizeSecurity } from "../../shared/securityAlerts.js";
import { getRoleLabel } from "../../shared/roleLabels.js";

const validDateRange = (d: { from?: string; to?: string }) => !(d.from && d.to && Date.parse(d.from) > Date.parse(d.to));
const DATE_ORDER_ERR = { message: "시작일이 종료일보다 늦습니다.", path: ["from"] };

export const auditLogsRouter = router({
  list: presidentProcedure
    .input(
      z.object({
        actorId: z.string().optional(),
        actorEmail: z.string().email().optional(),
        action: z.string().optional(),
        entityType: z.string().optional(),
        from: z.string().datetime({ offset: true }).optional(),
        to: z.string().datetime({ offset: true }).optional(),
        before: z.string().datetime({ offset: true }).optional(),
        beforeId: z.string().trim().min(1).max(128).optional(),
        limit: z.number().min(1).max(1000).default(50),
      })
      .refine((d) => !(d.beforeId && !d.before), { message: "beforeId는 before와 함께만 전달할 수 있습니다.", path: ["beforeId"] })
      .refine(validDateRange, DATE_ORDER_ERR)
    )
    .query(async ({ input }) => {
      const logs = await listAuditLogs({
        actorId: input.actorId || undefined,
        actorEmail: input.actorEmail || undefined,
        action: input.action || undefined,
        entityType: input.entityType || undefined,
        from: input.from ? new Date(input.from) : undefined,
        to: input.to ? new Date(input.to) : undefined,
        before: input.before ? new Date(input.before) : undefined,
        beforeId: input.beforeId || undefined,
        limit: input.limit,
      });
      return logs;
    }),

  logViewerExport: presidentProcedure
    .input(z.object({ rowCount: z.number().int().min(0).max(100000), filters: z.record(z.string(), z.unknown()).optional() }))
    .mutation(async ({ input, ctx }) => {
      await createAuditLog({
        actorId: ctx.user?.openId ?? ctx.user?.id ?? "president",
        actorEmail: ctx.user?.email ?? null,
        action: "auditLogs.export_csv",
        entityType: "audit_log",
        entityId: "viewer",
        afterJson: { rowCount: input.rowCount, filters: input.filters, source: "viewer" },
      });
      return { ok: true as const };
    }),

  exportCsv: superAdminProcedure
    .input(
      z.object({
        from: z.string().datetime({ offset: true }).optional(),
        to: z.string().datetime({ offset: true }).optional(),
        action: z.string().optional(),
      }).refine(validDateRange, DATE_ORDER_ERR)
    )
    .mutation(async ({ input, ctx }) => {
      const fromDate = input.from ? new Date(input.from) : undefined;
      const toDate = input.to ? new Date(input.to) : undefined;
      if (fromDate && toDate && toDate.getTime() - fromDate.getTime() > 366 * 24 * 60 * 60 * 1000) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "내보내기 기간은 최대 1년까지 가능합니다." });
      }

      const PAGE_SIZE = 1000, FETCH_LIMIT = 1001, MAX_PAGES = 10, logs: any[] = [];
      let cursorBefore: Date | undefined, cursorBeforeId: string | undefined;

      for (let page = 0; page < MAX_PAGES; page++) {
        const batch = await listAuditLogs({
          action: input.action && input.action !== "all" ? input.action : undefined,
          from: fromDate, to: toDate, before: cursorBefore, beforeId: cursorBeforeId, limit: FETCH_LIMIT,
        });
        const hasMore = batch.length > PAGE_SIZE;
        const pageItems = hasMore ? batch.slice(0, PAGE_SIZE) : batch;
        logs.push(...pageItems);
        if (!hasMore) break;
        if (page === MAX_PAGES - 1) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "내보낼 로그가 10,000건을 넘습니다. 기간이나 작업 종류를 좁혀 주세요." });
        }
        const lastWritten = pageItems[pageItems.length - 1];
        const rawDate: any = lastWritten.createdAt;
        cursorBefore = rawDate instanceof Date ? rawDate : typeof rawDate?.toDate === "function" ? rawDate.toDate() : new Date(rawDate);
        cursorBeforeId = lastWritten.id;
      }

      const header = "\uFEFF시각(KST),action,actorEmail,entityType,entityId,reason,before/after 요약";
      const rows = logs.map((log: any) => {
        const time = log.createdAt ? (typeof log.createdAt?.toDate === "function" ? log.createdAt.toDate() : new Date(log.createdAt)) : new Date();
        const kstTime = time.toLocaleString("ko-KR", { timeZone: "Asia/Seoul" });
        const action = log.action || "", email = log.actorEmail || log.actorId || "";
        const entityType = log.entityType || log.targetType || "", entityId = log.entityId || log.targetId || "", reason = log.reason || "";
        const diffSummary = log.beforeJson && log.afterJson
          ? `before: ${JSON.stringify(log.beforeJson)}, after: ${JSON.stringify(log.afterJson)}`
          : log.afterJson ? JSON.stringify(log.afterJson) : log.beforeJson ? JSON.stringify(log.beforeJson) : "";
        return [kstTime, action, email, entityType, entityId, reason, diffSummary].map(escapeCsv).join(",");
      });

      const csvContent = [header, ...rows].join("\n");
      const fileName = `감사로그_${ymdKst()}.csv`;
      const actorId = ctx.user?.openId ?? ctx.user?.id ?? "super_admin";
      await createAuditLog({
        actorId, actorEmail: ctx.user?.email ?? null, action: "auditLogs.export_csv", entityType: "audit_log", entityId: null,
        afterJson: { rowCount: rows.length, filters: { from: input.from, to: input.to, action: input.action }, exportedAt: new Date().toISOString() },
      });
      return { csv: csvContent, csvContent, fileName, rowCount: rows.length };
    }),

  securityAlerts: developerProcedure.query(async () => {
    const limit = 2000;
    const logs = await listAuditLogsSince(new Date(Date.now() - 24 * 3600 * 1000), limit);
    const summary = summarizeSecurity(logs, limit);
    const users = await listUsers(true);
    const userMap = new Map(users.map((u) => [u.openId, u]));
    const enrich = <T extends { actorId: string }>(item: T) => {
      const u = userMap.get(item.actorId);
      return {
        ...item,
        actorName: u?.name ?? null,
        actorRoleLabel: u?.role ? getRoleLabel(u.role) : null,
      };
    };
    return {
      ...summary,
      unmaskTop: summary.unmaskTop.map(enrich),
      lateNight: summary.lateNight.map(enrich),
    };
  }),
});

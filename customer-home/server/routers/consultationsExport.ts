import { z } from "zod";
import { router, presidentProcedure } from "../_core/trpc.js";
import { firestore } from "../_core/firestore.js";
import { Timestamp } from "firebase-admin/firestore";
import { CONSULTATIONS } from "../db/collections.js";
import { createAuditLog } from "../db.js";
import { assertRateLimit } from "../rateLimit.js";
import { maskPhoneNumber } from "../../shared/pii.js";
import { ymdKst } from "../../shared/kst.js";

function escapeCsv(val: any): string {
  if (val === null || val === undefined) return '""';
  let str = String(val);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

function parseTime(val: any): number | null {
  if (!val) return null;
  if (val instanceof Date) return val.getTime();
  if (typeof val.toDate === "function") return val.toDate().getTime();
  const d = new Date(val);
  return isNaN(d.getTime()) ? null : d.getTime();
}

export const consultationsExportRouter = router({
  exportCsv: presidentProcedure
    .input(
      z.object({
        from: z.string().optional(),
        to: z.string().optional(),
        status: z.string().optional(),
        includeContact: z.boolean().default(false),
        reason: z.string().min(5, "내보내기 사유를 5자 이상 입력하세요").max(200),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const actorId = ctx.user?.openId ?? ctx.user?.id ?? "president";
      await assertRateLimit(`consultations:export_csv:${actorId}`, {
        maxRequests: 10,
        windowMs: 60 * 60 * 1000,
      });

      let q: any = firestore.collection(CONSULTATIONS);

      if (input.status && input.status !== "all") {
        q = q.where("status", "==", input.status);
      }

      const hasDateFilter = Boolean(input.from || input.to);

      if (input.from) {
        const fromDate = new Date(input.from);
        if (!isNaN(fromDate.getTime())) {
          q = q.where("createdAt", ">=", Timestamp.fromDate(fromDate));
        }
      }

      if (input.to) {
        const toDate = new Date(input.to);
        const toTime = input.to.length <= 10 ? toDate.getTime() + 24 * 60 * 60 * 1000 - 1 : toDate.getTime();
        if (!isNaN(toTime)) {
          q = q.where("createdAt", "<=", Timestamp.fromDate(new Date(toTime)));
        }
      }

      const snap = await q.orderBy("createdAt", "desc").limit(1001).get();

      let docs = snap.docs.map((d: any) => ({ id: d.id, ...d.data() })) as any[];

      if (hasDateFilter) {
        docs = docs.filter((d) => parseTime(d.createdAt) !== null);
      }

      const totalMatched = docs.length;
      const truncated = totalMatched > 1000;
      if (truncated) {
        docs = docs.slice(0, 1000);
      }

      // UTF-8 BOM (\uFEFF) + Header (주민등록번호 열은 절대 포함하지 않음)
      const header = "\uFEFF접수일,고객명,연락처,지역,상태,담당,계약번호,본사접수일,설치일,정산금액";

      const rows = docs.map((doc) => {
        const createdAt = doc.createdAt ? ymdKst(doc.createdAt) : "";
        const name = doc.name || doc.customerName || "";
        const phone = input.includeContact ? (doc.phone || "") : maskPhoneNumber(doc.phone || "");
        const region = doc.region || doc.city || "";
        const status = doc.leadStage || doc.status || "";
        const assignee = doc.assigneeName || doc.assignedToName || doc.agentName || "";
        const contractNumber = doc.contractNumber || "";
        const hqDate = (doc.submittedToHqAt || doc.hqTransferredAt) ? ymdKst(doc.submittedToHqAt || doc.hqTransferredAt) : "";
        const installDate = (doc.installedAt || doc.installationDate || doc.installScheduledAt) ? ymdKst(doc.installedAt || doc.installationDate || doc.installScheduledAt) : "";
        const settlement = Number(doc.settlementAmount ?? doc.planJson?.monthlyTotal ?? doc.monthlyTotal ?? 0);

        return [
          escapeCsv(createdAt),
          escapeCsv(name),
          escapeCsv(phone),
          escapeCsv(region),
          escapeCsv(status),
          escapeCsv(assignee),
          escapeCsv(contractNumber),
          escapeCsv(hqDate),
          escapeCsv(installDate),
          escapeCsv(settlement),
        ].join(",");
      });

      const csvContent = [header, ...rows].join("\n");
      const fileName = `상담기록_${ymdKst()}.csv`;

      await createAuditLog({
        actorId,
        actorEmail: ctx.user?.email ?? null,
        action: "consultations.export_csv",
        entityType: "consultation",
        entityId: null,
        afterJson: {
          rowCount: rows.length,
          totalMatched,
          truncated,
          reason: input.reason,
          filters: { from: input.from, to: input.to, status: input.status },
          includeContact: input.includeContact,
          exportedAt: new Date().toISOString(),
        },
      });

      return {
        csv: csvContent,
        csvContent,
        fileName,
        rowCount: rows.length,
        truncated,
        totalMatched,
      };
    }),
});

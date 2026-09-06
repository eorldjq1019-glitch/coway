import crypto from "node:crypto";
import { z } from "zod";
import { router, presidentProcedure } from "../_core/trpc.js";
import { firestore } from "../_core/firestore.js";
import { Timestamp } from "firebase-admin/firestore";
import { CONSULTATIONS } from "../db/collections.js";
import { ymdKst } from "../../shared/kst.js";
import { batchGetSensitiveEnvelopes } from "../db/sensitiveEnvelopes.js";
import { createAuditLog } from "../db.js";
import { storagePut, storageGetSignedUrl } from "../storage.js";
// @ts-expect-error xlsx-populate untyped
import XlsxPopulate from "xlsx-populate";

const SIXTY_DAYS_MS = 60 * 24 * 60 * 60 * 1000;

function parseTime(val: any): number | null {
  if (!val) return null;
  if (val instanceof Date) return val.getTime();
  if (typeof val.toDate === "function") return val.toDate().getTime();
  const d = new Date(val);
  return isNaN(d.getTime()) ? null : d.getTime();
}

function generatePassword(length = 16): string {
  const chars = "abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#$%^&*";
  const bytes = crypto.randomBytes(length);
  let res = "";
  for (let i = 0; i < length; i++) {
    res += chars[bytes[i]! % chars.length];
  }
  return res;
}

export const hqReportExportRouter = router({
  create: presidentProcedure
    .input(
      z.object({
        from: z.string().optional(),
        to: z.string().optional(),
        reason: z.string().min(5, "내보내기 사유를 5자 이상 입력하세요").max(200),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const snap = await firestore.collection(CONSULTATIONS).limit(1000).get();
      const allDocs = snap.docs.map((d: any) => ({ id: d.id, ...d.data() }));

      const now = Date.now();
      const fromMs = input.from ? new Date(input.from).getTime() : null;
      const toMs = input.to ? (input.to.length <= 10 ? new Date(input.to).getTime() + 86400000 - 1 : new Date(input.to).getTime()) : null;

      const candidates = allDocs.filter((doc) => {
        const submittedTime = parseTime(doc.submittedToHqAt || doc.hqTransferredAt);
        if (!submittedTime) return false;
        if (now - submittedTime > SIXTY_DAYS_MS) return false;
        if (fromMs !== null && submittedTime < fromMs) return false;
        if (toMs !== null && submittedTime > toMs) return false;
        return true;
      });

      const candidateIds = candidates.map((c) => c.id);
      const envelopeMap = await batchGetSensitiveEnvelopes(candidateIds);

      const eligible = candidates.filter((c) => envelopeMap.has(c.id));
      const consultationIds = eligible.map((c) => c.id);

      const rows: string[][] = eligible.map((doc) => {
        const env = envelopeMap.get(doc.id)!;
        const plainRrn = env.plainText || "";
        const hqDate = ymdKst(doc.submittedToHqAt || doc.hqTransferredAt || doc.createdAt);
        const name = String(doc.name || doc.customerName || "");
        const phone = String(doc.phone || doc.phoneNumber || "");
        const birthDate = String(doc.birthDate || (plainRrn.length >= 6 ? plainRrn.slice(0, 6) : ""));
        const address = String(doc.installationAddress || doc.address || doc.installAddress || doc.region || "");
        const product = String(doc.productName || doc.product || "");
        const contractNumber = String(doc.contractNumber || "");
        const assignee = String(doc.assigneeName || doc.assignedToName || doc.agentName || doc.managerName || "");
        return [hqDate, name, phone, birthDate, plainRrn, address, product, contractNumber, assignee];
      });

      const password = generatePassword(16);
      const workbook = await XlsxPopulate.fromBlankAsync();
      const sheet = workbook.sheet(0);
      sheet.name("본사보고");

      const headers = ["접수일", "고객명", "연락처", "생년월일", "주민등록번호", "설치 주소", "상품", "계약번호", "담당"];
      headers.forEach((h, colIdx) => sheet.cell(1, colIdx + 1).value(h));
      rows.forEach((row, rowIdx) => {
        row.forEach((val, colIdx) => sheet.cell(rowIdx + 2, colIdx + 1).value(val));
      });

      const buffer: Buffer = await workbook.outputAsync({ password });
      const sha256 = crypto.createHash("sha256").update(buffer).digest("hex");
      const filename = `hq_report_${ymdKst()}_${crypto.randomUUID().slice(0, 8)}.xlsx`;

      const { key } = await storagePut(`hq-reports/${filename}`, buffer, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
      const url = await storageGetSignedUrl(key, 600);

      const actorId = ctx.user?.openId ?? ctx.user?.id ?? "president";
      await firestore.collection("auditLogs").add({
        action: "hq_report.export",
        actor: { id: actorId, email: ctx.user?.email ?? null, role: ctx.user?.role ?? "president", name: ctx.user?.name ?? null },
        actorId,
        actorEmail: ctx.user?.email ?? null,
        actorRole: ctx.user?.role ?? "president",
        from: input.from ?? null,
        to: input.to ?? null,
        reason: input.reason,
        count: eligible.length,
        consultationIds,
        sha256,
        createdAt: Timestamp.now(),
      });
      void createAuditLog;

      return {
        success: true,
        url,
        password,
        count: eligible.length,
        filename,
      };
    }),
});

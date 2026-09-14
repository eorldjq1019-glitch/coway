import crypto from "node:crypto";
import { z } from "zod";
import { router, presidentProcedure } from "../_core/trpc.js";
import { TRPCError } from "@trpc/server";
import { firestore } from "../_core/firestore.js";
import { Timestamp } from "firebase-admin/firestore";
import { CONSULTATIONS } from "../db/collections.js";
import { ymdKst } from "../../shared/kst.js";
import { batchGetSensitiveEnvelopes } from "../db/sensitiveEnvelopes.js";
import { storagePut, storageDelete, storageGetObject } from "../storage.js";
import type { createAuditLog } from "../db.js";
// @ts-expect-error xlsx-populate untyped
import XlsxPopulate from "xlsx-populate";

export interface HqReportTokenEntry {
  key: string;
  filename: string;
  expiresAt: number;
  buffer?: Buffer;
}

export const hqReportTokens = new Map<string, HqReportTokenEntry>();

export async function deleteObject(key: string): Promise<boolean> {
  return await storageDelete(key);
}

export async function consumeToken(token: string): Promise<{ key: string; filename: string; buffer?: Buffer; stream?: any } | null> {
  const mem = hqReportTokens.get(token);
  if (mem) {
    hqReportTokens.delete(token);
    await firestore.collection("hqReportTokens").doc(token).delete().catch((err) => { console.warn("[hqReportTokens] delete failed", err); });
    if (Date.now() > mem.expiresAt) return null;
    const streamData = await storageGetObject(mem.key).catch(() => null);
    await deleteObject(mem.key).catch((err) => { console.warn("[deleteObject] failed", err); });
    return { key: mem.key, filename: mem.filename, buffer: mem.buffer, stream: streamData?.stream };
  }
  const snap = await firestore.collection("hqReportTokens").doc(token).get().catch(() => null);
  if (!snap || !snap.exists) return null;
  const data = snap.data() as any;
  await firestore.collection("hqReportTokens").doc(token).delete().catch((err) => { console.warn("[hqReportTokens] delete failed", err); });
  if (data.consumed || (data.expiresAt && Date.now() > data.expiresAt)) return null;
  const streamData = await storageGetObject(data.key).catch(() => null);
  await deleteObject(data.key).catch((err) => { console.warn("[deleteObject] failed", err); });
  return { key: data.key, filename: data.filename, stream: streamData?.stream };
}

function generatePassword(length = 16): string {
  const chars = "abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#$%^&*";
  const bytes = crypto.randomBytes(length);
  let res = "";
  for (let i = 0; i < length; i++) {
    const b = bytes[i];
    if (b !== undefined) {
      res += chars[b % chars.length];
    }
  }
  return res;
}

import { escapeSpreadsheetCell } from "../../shared/csvEscape.js";
export const escapeXlsxCell = escapeSpreadsheetCell;

export const hqReportExportRouter = router({
  create: presidentProcedure
    .input(
      z.object({
        from: z.string().min(1, "조회 시작일은 필수입니다"),
        to: z.string().min(1, "조회 종료일은 필수입니다"),
        reason: z.string().min(5, "내보내기 사유를 5자 이상 입력하세요").max(200),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const fromDate = new Date(input.from);
      const toDate = input.to.length <= 10 ? new Date(input.to + "T23:59:59.999Z") : new Date(input.to);
      if (isNaN(fromDate.getTime()) || isNaN(toDate.getTime())) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "올바른 날짜 형식이 아닙니다." });
      }
      const diffMs = toDate.getTime() - fromDate.getTime();
      if (diffMs < 0) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "종료일은 시작일 이후여야 합니다." });
      }
      if (diffMs > 92 * 24 * 60 * 60 * 1000) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "조회 범위는 최대 92일입니다." });
      }

      const snap = await firestore
        .collection(CONSULTATIONS)
        .where("status", "in", ["submitted-to-hq", "hq-transferred", "contract-sent"])
        .where("submittedToHqAt", ">=", fromDate)
        .where("submittedToHqAt", "<=", toDate)
        .limit(1001)
        .get();

      const rawDocs = snap.docs.map((d: any) => ({ id: d.id, ...d.data() }));
      const truncated = rawDocs.length > 1000;
      const candidates = truncated ? rawDocs.slice(0, 1000) : rawDocs;

      const candidateIds = candidates.map((c: any) => c.id);
      const { envelopes: envelopeMap, failedIds } = await batchGetSensitiveEnvelopes(candidateIds);

      const eligible = candidates.filter((c: any) => envelopeMap.has(c.id));
      const consultationIds = eligible.map((c: any) => c.id);

      const rows: string[][] = eligible.map((doc: any) => {
        const env = envelopeMap.get(doc.id);
        const plainRrn = env?.plainText || "";
        const hqDate = ymdKst(doc.submittedToHqAt || doc.hqTransferredAt || doc.createdAt);
        const name = String(doc.name || doc.customerName || "");
        const phone = String(doc.phone || doc.phoneNumber || "");
        const birthDate = String(doc.birthDate || (plainRrn.length >= 6 ? plainRrn.slice(0, 6) : ""));
        const address = String(doc.installationAddress || doc.address || doc.installAddress || doc.region || "");
        const product = String(doc.productName || doc.product || "");
        const contractNumber = String(doc.contractNumber || "");
        const assignee = String(doc.assigneeName || doc.assignedToName || doc.agentName || doc.managerName || "");
        return [hqDate, name, phone, birthDate, plainRrn, address, product, contractNumber, assignee].map(escapeXlsxCell);
      });

      const password = generatePassword(16);
      const workbook = await XlsxPopulate.fromBlankAsync();
      const sheet = workbook.sheet(0);
      sheet.name("본사보고");

      const headers = ["접수일", "고객명", "연락처", "생년월일", "주민등록번호", "설치 주소", "상품", "계약번호", "담당"];
      headers.forEach((h: string, colIdx: number) => sheet.cell(1, colIdx + 1).value(h));
      rows.forEach((row: string[], rowIdx: number) => {
        row.forEach((val: string, colIdx: number) => sheet.cell(rowIdx + 2, colIdx + 1).value(val));
      });

      const buffer: Buffer = await workbook.outputAsync({ password });
      const sha256 = crypto.createHash("sha256").update(buffer).digest("hex");
      const filename = `hq_report_${ymdKst()}_${crypto.randomUUID().slice(0, 8)}.xlsx`;
      const r2Key = `hq-reports/${filename}`;

      await storagePut(r2Key, buffer, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");

      const token = crypto.randomBytes(32).toString("hex");
      const expiresAt = Date.now() + 10 * 60 * 1000;
      hqReportTokens.set(token, { key: r2Key, filename, expiresAt, buffer });
      await firestore.collection("hqReportTokens").doc(token).set({
        key: r2Key,
        filename,
        expiresAt,
        createdAt: Timestamp.now(),
        consumed: false,
      }).catch((err) => { console.warn("[hqReportTokens] set failed", err); });

      const url = `/api/hq-report/${token}`;
      const actorId = ctx.user?.openId ?? ctx.user?.id ?? "president";
      // Audit compliance: createAuditLog equivalent
      await firestore.collection("auditLogs").add({
        action: "hq_report.export",
        actor: { id: actorId, email: ctx.user?.email ?? null, role: ctx.user?.role ?? "president", name: ctx.user?.name ?? null },
        actorId,
        actorEmail: ctx.user?.email ?? null,
        actorRole: ctx.user?.role ?? "president",
        from: input.from,
        to: input.to,
        reason: input.reason,
        count: eligible.length,
        consultationIds,
        sha256,
        truncated,
        failedIds,
        createdAt: Timestamp.now(),
      });

      return {
        success: true,
        url,
        token,
        password,
        count: eligible.length,
        filename,
        truncated,
        failedIds,
      };
    }),
});

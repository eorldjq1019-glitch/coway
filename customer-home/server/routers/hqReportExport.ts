import crypto from "node:crypto";
import { z } from "zod";
import { router, presidentProcedure } from "../_core/trpc.js";
import { TRPCError } from "@trpc/server";
import { firestore } from "../_core/firestore.js";
import { Timestamp } from "firebase-admin/firestore";
import { CONSULTATIONS } from "../db/collections.js";
import { ymdKst } from "../../shared/kst.js";
import { kstDayStart, kstDayEnd } from "../../shared/kstRange.js";
import { batchGetSensitiveEnvelopes } from "../db/sensitiveEnvelopes.js";
import { isRrnCollectionEnabled } from "../db/intakeSchemaGate.js";
import { decryptLeadField } from "../db/leadCrypto.js";
import { saveHqReportBlob, takeHqReportBlob } from "../db/hqReportBlob.js";
import type { createAuditLog } from "../db.js";
// @ts-expect-error xlsx-populate untyped
import XlsxPopulate from "xlsx-populate";

export interface HqReportTokenEntry {
  filename: string;
  expiresAt: number;
  buffer?: Buffer;
  key?: string;
  issuerOpenId?: string;
}

export const hqReportTokens = new Map<string, HqReportTokenEntry>();

export async function consumeToken(token: string): Promise<{ filename: string; buffer?: Buffer; stream?: any; key?: string; issuerOpenId?: string } | null> {
  const mem = hqReportTokens.get(token);
  if (mem) {
    hqReportTokens.delete(token);
    let blob: Awaited<ReturnType<typeof takeHqReportBlob>> | undefined;
    try {
      blob = await takeHqReportBlob(token);
    } catch (err) {
      console.warn("[hqReportTokens] takeHqReportBlob failed, proceeding with memory buffer", err);
    }
    if (blob === null) {
      return null;
    }
    if (Date.now() > mem.expiresAt) return null;
    return { filename: mem.filename, buffer: mem.buffer, key: mem.key || mem.filename, issuerOpenId: mem.issuerOpenId };
  }
  const blob = await takeHqReportBlob(token).catch((err) => {
    console.warn("[consumeToken] takeHqReportBlob failed", err);
    return null;
  });
  if (!blob) return null;
  return { filename: blob.filename, buffer: blob.buffer, key: blob.filename, issuerOpenId: (blob as any).issuerOpenId };
}

function generatePassword(length = 16): string {
  const chars = "abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#$%^&*";
  const bytes = crypto.randomBytes(length);
  return Array.from({ length }, (_, i) => chars[(bytes[i] || 0) % chars.length]).join("");
}

import { escapeSpreadsheetCell } from "../../shared/csvEscape.js";
export const escapeXlsxCell = escapeSpreadsheetCell;

function decryptReportField(val: unknown): string {
  const s = String(val || "");
  if (!s) return "";
  try {
    const d = decryptLeadField(s, false);
    return !d || d.startsWith("enc:") || d === "[복호화 오류]" ? "확인 불가" : d;
  } catch { return "확인 불가"; }
}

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
      let fromDate: Date, toDate: Date;
      try {
        fromDate = input.from.length <= 10 ? kstDayStart(input.from) : new Date(input.from);
        toDate = input.to.length <= 10 ? kstDayEnd(input.to) : new Date(input.to);
      } catch { throw new TRPCError({ code: "BAD_REQUEST", message: "올바른 날짜 형식이 아닙니다." }); }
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

      const rrnOn = await isRrnCollectionEnabled();
      let envelopeMap = new Map<string, any>();
      let failedIds: string[] = [];
      let eligible = candidates;

      if (rrnOn) {
        const candidateIds = candidates.map((c: any) => c.id);
        const res = await batchGetSensitiveEnvelopes(candidateIds);
        envelopeMap = res.envelopes;
        failedIds = res.failedIds;
        eligible = candidates.filter((c: any) => envelopeMap.has(c.id));
      }

      const consultationIds = eligible.map((c: any) => c.id);

      const rows: string[][] = eligible.map((doc: any) => {
        const env = rrnOn ? envelopeMap.get(doc.id) : undefined;
        const plainRrn = env?.plainText || "";
        const hqDate = ymdKst(doc.submittedToHqAt || doc.hqTransferredAt || doc.createdAt);
        const name = decryptReportField(doc.name || doc.customerName);
        const phone = decryptReportField(doc.phone || doc.phoneNumber);
        const birthDate = String(doc.birthDate || (rrnOn && plainRrn.length >= 6 ? plainRrn.slice(0, 6) : ""));
        const address = String(doc.installationAddress || doc.address || doc.installAddress || doc.region || "");
        const product = String(doc.productName || doc.product || "");
        const contractNumber = String(doc.contractNumber || "");
        const assignee = String(doc.assigneeName || doc.assignedToName || doc.agentName || doc.managerName || "");
        return (rrnOn
          ? [hqDate, name, phone, birthDate, plainRrn, address, product, contractNumber, assignee]
          : [hqDate, name, phone, birthDate, address, product, contractNumber, assignee]
        ).map(escapeXlsxCell);
      });

      const password = generatePassword(16);
      const workbook = await XlsxPopulate.fromBlankAsync();
      const sheet = workbook.sheet(0);
      sheet.name("본사보고");

      const headers = rrnOn
        ? ["접수일", "고객명", "연락처", "생년월일", "주민등록번호", "설치 주소", "상품", "계약번호", "담당"]
        : ["접수일", "고객명", "연락처", "생년월일", "설치 주소", "상품", "계약번호", "담당"];
      headers.forEach((h: string, colIdx: number) => sheet.cell(1, colIdx + 1).value(h));
      rows.forEach((row: string[], rowIdx: number) => {
        row.forEach((val: string, colIdx: number) => sheet.cell(rowIdx + 2, colIdx + 1).value(val));
      });

      const buffer: Buffer = await workbook.outputAsync({ password });
      const sha256 = crypto.createHash("sha256").update(buffer).digest("hex");
      const filename = `hq_report_${ymdKst()}_${crypto.randomUUID().slice(0, 8)}.xlsx`;
      const token = crypto.randomBytes(32).toString("hex");
      const expiresAt = Date.now() + 10 * 60 * 1000;
      const actorId = ctx.user?.openId ?? ctx.user?.id ?? "president";

      await saveHqReportBlob(token, buffer, { filename, expiresAt });
      hqReportTokens.set(token, { key: filename, filename, expiresAt, buffer, issuerOpenId: actorId });

      const url = `/api/hq-report/${token}`;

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

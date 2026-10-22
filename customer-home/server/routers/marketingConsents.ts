import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, presidentProcedure } from "../_core/trpc.js";
import { firestore } from "../_core/firestore.js";
import { CONSULTATIONS } from "../db/collections.js";
import { createAuditLog } from "../db.js";
import { txAuditLog } from "../db/txAudit.js";
import { maskPhoneNumber } from "../../shared/pii.js";
import { ymdKst } from "../../shared/kst.js";
import { assertLeadAccessById } from "../leadAccessHelpers.js";
import { assertRateLimit } from "../rateLimit.js";
import { decryptLeadField, maskDisplayName } from "../db/leadCrypto.js";
import { isPartnerApplication } from "../leadSourceMatch.js";
import {
  MAX_CSV_ROUNDS,
  MAX_CSV_ROWS,
  MAX_LIST_ROUNDS,
  consentCursorSchema,
  isOlderThanTwoYears,
  kstDateTime,
  scanConsents,
} from "../db/marketingConsentList.js";

function escapeCsv(val: unknown): string {
  if (val === null || val === undefined) return '""';
  let str = String(val);
  if (/^[=+\-@\t\r]/.test(str)) str = `'${str}`;
  return `"${str.replace(/"/g, '""')}"`;
}

export const marketingConsentsRouter = router({
  list: presidentProcedure
    .input(
      z.object({
        source: z.enum(["all", "customer", "partner"]).optional().default("all"),
        needsRenewal: z.boolean().optional(),
        limit: z.number().min(1).max(200).default(50),
        cursor: consentCursorSchema.nullish(),
      })
    )
    .query(async ({ input, ctx }) => {
      const res = await scanConsents({
        source: input.source,
        needsRenewal: input.needsRenewal,
        cursor: input.cursor,
        limit: input.limit,
        maxRounds: MAX_LIST_ROUNDS,
        accessUser: ctx.user,
      });

      const items = res.rows.map((doc) => ({
        id: doc.id,
        name: maskDisplayName(decryptLeadField(doc.name || doc.customerName || "고객", false)),
        phone: maskPhoneNumber(decryptLeadField(doc.phone || "", false)),
        source: isPartnerApplication(doc) ? "partner" : "customer",
        marketingConsentAt: kstDateTime(doc.marketingConsentAt),
        rawMarketingConsentAt: String(doc.marketingConsentAt),
        marketingConsent: Boolean(doc.marketingConsentAt),
        needsRenewal: isOlderThanTwoYears(doc.marketingConsentAt),
        lastContactedAt: doc.lastContactedAt ? kstDateTime(doc.lastContactedAt) : "-",
      }));

      return { items, total: items.length, nextCursor: res.nextCursor, hasMore: res.hasMore };
    }),

  exportCsv: presidentProcedure
    .input(
      z.object({
        ids: z.array(z.string()).optional(),
        source: z.enum(["all", "customer", "partner"]).optional().default("all"),
        needsRenewal: z.boolean().optional(),
        reason: z.string().min(5, "사유를 5자 이상 입력해주세요"),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const actorId = ctx.user?.openId ?? ctx.user?.id ?? "president";
      await assertRateLimit(`export:marketing:${ctx.user?.openId ?? actorId}`, { maxRequests: 10, windowMs: 60 * 60 * 1000 });
      if (input.ids !== undefined && input.ids.length === 0) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "내보낼 대상을 선택하세요." });
      }

      const scan = await scanConsents({
        source: input.source,
        needsRenewal: input.needsRenewal,
        limit: MAX_CSV_ROWS + 1,
        maxRounds: MAX_CSV_ROUNDS,
        ids: input.ids ? new Set(input.ids) : undefined,
      });
      if (scan.rows.length > MAX_CSV_ROWS || scan.hasMore) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "내보낼 대상이 5,000건을 넘습니다. 출처·재동의 필터로 나눠 내보내세요.",
        });
      }
      const items = scan.rows;

      const exporter = ctx.user?.email || ctx.user?.openId || actorId;
      const exportTime = kstDateTime(new Date()).slice(0, 16);
      const topRow = `내보낸 사람: ${exporter}, 내보낸 시각: ${exportTime}`;
      const header = "이름,전화번호,출처,마케팅동의일,마케팅동의여부,재동의필요";
      const rows = items.map((doc) => {
        const rawName = doc.name || doc.customerName || "고객";
        const name = (typeof rawName === "string" && rawName.startsWith("enc:v1:")) ? (decryptLeadField(rawName) || "") : rawName;
        const rawPhone = doc.phone || "";
        const phone = (typeof rawPhone === "string" && rawPhone.startsWith("enc:v1:")) ? (decryptLeadField(rawPhone) || "") : rawPhone;
        return [
          escapeCsv(name),
          escapeCsv(phone),
          escapeCsv(isPartnerApplication(doc) ? "파트너" : "고객"),
          escapeCsv(kstDateTime(doc.marketingConsentAt)),
          escapeCsv(doc.marketingConsentAt ? "동의" : "미동의"),
          escapeCsv(isOlderThanTwoYears(doc.marketingConsentAt) ? "Y" : "N"),
        ].join(",");
      });

      const csv = [`\uFEFF${topRow}`, header, ...rows].join("\n");
      const fileName = `마케팅수신동의자_${ymdKst()}.csv`;

      await createAuditLog({
        actorId,
        actorEmail: ctx.user?.email ?? null,
        action: "marketing.export",
        entityType: "marketing_consent",
        entityId: null,
        afterJson: {
          rowCount: rows.length,
          scanned: scan.scanned,
          reason: input.reason,
          exportedAt: new Date().toISOString(),
        },
      });

      return { csv, fileName, rowCount: rows.length };
    }),

  optOut: presidentProcedure
    .input(
      z.object({
        id: z.string(),
        reason: z.string().min(2, "철회 사유를 2자 이상 입력해주세요"),
      })
    )
    .mutation(async ({ input, ctx }) => {
      await assertLeadAccessById(input.id, ctx.user);
      const actorId = ctx.user?.openId ?? ctx.user?.id ?? "manager";
      const now = new Date();
      // 감사 문서 id 는 재시도마다 같아야 하므로 트랜잭션 밖에서 한 번만 받는다.
      const auditId = firestore.collection("auditLogs").doc().id;

      await firestore.runTransaction(async (tx) => {
        tx.update(firestore.collection(CONSULTATIONS).doc(input.id), {
          marketingOptOutAt: now,
          marketingOptOutReason: input.reason,
          updatedAt: now,
        });
        txAuditLog(tx, auditId, {
          actorId,
          actorEmail: ctx.user?.email ?? null,
          action: "marketing.opt_out",
          entityType: "marketing_consent",
          entityId: input.id,
          afterJson: {
            reason: input.reason,
            marketingOptOutAt: now.toISOString(),
          },
        });
      });

      return { success: true };
    }),
});

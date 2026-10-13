import { z } from "zod";
import { router, managerProcedure, presidentProcedure } from "../_core/trpc.js";
import { firestore } from "../_core/firestore.js";
import { CONSULTATIONS } from "../db/collections.js";
import { createAuditLog } from "../db.js";
import { maskPhoneNumber } from "../../shared/pii.js";
import { ymdKst, toKstDate } from "../../shared/kst.js";
import { checkLeadAccess, assertLeadAccessById, leadSourceChannel } from "../leadAccessHelpers.js";
import { assertRateLimit } from "../rateLimit.js";
import { decryptLeadField, maskDisplayName } from "../db/leadCrypto.js";
import { sourceMatches } from "../leadSourceMatch.js";

const TWO_YEARS_MS = 2 * 365 * 24 * 60 * 60 * 1000;

function kstDateTime(val: unknown): string {
  if (!val) return "";
  const d = toKstDate(val);
  if (isNaN(d.getTime())) return "";
  const time = d.toLocaleTimeString("ko-KR", { timeZone: "Asia/Seoul", hour12: false, hour: "2-digit", minute: "2-digit", second: "2-digit" });
  return `${ymdKst(d)} ${time}`;
}

function escapeCsv(val: unknown): string {
  if (val === null || val === undefined) return '""';
  let str = String(val);
  if (/^[=+\-@\t\r]/.test(str)) str = `'${str}`;
  return `"${str.replace(/"/g, '""')}"`;
}

function isOlderThanTwoYears(val: unknown): boolean {
  if (!val) return false;
  const d = toKstDate(val);
  return !isNaN(d.getTime()) && Date.now() - d.getTime() >= TWO_YEARS_MS;
}

export const marketingConsentsRouter = router({
  list: managerProcedure
    .input(
      z.object({
        source: z.enum(["all", "customer", "partner"]).optional().default("all"),
        needsRenewal: z.boolean().optional(),
        limit: z.number().min(1).max(200).default(50),
      })
    )
    .query(async ({ input, ctx }) => {
      const snap = await firestore
        .collection(CONSULTATIONS)
        .where("marketingConsentAt", "!=", null).orderBy("marketingConsentAt", input.needsRenewal === true ? "asc" : "desc")
        .limit(input.limit * 3)
        .get();

      let items = snap.docs
        .map((d) => ({ id: d.id, ...d.data() } as any))
        .filter((d) => !d.marketingOptOutAt);

      // 지점 격리: 지점 관리자는 본인 지점만 조회
      const isMaster = ctx.user?.role === "president" || ctx.user?.role === "super_admin";
      if (!isMaster) {
        items = items.filter((doc) => checkLeadAccess(ctx.user, doc));
      }

      if (input.source === "customer") {
        items = items.filter((d) => d.source !== "partner");
      } else if (input.source === "partner") {
        items = items.filter((d) => d.source === "partner");
      }

      if (input.needsRenewal === true) {
        items = items.filter((d) => isOlderThanTwoYears(d.marketingConsentAt));
      }

      items.sort((a, b) => {
        const tA = toKstDate(a.marketingConsentAt).getTime() || 0;
        const tB = toKstDate(b.marketingConsentAt).getTime() || 0;
        return tB - tA;
      });

      const paginated = items.slice(0, input.limit).map((doc) => ({
        id: doc.id,
        name: maskDisplayName(decryptLeadField(doc.name || doc.customerName || "고객", false)),
        phone: maskPhoneNumber(decryptLeadField(doc.phone || "", false)),
        source: sourceMatches(leadSourceChannel(doc.source), "partner") ? "partner" : "customer",
        marketingConsentAt: kstDateTime(doc.marketingConsentAt),
        rawMarketingConsentAt: String(doc.marketingConsentAt),
        marketingConsent: Boolean(doc.marketingConsentAt),
        needsRenewal: isOlderThanTwoYears(doc.marketingConsentAt),
        lastContactedAt: doc.lastContactedAt ? kstDateTime(doc.lastContactedAt) : "-",
      }));

      return { items: paginated, total: items.length };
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
      const snap = await firestore
        .collection(CONSULTATIONS)
        .where("marketingConsentAt", "!=", null).orderBy("marketingConsentAt", "desc")
        .limit(1000)
        .get();

      let items = snap.docs
        .map((d) => ({ id: d.id, ...d.data() } as any))
        .filter((d) => !d.marketingOptOutAt);

      if (input.ids && input.ids.length > 0) {
        const idSet = new Set(input.ids);
        items = items.filter((d) => idSet.has(d.id));
      } else {
        if (input.source === "customer") {
          items = items.filter((d) => d.source !== "partner");
        } else if (input.source === "partner") {
          items = items.filter((d) => d.source === "partner");
        }
        if (input.needsRenewal === true) {
          items = items.filter((d) => isOlderThanTwoYears(d.marketingConsentAt));
        }
      }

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
          escapeCsv(doc.source === "partner" ? "파트너" : "고객"),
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
          reason: input.reason,
          exportedAt: new Date().toISOString(),
        },
      });

      return { csv, fileName, rowCount: rows.length };
    }),

  optOut: managerProcedure
    .input(
      z.object({
        id: z.string(),
        reason: z.string().min(2, "철회 사유를 2자 이상 입력해주세요"),
      })
    )
    .mutation(async ({ input, ctx }) => {
      await assertLeadAccessById(input.id, ctx.user);
      const actorId = ctx.user?.openId ?? ctx.user?.id ?? "manager";
      const now = new Date().toISOString();

      await firestore.collection(CONSULTATIONS).doc(input.id).update({
        marketingOptOutAt: now,
        marketingOptOutReason: input.reason,
        updatedAt: now,
      });

      await createAuditLog({
        actorId,
        actorEmail: ctx.user?.email ?? null,
        action: "marketing.opt_out",
        entityType: "marketing_consent",
        entityId: input.id,
        afterJson: {
          reason: input.reason,
          marketingOptOutAt: now,
        },
      });

      return { success: true };
    }),
});
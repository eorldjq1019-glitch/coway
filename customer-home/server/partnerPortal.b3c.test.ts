import { describe, it, expect, vi, beforeEach } from "vitest";
import crypto from "crypto";
import { TRPCError } from "@trpc/server";
import { appRouter } from "./routers.js";
import {
  generatePartnerPortalToken,
  verifyPartnerPortalToken,
  recordPortalToken,
  revokePortalToken,
  getPartnerPortalSummary,
} from "./db/partnerPortal.js";
import { monthKeyKst } from "../shared/kst.js";
import { ENV } from "./_core/env.js";

const referralCodesStore: Record<string, any> = {};
const consultationRequestsStore: Record<string, any> = {};
const partnerPortalTokensStore: Record<string, any> = {};
const partnerSettlementsStore: Record<string, any> = {};
const partnerBankAccountsStore: Record<string, any> = {};
const partnerDocsStore: Record<string, any> = {};
let writeCount = 0;

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    runTransaction: vi.fn(async (cb: (tx: any) => Promise<any>) => {
      const tx = {
        get: async (ref: any) => ref.get(),
        set: async (ref: any, val: any) => {
          writeCount++;
          return ref.set(val);
        },
        update: async (ref: any, val: any) => {
          writeCount++;
          return ref.set(val, { merge: true });
        },
      };
      return cb(tx);
    }),
    collection: vi.fn((colName: string) => {
      function makeRef(id: string) {
        return {
          id,
          get: async () => {
            let data: any = null;
            if (colName === "referralCodes") data = referralCodesStore[id];
            else if (colName === "partnerPortalTokens") data = partnerPortalTokensStore[id];
            else if (colName === "consultationRequests") data = consultationRequestsStore[id];
            else if (colName === "partnerSettlements") data = partnerSettlementsStore[id];
            else if (colName === "partnerBankAccounts") data = partnerBankAccountsStore[id];
            else if (colName === "partnerDocs") data = partnerDocsStore[id];
            return {
              exists: Boolean(data),
              id,
              data: () => data,
            };
          },
          set: async (val: any, opts?: any) => {
            writeCount++;
            let target: any = null;
            if (colName === "referralCodes") target = referralCodesStore;
            else if (colName === "partnerPortalTokens") target = partnerPortalTokensStore;
            else if (colName === "partnerBankAccounts") target = partnerBankAccountsStore;
            else if (colName === "partnerDocs") target = partnerDocsStore;
            if (target) {
              target[id] = opts?.merge ? { ...target[id], ...val } : val;
            }
          },
        };
      }

      function makeQuery(filters: Array<{ field: string; op: string; val: any }> = [], limitVal = 500) {
        const q: any = {
          where: vi.fn((field: string, op: string, val: any) =>
            makeQuery([...filters, { field, op, val }], limitVal)
          ),
          limit: vi.fn((lim: number) => makeQuery(filters, lim)),
          orderBy: vi.fn(() => q),
          get: vi.fn(async () => {
            let store: Record<string, any> = {};
            if (colName === "consultationRequests") store = consultationRequestsStore;
            else if (colName === "partnerSettlements") store = partnerSettlementsStore;
            else if (colName === "referralCodes") store = referralCodesStore;

            let items = Object.entries(store).map(([id, data]) => ({ id, ...data }));
            for (const f of filters) {
              if (f.op === "==") {
                items = items.filter((d) => d[f.field] === f.val);
              } else if (f.op === "in" && Array.isArray(f.val)) {
                items = items.filter((d) => f.val.includes(d[f.field]));
              }
            }
            if (limitVal) items = items.slice(0, limitVal);
            return {
              empty: items.length === 0,
              size: items.length,
              docs: items.map((d) => ({
                id: d.id,
                data: () => d,
              })),
            };
          }),
        };
        return q;
      }

      return {
        doc: vi.fn((id: string) => makeRef(id)),
        where: vi.fn((field: string, op: string, val: any) => makeQuery([{ field, op, val }])),
        limit: vi.fn((lim: number) => makeQuery([], lim)),
        orderBy: vi.fn(() => makeQuery()),
        get: vi.fn(async () => makeQuery().get()),
      };
    }),
  },
}));

vi.mock("./db/featureFlags.js", () => ({
  listFeatureFlags: vi.fn().mockResolvedValue([
    { key: "partner_doc_upload", isEnabled: true, targetScope: "ALL" },
  ]),
  listFeatureFlagsWithState: vi.fn().mockResolvedValue({
    flags: [{ key: "partner_doc_upload", isEnabled: true, targetScope: "ALL" }],
    state: "fresh",
  }),
}));

vi.mock("./db/rateGuard.js", () => ({
  checkRateGuardLimit: vi.fn().mockResolvedValue({ allowed: true }),
}));

vi.mock("./rateLimit.js", () => ({
  assertRateLimit: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("./storage.js", () => ({
  storagePut: vi.fn(async (key: string) => ({ key, url: `https://storage/${key}` })),
}));

vi.mock("./db/partnerDocs.js", () => ({
  savePartnerDoc: vi.fn(async (doc: any) => {
    writeCount++;
    partnerDocsStore[doc.docType] = doc;
    return "doc-123";
  }),
  getPartnerDocs: vi.fn(async () => []),
}));

vi.mock("./db/partnerBankAccounts.js", () => ({
  savePartnerBankAccount: vi.fn(async (_partnerId: string, bankName: string, accountNumber: string, accountHolder: string) => {
    writeCount++;
    partnerBankAccountsStore["acc"] = { bankName, accountNumber, accountHolder };
    return { success: true, maskedNumber: "110-***-***789" };
  }),
  getPartnerBankAccountMasked: vi.fn(async () => null),
  SUPPORTED_BANKS: ["신한은행", "국민은행", "우리은행", "하나은행", "농협은행"],
}));

vi.mock("./db/partnerDocSign.js", () => ({
  signPartnerDocs: vi.fn(async (docs: any[]) => docs),
}));

vi.mock("./db.js", async (importOriginal) => {
  const actual = await importOriginal<Record<string, any>>();
  return {
    ...actual,
    createAuditLog: vi.fn(async () => {}),
    getSystemConfig: vi.fn(async () => null),
  };
});

function signRawToken(payloadObj: any): string {
  const secret = ENV.partnerPortalSecret && ENV.partnerPortalSecret.length >= 32
    ? ENV.partnerPortalSecret
    : "dev-only-partner-portal-secret-key-32b";
  const encoded = Buffer.from(JSON.stringify(payloadObj)).toString("base64url");
  const sig = crypto.createHmac("sha256", secret).update(encoded).digest("base64url");
  return `${encoded}.${sig}`;
}

describe("PL-B3c: Partner Portal Token & Status & Estimation Tests", () => {
  const caller = appRouter.createCaller({
    req: { ip: "127.0.0.1", headers: {} } as any,
    res: {} as any,
    user: null,
  });

  beforeEach(() => {
    for (const k of Object.keys(referralCodesStore)) delete referralCodesStore[k];
    for (const k of Object.keys(consultationRequestsStore)) delete consultationRequestsStore[k];
    for (const k of Object.keys(partnerPortalTokensStore)) delete partnerPortalTokensStore[k];
    for (const k of Object.keys(partnerSettlementsStore)) delete partnerSettlementsStore[k];
    for (const k of Object.keys(partnerBankAccountsStore)) delete partnerBankAccountsStore[k];
    for (const k of Object.keys(partnerDocsStore)) delete partnerDocsStore[k];
    writeCount = 0;
  });

  describe("2. 포털 전 API 활성 확인 (Task 2)", () => {
    it("탈퇴(withdrawnAt) 파트너 토큰으로 uploadDoc·docs·getBankAccount·saveBankAccount·summary·inbox 각각 거부, 쓰기 0", async () => {
      referralCodesStore["WITHDRAWN_CODE"] = {
        code: "WITHDRAWN_CODE",
        partnerId: "partner-w",
        branchId: "main",
        enabled: false,
        withdrawnAt: new Date(),
      };
      const token = generatePartnerPortalToken({ partnerId: "partner-w", code: "WITHDRAWN_CODE" });
      const beforeWrites = writeCount;

      // 1. summary
      await expect(caller.partnerPortal.summary({ token })).rejects.toThrow("링크가 만료되었습니다");
      // 2. inbox
      await expect(caller.partnerPortal.inbox({ token })).rejects.toThrow("링크가 만료되었습니다");
      // 3. docs
      await expect(caller.partnerPortal.docs({ token })).rejects.toThrow("링크가 만료되었습니다");
      // 4. getBankAccount
      await expect(caller.partnerPortal.getBankAccount({ token })).rejects.toThrow("링크가 만료되었습니다");
      // 5. saveBankAccount
      await expect(
        caller.partnerPortal.saveBankAccount({
          token,
          bankName: "신한은행",
          accountHolder: "탈퇴자",
          accountNumber: "110-123-456789",
        })
      ).rejects.toThrow("링크가 만료되었습니다");
      // 6. uploadDoc
      await expect(
        caller.partnerPortal.uploadDoc({
          token,
          docType: "id_card",
          fileName: "id.png",
          base64: "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
          mimeType: "image/png",
        })
      ).rejects.toThrow("링크가 만료되었습니다");

      expect(writeCount).toBe(beforeWrites);
    });

    it("enabled false 파트너 토큰 -> verifyPartnerPortalToken null 및 API 거부", async () => {
      referralCodesStore["DISABLED_CODE"] = {
        code: "DISABLED_CODE",
        partnerId: "partner-d",
        branchId: "main",
        enabled: false,
      };
      const token = generatePartnerPortalToken({ partnerId: "partner-d", code: "DISABLED_CODE" });
      const verified = await verifyPartnerPortalToken(token);
      expect(verified).toBeNull();

      await expect(caller.partnerPortal.summary({ token })).rejects.toThrow("링크가 만료되었습니다");
    });

    it("코드 문서 없음 -> verifyPartnerPortalToken null 및 API 거부", async () => {
      const token = generatePartnerPortalToken({ partnerId: "partner-no-doc", code: "NON_EXISTENT_CODE" });
      const verified = await verifyPartnerPortalToken(token);
      expect(verified).toBeNull();

      await expect(caller.partnerPortal.summary({ token })).rejects.toThrow("링크가 만료되었습니다");
    });

    it("정상 파트너 토큰 -> verifyPartnerPortalToken 통과", async () => {
      referralCodesStore["VALID_CODE"] = {
        code: "VALID_CODE",
        partnerId: "partner-v",
        branchId: "main",
        enabled: true,
      };
      const token = generatePartnerPortalToken({ partnerId: "partner-v", code: "VALID_CODE" });
      const verified = await verifyPartnerPortalToken(token);
      expect(verified).not.toBeNull();
      expect(verified?.code).toBe("VALID_CODE");
    });
  });

  describe("4. jti 필수 검증 (Task 4)", () => {
    it("jti 없이 직접 서명한 토큰 -> null", async () => {
      referralCodesStore["CODE_JTI"] = { code: "CODE_JTI", enabled: true };
      const exp = Math.floor(Date.now() / 1000) + 3600;
      const raw = { partnerId: "p", branchId: "main", code: "CODE_JTI", exp };
      const token = signRawToken(raw);

      const verified = await verifyPartnerPortalToken(token);
      expect(verified).toBeNull();
    });

    it("jti 빈 문자열 -> null", async () => {
      referralCodesStore["CODE_JTI"] = { code: "CODE_JTI", enabled: true };
      const exp = Math.floor(Date.now() / 1000) + 3600;
      const raw = { jti: "", partnerId: "p", branchId: "main", code: "CODE_JTI", exp };
      const token = signRawToken(raw);

      const verified = await verifyPartnerPortalToken(token);
      expect(verified).toBeNull();
    });

    it("jti 공백 -> null", async () => {
      referralCodesStore["CODE_JTI"] = { code: "CODE_JTI", enabled: true };
      const exp = Math.floor(Date.now() / 1000) + 3600;
      const raw = { jti: "   ", partnerId: "p", branchId: "main", code: "CODE_JTI", exp };
      const token = signRawToken(raw);

      const verified = await verifyPartnerPortalToken(token);
      expect(verified).toBeNull();
    });

    it("jti 숫자 -> null", async () => {
      referralCodesStore["CODE_JTI"] = { code: "CODE_JTI", enabled: true };
      const exp = Math.floor(Date.now() / 1000) + 3600;
      const raw = { jti: 12345, partnerId: "p", branchId: "main", code: "CODE_JTI", exp };
      const token = signRawToken(raw);

      const verified = await verifyPartnerPortalToken(token);
      expect(verified).toBeNull();
    });

    it("jti 있고 기록 없음 -> 통과 (기존 단언 유지)", async () => {
      referralCodesStore["CODE_JTI"] = { code: "CODE_JTI", enabled: true };
      const token = generatePartnerPortalToken({ partnerId: "p", code: "CODE_JTI" });
      const verified = await verifyPartnerPortalToken(token);
      expect(verified).not.toBeNull();
    });
  });

  describe("5. 포털 금액 확정 우선 (Task 5)", () => {
    const currentYm = monthKeyKst();

    it("이번 달 confirmed -> 월 항목이 스냅샷 금액, isEstimate false, stats 확정 금액, commissionIsEstimate false", async () => {
      referralCodesStore["CODE_S"] = { code: "CODE_S", partnerId: "p-s", branchId: "main", enabled: true };
      partnerSettlementsStore[`${currentYm}_CODE_S`] = {
        id: `${currentYm}_CODE_S`,
        partnerId: "CODE_S",
        yearMonth: currentYm,
        status: "confirmed",
        confirmedAt: { toDate: () => new Date("2026-10-20T00:00:00Z") },
        snapshot: { grossAmount: 540000, contracts: 3, withholding: 17820, netPayout: 522180 },
      };

      const summary = await getPartnerPortalSummary("p-s", "CODE_S", "main");
      const curMonthItem = summary.monthlySettlements.find((m) => m.month === currentYm);
      expect(curMonthItem).toBeDefined();
      expect(curMonthItem?.grossAmount).toBe(540000);
      expect(curMonthItem?.isEstimate).toBe(false);

      expect(summary.stats.commissionTotal).toBe(540000);
      expect(summary.stats.commissionIsEstimate).toBe(false);
    });

    it("이번 달 미확정 (review) -> 예상치 및 isEstimate true, commissionIsEstimate true", async () => {
      referralCodesStore["CODE_U"] = { code: "CODE_U", partnerId: "p-u", branchId: "main", enabled: true };
      partnerSettlementsStore[`${currentYm}_CODE_U`] = {
        id: `${currentYm}_CODE_U`,
        partnerId: "CODE_U",
        yearMonth: currentYm,
        status: "review",
        snapshot: { grossAmount: 100000, contracts: 1 },
      };

      const summary = await getPartnerPortalSummary("p-u", "CODE_U", "main");
      const curMonthItem = summary.monthlySettlements.find((m) => m.month === currentYm);
      expect(curMonthItem).toBeDefined();
      expect(curMonthItem?.isEstimate).toBe(true);

      expect(summary.stats.commissionIsEstimate).toBe(true);
    });

    it("지난 달 confirmed -> 스냅샷 그대로 및 isEstimate false", async () => {
      referralCodesStore["CODE_P"] = { code: "CODE_P", partnerId: "p-p", branchId: "main", enabled: true };
      partnerSettlementsStore["2026-07_CODE_P"] = {
        id: "2026-07_CODE_P",
        partnerId: "CODE_P",
        yearMonth: "2026-07",
        status: "confirmed",
        snapshot: { grossAmount: 360000, contracts: 2 },
      };

      const summary = await getPartnerPortalSummary("p-p", "CODE_P", "main");
      const julMonthItem = summary.monthlySettlements.find((m) => m.month === "2026-07");
      expect(julMonthItem).toBeDefined();
      expect(julMonthItem?.grossAmount).toBe(360000);
      expect(julMonthItem?.isEstimate).toBe(false);
    });
  });
});

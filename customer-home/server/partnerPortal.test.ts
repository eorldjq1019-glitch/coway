import { describe, it, expect, vi } from "vitest";
import {
  generatePartnerPortalToken,
  verifyPartnerPortalToken,
} from "./db/partnerPortal.js";
import { compute5YearRetentionExpiry } from "./db/partnerDocs.js";

const mockStore = new Map<string, any>();

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: (colName: string) => ({
      doc: (docId: string) => ({
        get: async () => {
          const val = mockStore.get(`${colName}/${docId}`);
          return { exists: Boolean(val), data: () => val };
        },
        set: async (val: any) => {
          mockStore.set(`${colName}/${docId}`, val);
        },
      }),
      where: () => ({
        limit: () => ({
          get: async () => ({ size: 0, docs: [] }),
        }),
      }),
      limit: () => ({
        get: async () => ({ docs: [] }),
      }),
    }),
  },
}));

describe("M11: Partner Portal Token & Security Tests", () => {
  const samplePayload = {
    partnerId: "partner-001",
    branchId: "gangnam-01",
    code: "COWAY-PARTNER-777",
  };

  it("1. 30일 유효 서명 토큰 정상 발급 및 검증", () => {
    const token = generatePartnerPortalToken(samplePayload, 30);
    expect(token).toContain(".");

    const verified = verifyPartnerPortalToken(token);
    expect(verified).not.toBeNull();
    expect(verified?.partnerId).toBe(samplePayload.partnerId);
    expect(verified?.branchId).toBe(samplePayload.branchId);
    expect(verified?.code).toBe(samplePayload.code);
    expect(verified?.exp).toBeGreaterThan(Math.floor(Date.now() / 1000));
  });

  it("2. 토큰 변조 방지: 페이로드 또는 서명 수정 시 즉시 거부", () => {
    const token = generatePartnerPortalToken(samplePayload, 30);
    const [encodedData, signature] = token.split(".");

    // 서명 변조
    const tamperedSig = signature.slice(0, -2) + "xx";
    const result1 = verifyPartnerPortalToken(`${encodedData}.${tamperedSig}`);
    expect(result1).toBeNull();

    // 페이로드 변조
    const tamperedPayload = Buffer.from(
      JSON.stringify({ ...samplePayload, partnerId: "hacker-999", exp: Math.floor(Date.now() / 1000) + 10000 })
    ).toString("base64url");
    const result2 = verifyPartnerPortalToken(`${tamperedPayload}.${signature}`);
    expect(result2).toBeNull();
  });

  it("3. 만료된 토큰 검증 거부", () => {
    // 0초 만료 토큰
    const expiredToken = generatePartnerPortalToken(samplePayload, -1);
    const result = verifyPartnerPortalToken(expiredToken);
    expect(result).toBeNull();
  });

  it("4. 정산 서류 5년 보관 만료일자 산출 검증", () => {
    const baseDate = new Date("2026-09-03T12:00:00.000Z");
    const expiry = compute5YearRetentionExpiry(baseDate);

    expect(expiry.getFullYear()).toBe(2031);
    expect(expiry.getMonth()).toBe(baseDate.getMonth());
    expect(expiry.getDate()).toBe(baseDate.getDate());
  });

  it("5. 계좌/서류 등록 레이트가드: 5회 허용 후 6번째 호출 거부", async () => {
    const { checkRateGuardLimit } = await import("./db/rateGuard.js");
    let storedData: any = null;
    const mockDb = {
      collection: () => ({
        doc: () => ({
          get: async () => ({
            exists: Boolean(storedData),
            data: () => storedData,
          }),
          set: async (val: any) => {
            storedData = val;
          },
        }),
      }),
    };

    const key = "partner_bank:test-partner-1";
    for (let i = 1; i <= 5; i++) {
      const res = await checkRateGuardLimit(key, 5, 3600_000, 1000 + i * 10, mockDb);
      expect(res.allowed).toBe(true);
    }
    const sixth = await checkRateGuardLimit(key, 5, 3600_000, 2000, mockDb);
    expect(sixth.allowed).toBe(false);
  });

  it("6. 정산 확정 문서가 존재할 경우 stats.confirmedAt을 정상 반환", async () => {
    const { firestore } = await import("./_core/firestore.js");
    const { getPartnerPortalSummary } = await import("./db/partnerPortal.js");
    const now = new Date();
    const currentYm = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    const confirmedIso = "2026-09-01T10:00:00.000Z";

    await firestore.collection("partnerSettlements").doc(`${currentYm}_partner-test-conf`).set({
      confirmedAt: confirmedIso,
      partnerId: "partner-test-conf",
      status: "confirmed",
    });

    const summary = await getPartnerPortalSummary("partner-test-conf", "CODE-CONF");
    expect(summary.stats.confirmedAt).toBe(confirmedIso);
  });
});

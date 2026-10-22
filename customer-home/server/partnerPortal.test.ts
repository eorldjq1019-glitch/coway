import { describe, expect, it, vi, beforeEach } from "vitest";
import { generatePartnerPortalToken, verifyPartnerPortalToken, getPartnerPortalSummary, getPartnerPortalInbox } from "./db/partnerPortal.js";
import { compute5YearRetentionExpiry } from "./db/partnerDocs.js";
import { monthKeyKst } from "../shared/kst.js";

const currentMonth = monthKeyKst();
const initialConsultations = [
  { id: "lead_a1", referralCode: "CODE_A", name: "홍길동", phone: "01012345678", status: "contract", leadStage: "won", rewardStatus: "approved", rewardTrack: "contract", rewardPayableMonth: currentMonth },
  { id: "lead_a2", referralCode: "CODE_A", name: "김철수", phone: "01087654321", status: "new", leadStage: "new" },
  { id: "lead_b1", referralCode: "CODE_B", name: "이영희", phone: "01099998888", status: "contract", leadStage: "won", rewardStatus: "approved", rewardTrack: "contract", rewardPayableMonth: currentMonth },
];

const initialSettlements = [
  { id: "2026-08_CODE_A", partnerId: "CODE_A", yearMonth: "2026-08", contractsCount: 1, estimated: 180000, hqAmount: 174060, withholdingTax: 5940, status: "confirmed", confirmedAt: { toDate: () => new Date("2026-08-31T00:00:00Z") }, paidAt: null },
  { id: "2026-08_CODE_B", partnerId: "CODE_B", yearMonth: "2026-08", contractsCount: 5, estimated: 900000, hqAmount: 870300, withholdingTax: 29700, status: "paid", confirmedAt: { toDate: () => new Date("2026-08-31T00:00:00Z") }, paidAt: { toDate: () => new Date("2026-09-05T00:00:00Z") } },
];

let mockConsultationDocs: any[] = [];
let mockPartnerSettlementDocs: any[] = [];
const initialReferralCodes = [
  { id: "CODE_A", code: "CODE_A", partnerId: "partner_a", branchId: "branch-1", enabled: true },
  { id: "CODE-CONF", code: "CODE-CONF", partnerId: "partner-test-conf", branchId: "main", enabled: true },
  { id: "COWAY-PARTNER-777", code: "COWAY-PARTNER-777", partnerId: "partner-001", branchId: "gangnam-01", enabled: true },
];
let mockReferralCodeDocs: any[] = [];

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    runTransaction: vi.fn(async (cb: (tx: any) => Promise<any>) => {
      const tx = {
        get: async (ref: any) => ref.get(),
        set: async (ref: any, val: any, opts?: any) => ref.set(val, opts),
        update: async (ref: any, val: any) => ref.set(val, { merge: true }),
      };
      return cb(tx);
    }),
    collection: vi.fn((collName: string) => {
      const getDocs = () => (collName === "consultationRequests" ? mockConsultationDocs : collName === "partnerSettlements" ? mockPartnerSettlementDocs : collName === "referralCodes" ? mockReferralCodeDocs : []);
      const buildQuery = (currentDocs: any[]) => ({
        where: vi.fn((field: string, op: string, val: any) =>
          buildQuery(currentDocs.filter((d) => (op === "==" ? d[field] === val : (op === "in" && Array.isArray(val) ? val.includes(d[field]) : true))))
        ),
        orderBy: vi.fn((field: string, dir: string) => buildQuery([...currentDocs].sort((a, b) => (dir === "desc" ? (b[field] > a[field] ? 1 : -1) : a[field] > b[field] ? 1 : -1)))),
        limit: vi.fn((lim: number) => buildQuery(currentDocs.slice(0, lim))),
        get: vi.fn(async () => ({ size: currentDocs.length, docs: currentDocs.map((d) => ({ id: d.id, data: () => d })) })),
      });
      return {
        ...buildQuery(getDocs()),
        doc: vi.fn((docId: string) => ({
          get: vi.fn(async () => { const found = getDocs().find((d) => d.id === docId); return { exists: Boolean(found), data: () => found }; }),
          set: vi.fn(async (val: any) => {
            const list = getDocs();
            const item = { id: docId, yearMonth: val.yearMonth || docId.split("_")[0], ...val };
            const idx = list.findIndex((d) => d.id === docId);
            if (idx >= 0) list[idx] = item; else list.push(item);
          }),
        })),
      };
    }),
  },
}));

let mockTiers = [
  { track: "contract", minCount: 0, perUnitKrw: 180000, label: "Standard" },
  { track: "referral", minCount: 0, perUnitKrw: 50000, label: "Ref" },
];
vi.mock("./db/partnerSettings.js", async (importOriginal) => {
  const actual = await importOriginal<any>();
  return {
    ...actual,
    getCommissionTiers: vi.fn(async () => mockTiers),
    getCommissionTable: vi.fn(async () => mockTiers),
  };
});

describe("M11: Partner Portal Token & Security Tests (Restored from 78b4482^)", () => {
  const samplePayload = { partnerId: "partner-001", branchId: "gangnam-01", code: "COWAY-PARTNER-777" };

  beforeEach(() => {
    mockConsultationDocs = JSON.parse(JSON.stringify(initialConsultations));
    mockPartnerSettlementDocs = JSON.parse(JSON.stringify(initialSettlements));
    mockReferralCodeDocs = JSON.parse(JSON.stringify(initialReferralCodes));
    mockTiers = [
      { track: "contract", minCount: 0, perUnitKrw: 180000, label: "Standard" },
      { track: "referral", minCount: 0, perUnitKrw: 50000, label: "Ref" },
    ];
  });

  it("1. 30일 유효 서명 토큰 정상 발급 및 검증", async () => {
    const token = generatePartnerPortalToken(samplePayload, 30);
    expect(token).toContain(".");
    const verified = await verifyPartnerPortalToken(token);
    expect(verified).not.toBeNull();
    expect(verified?.partnerId).toBe(samplePayload.partnerId);
    expect(verified?.branchId).toBe(samplePayload.branchId);
    expect(verified?.code).toBe(samplePayload.code);
    expect(verified?.exp).toBeGreaterThan(Math.floor(Date.now() / 1000));
  });

  it("2. 토큰 변조 방지: 페이로드 또는 서명 수정 시 즉시 거부", async () => {
    const token = generatePartnerPortalToken(samplePayload, 30);
    const [encodedData, signature] = token.split(".");
    const tamperedSig = signature.slice(0, -2) + "xx";
    expect(await verifyPartnerPortalToken(`${encodedData}.${tamperedSig}`)).toBeNull();
    const tamperedPayload = Buffer.from(JSON.stringify({ ...samplePayload, partnerId: "hacker-999", exp: Math.floor(Date.now() / 1000) + 10000 })).toString("base64url");
    expect(await verifyPartnerPortalToken(`${tamperedPayload}.${signature}`)).toBeNull();
  });

  it("3. 만료된 토큰 검증 거부", async () => {
    const expiredToken = generatePartnerPortalToken(samplePayload, -1);
    expect(await verifyPartnerPortalToken(expiredToken)).toBeNull();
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
    const mockDb: any = {
      runTransaction: async (cb: any) => {
        const tx = {
          get: async (ref: any) => ref.get(),
          set: async (ref: any, val: any) => ref.set(val),
        };
        return cb(tx);
      },
      collection: () => ({ doc: () => ({ get: async () => ({ exists: Boolean(storedData), data: () => storedData }), set: async (val: any) => { storedData = val; } }) }),
    };
    const key = "partner_bank:test-partner-1";
    for (let i = 1; i <= 5; i++) {
      const res = await checkRateGuardLimit(key, 5, 3600_000, 1000 + i * 10, mockDb);
      expect(res.allowed).toBe(true);
    }
    const sixth = await checkRateGuardLimit(key, 5, 3600_000, 2000, mockDb);
    expect(sixth.allowed).toBe(false);
  });

  it("5-b. checkRateGuardLimit: runTransaction이 rejects하는 mockDb는 INTERNAL_SERVER_ERROR를 던진다", async () => {
    const { checkRateGuardLimit } = await import("./db/rateGuard.js");
    const mockDb: any = {
      collection: () => ({ doc: () => ({}) }),
      runTransaction: vi.fn().mockRejectedValue(new Error("tx failed")),
    };
    await expect(checkRateGuardLimit("k", 5, 3600_000, 1000, mockDb)).rejects.toMatchObject({ code: "INTERNAL_SERVER_ERROR" });
  });

  it("5-c. checkRateGuardLimit: runTransaction이 없는 mockDb도 TypeError를 삼키지 않고 INTERNAL_SERVER_ERROR를 던진다", async () => {
    const { checkRateGuardLimit } = await import("./db/rateGuard.js");
    const mockDb: any = { collection: () => ({ doc: () => ({}) }) };
    await expect(checkRateGuardLimit("k", 5, 3600_000, 1000, mockDb)).rejects.toMatchObject({ code: "INTERNAL_SERVER_ERROR" });
  });

  it("6. 정산 확정 문서가 존재할 경우 stats.confirmedAt을 정상 반환", async () => {
    const { firestore } = await import("./_core/firestore.js");
    const now = new Date();
    const currentYm = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    const confirmedIso = "2026-09-01T10:00:00.000Z";
    await firestore.collection("partnerSettlements").doc(`${currentYm}_CODE-CONF`).set({
      confirmedAt: confirmedIso, partnerId: "CODE-CONF", status: "confirmed",
    });
    const summary = await getPartnerPortalSummary("partner-test-conf", "CODE-CONF");
    expect(summary.stats.confirmedAt).toBe(confirmedIso);
  });
});

describe("M54-B: Partner Portal isolation and dynamic commission", () => {
  beforeEach(() => {
    mockConsultationDocs = JSON.parse(JSON.stringify(initialConsultations));
    mockPartnerSettlementDocs = JSON.parse(JSON.stringify(initialSettlements));
    mockReferralCodeDocs = JSON.parse(JSON.stringify(initialReferralCodes));
    mockTiers = [
      { track: "contract", minCount: 0, perUnitKrw: 180000, label: "Standard" },
      { track: "referral", minCount: 0, perUnitKrw: 50000, label: "Ref" },
    ];
  });

  it("7. isolates partner settlements: partner A gets only partner A data with zero leaks from partner B", async () => {
    const summary = await getPartnerPortalSummary("partner_a", "CODE_A", "branch-1");
    expect(summary.partnerId).toBe("partner_a");
    expect(summary.monthlySettlements).toHaveLength(1);
    expect(summary.monthlySettlements[0].month).toBe("2026-08");
    expect(summary.monthlySettlements[0].grossAmount).toBe(180000);
    expect(summary.monthlySettlements[0].netAmount).toBe(174060);
    const serialized = JSON.stringify(summary);
    expect(serialized).not.toContain("900000");
    expect(serialized).not.toContain("870300");
    expect(serialized).not.toContain("partner_b");
    const inbox = await getPartnerPortalInbox("CODE_A");
    expect(inbox).toHaveLength(2);
    expect(JSON.stringify(inbox)).not.toContain("이영희");
  });

  it("8. dynamically recalculates commission when commission tiers change", async () => {
    const defaultSummary = await getPartnerPortalSummary("partner_a", "CODE_A");
    expect(defaultSummary.stats.commissionTotal).toBe(180000);
    expect(defaultSummary.stats.pendingCommission).toBe(54000);
    mockTiers = [
      { track: "contract", minCount: 0, perUnitKrw: 240000, label: "ProTier" },
      { track: "referral", minCount: 0, perUnitKrw: 50000, label: "Ref" },
    ];
    const updatedSummary = await getPartnerPortalSummary("partner_a", "CODE_A");
    expect(updatedSummary.stats.commissionTotal).toBe(240000);
    expect(updatedSummary.stats.pendingCommission).toBe(72000);
  });

  it("9. (PL-W1A-4) inbox id는 문서 id와 다르고, 16자이며, 결정론적이며, 같은 이름의 다른 문서 id는 서로 다른 id를 반환", async () => {
    mockConsultationDocs.push(
      { id: "lead_same_1", referralCode: "CODE_A", name: "동일인", phone: "01011112222", status: "new" },
      { id: "lead_same_2", referralCode: "CODE_A", name: "동일인", phone: "01033334444", status: "new" },
    );
    const inbox = await getPartnerPortalInbox("CODE_A");
    const item1 = inbox.find((i) => i.maskedPhone === "010-****-2222");
    const item2 = inbox.find((i) => i.maskedPhone === "010-****-4444");

    expect(item1?.id).not.toBe("lead_same_1");
    expect(item1?.id?.length).toBe(16);
    expect(item2?.id).not.toBe("lead_same_2");
    expect(item2?.id?.length).toBe(16);
    expect(item1?.id).not.toBe(item2?.id);
    expect(item1?.maskedName).toBe(item2?.maskedName);
  });
});

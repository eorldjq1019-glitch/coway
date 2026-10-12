import { describe, expect, it, vi, beforeEach } from "vitest";

const mockReferralCodesStore: Record<string, any> = {};
const mockPartnerSettlementsStore: Record<string, any> = {};
const mockConsultationsStore: Record<string, any> = {};
const mockBankAccountsStore: Record<string, any> = {};
let usagesStore: any[] = [];
const mockCreateRequest = vi.fn();

vi.mock("./_core/firestore.js", () => {
  return {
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
        const makeQuery = (docs: any[]) => ({
          where: vi.fn((field: string, op: string, val: any) =>
            makeQuery(docs.filter((d) => (op === "==" ? d[field] === val : true)))
          ),
          orderBy: vi.fn(() => makeQuery(docs)),
          limit: vi.fn((lim: number) => makeQuery(docs.slice(0, lim))),
          get: vi.fn(async () => ({
            empty: docs.length === 0,
            docs: docs.map((d) => ({
              id: d.id,
              data: () => d,
            })),
          })),
        });

        if (collName === "referralCodes") {
          return {
            ...makeQuery(Object.values(mockReferralCodesStore)),
            doc: vi.fn((id: string) => ({
              get: vi.fn(async () => ({
                exists: Boolean(mockReferralCodesStore[id]),
                id,
                data: () => mockReferralCodesStore[id],
              })),
              set: vi.fn(async (val: any) => {
                mockReferralCodesStore[id] = { id, ...val };
              }),
            })),
          };
        }

        if (collName === "partnerSettlements") {
          return {
            ...makeQuery(Object.values(mockPartnerSettlementsStore)),
            doc: vi.fn((id: string) => ({
              get: vi.fn(async () => ({
                exists: Boolean(mockPartnerSettlementsStore[id]),
                id,
                data: () => mockPartnerSettlementsStore[id],
              })),
              set: vi.fn(async (val: any) => {
                mockPartnerSettlementsStore[id] = { id, ...val };
              }),
            })),
          };
        }

        if (collName === "consultationRequests") {
          return {
            ...makeQuery(Object.values(mockConsultationsStore)),
            doc: vi.fn((id: string) => ({
              get: vi.fn(async () => ({
                exists: Boolean(mockConsultationsStore[id]),
                id,
                data: () => mockConsultationsStore[id],
              })),
              set: vi.fn(async (val: any) => {
                mockConsultationsStore[id] = { id, ...val };
              }),
              update: vi.fn(async (val: any) => {
                mockConsultationsStore[id] = { ...(mockConsultationsStore[id] || {}), ...val };
              }),
            })),
          };
        }

        return {
          ...makeQuery([]),
          doc: vi.fn((id: string) => ({
            get: vi.fn(async () => ({ exists: false, data: () => null })),
            set: vi.fn(async () => undefined),
          })),
        };
      }),
    },
  };
});

const mockGetDecryptedBankAccountForExport = vi.fn();
vi.mock("./db/partnerBankAccounts.js", () => ({
  getDecryptedBankAccountForExport: (key: string) => mockGetDecryptedBankAccountForExport(key),
}));

vi.mock("./db/partnerReferrals.js", () => ({
  listReferralUsages: vi.fn(async () => usagesStore),
}));

vi.mock("./db/partnerSettings.js", () => ({
  getCommissionTable: vi.fn(async () => [
    { track: "contract", minCount: 0, perUnitKrw: 180000, label: "기본" },
  ]),
  getCommissionTiers: vi.fn(async () => [
    { track: "contract", minCount: 0, perUnitKrw: 180000, label: "기본" },
  ]),
  computeCommission: vi.fn(() => ({ grossAmount: 180000, contractPerUnit: 180000 })),
}));

vi.mock("./_core/supabase.js", () => ({
  isSupabaseConfigured: () => false,
  getSupabaseClient: () => ({}),
}));

vi.mock("./rateLimit.js", () => ({
  assertRateLimit: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("./db/autoAssign.js", () => ({
  checkDuplicateLead: vi.fn().mockResolvedValue({ isDuplicate: false }),
  autoAssignLead: vi.fn().mockResolvedValue({ assigned: false }),
  createConsultationAtomic: vi.fn(async (input: any) => {
    const id = await mockCreateRequest(input);
    mockConsultationsStore[id || "consultation-flow-id"] = { id, ...input };
    return {
      id: id || "consultation-flow-id",
      isDuplicate: false,
      portalToken: "tok",
      portalExpiresAt: new Date(),
      confirmationToken: "ctok",
    };
  }),
}));

vi.mock("./db/syncFailures.js", () => ({
  recordSyncFailure: vi.fn().mockResolvedValue(undefined),
}));

import { getPartnerPortalSummary } from "./db/partnerPortal.js";
import { confirmSettlement } from "./db/partnerSettlements.js";
import { validateReferralCode } from "./db/referrals.js";
import { consultationsRouter } from "./routers/consultations.js";
import * as dbMod from "./db.js";

describe("referralFlow integration tests (FX-REF1)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    for (const k of Object.keys(mockReferralCodesStore)) delete mockReferralCodesStore[k];
    for (const k of Object.keys(mockPartnerSettlementsStore)) delete mockPartnerSettlementsStore[k];
    for (const k of Object.keys(mockConsultationsStore)) delete mockConsultationsStore[k];
    for (const k of Object.keys(mockBankAccountsStore)) delete mockBankAccountsStore[k];
    usagesStore = [];
    mockCreateRequest.mockResolvedValue("consultation-lead-123");
    mockGetDecryptedBankAccountForExport.mockResolvedValue({
      bankName: "국민은행",
      accountNumber: "123-456-7890",
    });
  });

  // (a) ownerConsultationId 만 있는 코드로 getPartnerPortalSummary(신청서번호, 코드) -> FORBIDDEN 아님
  it("(a) ownerConsultationId 만 있는 코드로 getPartnerPortalSummary 호출 시 FORBIDDEN 없이 성공", async () => {
    mockReferralCodesStore["REF_APP_1"] = {
      id: "REF_APP_1",
      code: "REF_APP_1",
      ownerConsultationId: "CONSULT_001",
      enabled: true,
    };

    const res = await getPartnerPortalSummary("CONSULT_001", "REF_APP_1");
    expect(res).toBeDefined();
    expect(res.stats.leads).toBe(0);
  });

  // (b) 소유자 다른 신청서번호 -> FORBIDDEN 그대로
  it("(b) 소유자 다른 신청서번호로 getPartnerPortalSummary 호출 시 FORBIDDEN 발생", async () => {
    mockReferralCodesStore["REF_APP_1"] = {
      id: "REF_APP_1",
      code: "REF_APP_1",
      ownerConsultationId: "CONSULT_001",
      enabled: true,
    };

    await expect(getPartnerPortalSummary("CONSULT_OTHER", "REF_APP_1")).rejects.toThrow(
      "파트너 소유의 추천인 코드가 아닙니다."
    );
  });

  // (c) partnerSettlements 에 `partnerId: 코드` 문서가 있으면 포털 monthlySettlements 에 나온다
  it("(c) partnerSettlements 에 partnerId가 코드인 문서가 있으면 포털 monthlySettlements 에 반환된다", async () => {
    mockReferralCodesStore["REF_CODE_1"] = {
      id: "REF_CODE_1",
      code: "REF_CODE_1",
      partnerId: "CONSULT_001",
      enabled: true,
    };

    mockPartnerSettlementsStore["2026-08_REF_CODE_1"] = {
      id: "2026-08_REF_CODE_1",
      partnerId: "REF_CODE_1",
      yearMonth: "2026-08",
      contractsCount: 2,
      estimated: 360000,
      grossAmount: 360000,
      withholdingTax: 11880,
      netAmount: 348120,
      status: "confirmed",
    };

    const res = await getPartnerPortalSummary("CONSULT_001", "REF_CODE_1");
    expect(res.monthlySettlements).toHaveLength(1);
    expect(res.monthlySettlements[0].month).toBe("2026-08");
    expect(res.monthlySettlements[0].contracts).toBe(2);
  });

  // (d) 정산 확정 시 계좌 조회가 코드가 아니라 소유 신청서번호로 불린다(목 호출 인자 단언)
  it("(d) 정산 확정 시 getDecryptedBankAccountForExport가 코드가 아닌 소유 신청서 번호로 호출된다", async () => {
    mockReferralCodesStore["CW_CODE_99"] = {
      id: "CW_CODE_99",
      code: "CW_CODE_99",
      ownerConsultationId: "CONSULT_APP_99",
      enabled: true,
    };

    mockConsultationsStore["CONSULT_LEAD_WON"] = {
      id: "CONSULT_LEAD_WON",
      leadStage: "won",
    };

    usagesStore = [
      {
        id: "usage_1",
        referralCode: "CW_CODE_99",
        consultationId: "CONSULT_LEAD_WON",
        createdAt: new Date("2026-08-15T00:00:00Z"),
      },
    ];

    await confirmSettlement("2026-08", "manager-01", undefined, { partnerId: "CW_CODE_99" });

    expect(mockGetDecryptedBankAccountForExport).toHaveBeenCalledWith("CONSULT_APP_99");
    expect(mockPartnerSettlementsStore["2026-08_CW_CODE_99"]).toBeDefined();
    expect(mockPartnerSettlementsStore["2026-08_CW_CODE_99"].snapshot.bankName).toBe("국민은행");
  });

  // (e) validateReferralCode("qar18657") -> valid + code "QAR18657"
  it("(e) validateReferralCode 소문자 입력 시 대문자 정식 코드 반환", async () => {
    mockReferralCodesStore["QAR18657"] = {
      id: "QAR18657",
      code: "QAR18657",
      ownerName: "홍길동",
      enabled: true,
    };

    const res = await validateReferralCode("qar18657");
    expect(res.valid).toBe(true);
    expect(res.code).toBe("QAR18657");
    expect(res.ownerName).toBe("홍길동");
  });

  // (f) 상담 생성에 소문자 코드 -> 저장된 referralCode 와 recordReferralUsage 의 referralCode 가 "QAR18657", referralUsage 1회
  it("(f) 상담 생성 시 소문자 추천 코드를 입력하면 저장된 상담과 recordReferralUsage 모두 정식 코드로 기록", async () => {
    mockReferralCodesStore["QAR18657"] = {
      id: "QAR18657",
      code: "QAR18657",
      ownerName: "홍길동",
      enabled: true,
    };

    const spyUsage = vi.spyOn(dbMod, "recordReferralUsage").mockResolvedValue({ id: "use-1" } as any);

    const caller = consultationsRouter.createCaller({ req: { ip: "127.0.0.1" } } as any);
    await caller.create({
      idempotencyKey: "11111111-2222-4333-8444-555555555555",
      name: "고객님",
      phone: "010-1234-5678",
      preferredAt: new Date(Date.now() + 3600000).toISOString(),
      consent: true,
      referralCode: "qar18657",
      planJson: {
        productIds: ["purifier-1"],
        monthlyTotal: 30000,
      },
    });

    expect(mockCreateRequest).toHaveBeenCalled();
    const savedInput = mockCreateRequest.mock.calls[0][0];
    expect(savedInput.referralCode).toBe("QAR18657");

    expect(spyUsage).toHaveBeenCalledTimes(1);
    expect(spyUsage).toHaveBeenCalledWith(
      expect.objectContaining({
        referralCode: "QAR18657",
        consultationId: "consultation-lead-123",
      })
    );
  });

  // (g) 무효 코드 -> referralUsage 0회, 입력값 저장
  it("(g) 무효 코드 입력 시 referralUsage 기록 0회, 원본 입력값 저장", async () => {
    const spyUsage = vi.spyOn(dbMod, "recordReferralUsage").mockResolvedValue({ id: "use-1" } as any);

    const caller = consultationsRouter.createCaller({ req: { ip: "127.0.0.1" } } as any);
    await caller.create({
      idempotencyKey: "22222222-3333-4444-8555-666666666666",
      name: "무효고객님",
      phone: "010-9876-5432",
      preferredAt: new Date(Date.now() + 3600000).toISOString(),
      consent: true,
      referralCode: "invalid_code_xyz",
      planJson: {
        productIds: ["purifier-1"],
        monthlyTotal: 30000,
      },
    });

    expect(mockCreateRequest).toHaveBeenCalled();
    const savedInput = mockCreateRequest.mock.calls[0][0];
    expect(savedInput.referralCode).toBe("invalid_code_xyz");
    expect(spyUsage).not.toHaveBeenCalled();
  });
});

import { describe, it, expect, vi, beforeEach } from "vitest";
import { SpecialCodeSchema } from "../shared/pricing.js";
import { isSpecialCodeValid } from "./db/specialCodes.js";
import { ymdKst } from "../shared/kst.js";

const mockSpecialCodesStore = new Map<string, any>();
const mockCreateRequest = vi.fn();
let createWriteCount = 0;

vi.mock("./_core/firestore.js", () => {
  return {
    firestore: {
      collection: vi.fn((colName: string) => {
        if (colName === "special_codes" || colName === "specialCodes") {
          return {
            doc: vi.fn((code: string) => ({
              id: code,
              get: vi.fn(async () => {
                const exists = mockSpecialCodesStore.has(code);
                return {
                  exists,
                  id: code,
                  data: () => mockSpecialCodesStore.get(code),
                };
              }),
              create: vi.fn(async (data: any) => {
                if (mockSpecialCodesStore.has(code)) {
                  const err: any = new Error(`Document already exists: ${code}`);
                  err.code = 6; // ALREADY_EXISTS
                  throw err;
                }
                createWriteCount++;
                mockSpecialCodesStore.set(code, data);
              }),
              set: vi.fn(async (data: any, options?: any) => {
                if (options?.merge && mockSpecialCodesStore.has(code)) {
                  mockSpecialCodesStore.set(code, {
                    ...mockSpecialCodesStore.get(code),
                    ...data,
                  });
                } else {
                  mockSpecialCodesStore.set(code, data);
                }
              }),
              update: vi.fn(async (data: any) => {
                if (!mockSpecialCodesStore.has(code)) {
                  const err: any = new Error(`Document not found: ${code}`);
                  err.code = 5; // NOT_FOUND
                  throw err;
                }
                mockSpecialCodesStore.set(code, {
                  ...mockSpecialCodesStore.get(code),
                  ...data,
                });
              }),
              delete: vi.fn(async () => {
                mockSpecialCodesStore.delete(code);
              }),
            })),
          };
        }
        return {
          doc: vi.fn((id: string) => ({
            id,
            get: vi.fn(async () => ({ exists: false })),
            set: vi.fn(async () => {}),
          })),
          add: vi.fn(async () => ({ id: "auto-id" })),
        };
      }),
    },
  };
});

vi.mock("./db.js", async (importOriginal) => {
  const actual = await importOriginal<Record<string, any>>();
  return {
    ...actual,
    createAuditLog: vi.fn(async () => {}),
    createConsultationRequest: (...args: any[]) => mockCreateRequest(...args),
    createConsultationActivity: vi.fn(async () => {}),
    getConsultationRequestById: vi.fn(),
    listUsers: vi.fn().mockResolvedValue([]),
    createOperatorNotification: vi.fn().mockResolvedValue(undefined),
    queueLeadAutomations: vi.fn().mockResolvedValue(undefined),
    recordReferralUsage: vi.fn().mockResolvedValue(undefined),
    validateReferralCode: vi.fn().mockResolvedValue({ valid: false }),
  };
});

vi.mock("./db/autoAssign.js", () => ({
  checkDuplicateLead: vi.fn().mockResolvedValue({ isDuplicate: false }),
  autoAssignLead: vi.fn().mockResolvedValue(undefined),
  createConsultationAtomic: vi.fn(async (input: any) => {
    await mockCreateRequest(input);
    return {
      id: input?.idempotencyKey || "test-id",
      isDuplicate: false,
      portalToken: "tok",
      portalExpiresAt: new Date(),
      confirmationToken: "c-tok",
    };
  }),
}));

vi.mock("./rateLimit.js", () => ({
  assertRateLimit: vi.fn().mockResolvedValue(undefined),
  assertPublicIpLimit: vi.fn().mockResolvedValue(undefined),
}));

import { pricingRulesRouter } from "./routers/pricingRules.js";
import { consultationsRouter } from "./routers/consultations.js";

describe("PL-B6e-3: Special codes integrity & consultations normalization", () => {
  beforeEach(() => {
    mockSpecialCodesStore.clear();
    mockCreateRequest.mockClear();
    createWriteCount = 0;
    vi.clearAllMocks();
  });

  const presidentCtx: any = {
    user: { id: "p-1", openId: "p-open-id", role: "president", name: "대표", email: "p@c.kr" },
  };

  const baseSpecialCode = {
    code: "VIP2026",
    label: "VIP 임직원",
    channel: "special" as const,
    validFrom: "2026-01-01",
    validTo: "2026-12-31",
    active: true,
  };

  it("같은 코드 두 번 create → 두 번째 CONFLICT·쓰기 0", async () => {
    const caller = pricingRulesRouter.createCaller(presidentCtx);
    const first = await caller.specialCodes.create(baseSpecialCode);
    expect(first).toEqual({ success: true });
    expect(createWriteCount).toBe(1);

    const countBeforeSecond = createWriteCount;
    await expect(caller.specialCodes.create(baseSpecialCode)).rejects.toMatchObject({
      code: "CONFLICT",
    });
    expect(createWriteCount).toBe(countBeforeSecond);
  });

  it("'ab' → 'AB' 로 저장", async () => {
    const caller = pricingRulesRouter.createCaller(presidentCtx);
    await caller.specialCodes.create({
      ...baseSpecialCode,
      code: "ab",
    });
    expect(mockSpecialCodesStore.has("AB")).toBe(true);
    expect(mockSpecialCodesStore.get("AB").code).toBe("AB");
  });

  it("'A' ·'한글'·'A/B' 거부", () => {
    expect(SpecialCodeSchema.safeParse({ ...baseSpecialCode, code: "A" }).success).toBe(false);
    expect(SpecialCodeSchema.safeParse({ ...baseSpecialCode, code: "한글" }).success).toBe(false);
    expect(SpecialCodeSchema.safeParse({ ...baseSpecialCode, code: "A/B" }).success).toBe(false);
  });

  it("validFrom '2026-02-30' 거부", () => {
    expect(SpecialCodeSchema.safeParse({ ...baseSpecialCode, validFrom: "2026-02-30" }).success).toBe(false);
  });

  it("validFrom > validTo 거부", () => {
    expect(
      SpecialCodeSchema.safeParse({
        ...baseSpecialCode,
        validFrom: "2026-12-31",
        validTo: "2026-01-01",
      }).success
    ).toBe(false);
  });

  it("동시 create 2요청(같은 코드) → 1건 성공·1건 CONFLICT", async () => {
    const caller = pricingRulesRouter.createCaller(presidentCtx);
    const results = await Promise.allSettled([
      caller.specialCodes.create({ ...baseSpecialCode, code: "RACE_CODE" }),
      caller.specialCodes.create({ ...baseSpecialCode, code: "RACE_CODE" }),
    ]);

    const fulfilled = results.filter((r) => r.status === "fulfilled");
    const rejected = results.filter((r) => r.status === "rejected");
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect((rejected[0] as PromiseRejectedResult).reason?.code).toBe("CONFLICT");
  });

  describe("날짜 판정 함수 (isSpecialCodeValid)", () => {
    it("validTo 가 오늘인 코드: KST 00:00·23:59 각각 유효, 다음 날 00:00 무효", () => {
      // 2026-05-10
      const codeData = { active: true, validFrom: "2026-05-01", validTo: "2026-05-10" };
      // KST 00:00 (UTC 2026-05-09T15:00:00Z)
      const kst0000 = new Date("2026-05-09T15:00:00.000Z");
      expect(isSpecialCodeValid(codeData, kst0000)).toBe(true);

      // KST 23:59 (UTC 2026-05-10T14:59:00.000Z)
      const kst2359 = new Date("2026-05-10T14:59:00.000Z");
      expect(isSpecialCodeValid(codeData, kst2359)).toBe(true);

      // 다음 날 KST 00:00 (UTC 2026-05-10T15:00:00.000Z)
      const nextDayKst0000 = new Date("2026-05-10T15:00:00.000Z");
      expect(isSpecialCodeValid(codeData, nextDayKst0000)).toBe(false);
    });

    it("validFrom 이 오늘: KST 00:00 유효", () => {
      const codeData = { active: true, validFrom: "2026-05-10", validTo: "2026-05-20" };
      const kst0000 = new Date("2026-05-09T15:00:00.000Z"); // 2026-05-10 00:00 KST
      expect(isSpecialCodeValid(codeData, kst0000)).toBe(true);

      // 어제 23:59 KST
      const yesterdayKst = new Date("2026-05-09T14:59:00.000Z");
      expect(isSpecialCodeValid(codeData, yesterdayKst)).toBe(false);
    });
  });

  describe("상담 접수 (consultations.create) 정규화 & 검증", () => {
    const baseQuote = {
      rulesVersion: 1,
      channel: "special" as const,
      specialCode: "VIP",
      items: [],
      summary: {} as any,
      validUntil: new Date(Date.now() + 86400000).toISOString(),
    };

    const baseLeadInput = {
      idempotencyKey: "22222222-2222-4222-8222-222222222222",
      name: "고객",
      phone: "010-9999-8888",
      preferredAt: new Date(Date.now() + 3600000).toISOString(),
      consent: true as const,
      planJson: { productIds: ["p1"], monthlyTotal: 10000, term: "3년" },
    };

    it("상담 접수: validFrom 이 내일인 코드 → specialCode 제거·channel general", async () => {
      // 내일 코드
      const tomorrow = ymdKst(new Date(Date.now() + 86400000));
      const dayAfter = ymdKst(new Date(Date.now() + 86400000 * 5));
      mockSpecialCodesStore.set("FUTURE_CODE", {
        code: "FUTURE_CODE",
        active: true,
        validFrom: tomorrow,
        validTo: dayAfter,
      });

      const caller = consultationsRouter.createCaller({ req: { ip: "127.0.0.1" } } as any);
      await caller.create({
        ...baseLeadInput,
        quoteSnapshot: { ...baseQuote, specialCode: "FUTURE_CODE" },
        specialCode: "FUTURE_CODE",
      });

      expect(mockCreateRequest).toHaveBeenCalledTimes(1);
      const saved = mockCreateRequest.mock.calls[0][0];
      expect(saved.specialCode).toBeUndefined();
      expect(saved.quoteSnapshot.channel).toBe("general");
      expect(saved.quoteSnapshot.specialCode).toBeUndefined();
    });

    it("상담 접수: 소문자 코드 입력 → 대문자 문서로 인정", async () => {
      mockSpecialCodesStore.set("LOWER_TEST", {
        code: "LOWER_TEST",
        active: true,
        validFrom: "2020-01-01",
        validTo: "2099-12-31",
      });

      const caller = consultationsRouter.createCaller({ req: { ip: "127.0.0.1" } } as any);
      await caller.create({
        ...baseLeadInput,
        quoteSnapshot: { ...baseQuote, specialCode: "lower_test" },
        specialCode: "lower_test",
      });

      expect(mockCreateRequest).toHaveBeenCalledTimes(1);
      const saved = mockCreateRequest.mock.calls[0][0];
      expect(saved.specialCode).toBe("LOWER_TEST");
      expect(saved.quoteSnapshot.specialCode).toBe("LOWER_TEST");
      expect(saved.quoteSnapshot.channel).toBe("special");
    });

    it("상담 접수: validTo 어제 → 제거(기존 단언 유지)", async () => {
      mockSpecialCodesStore.set("EXPIRED_CODE", {
        code: "EXPIRED_CODE",
        active: true,
        validFrom: "2020-01-01",
        validTo: "2020-01-02",
      });

      const caller = consultationsRouter.createCaller({ req: { ip: "127.0.0.1" } } as any);
      await caller.create({
        ...baseLeadInput,
        quoteSnapshot: { ...baseQuote, specialCode: "EXPIRED_CODE" },
        specialCode: "EXPIRED_CODE",
      });

      expect(mockCreateRequest).toHaveBeenCalledTimes(1);
      const saved = mockCreateRequest.mock.calls[0][0];
      expect(saved.specialCode).toBeUndefined();
      expect(saved.quoteSnapshot.channel).toBe("general");
    });

    it("상담 접수: 최상위 specialCode 없음 + quoteSnapshot {channel:'special', specialCode:'VIP'} → 저장 문서 channel general·specialCode 없음", async () => {
      const caller = consultationsRouter.createCaller({ req: { ip: "127.0.0.1" } } as any);
      await caller.create({
        ...baseLeadInput,
        quoteSnapshot: { ...baseQuote, specialCode: "VIP", channel: "special" },
      });

      expect(mockCreateRequest).toHaveBeenCalledTimes(1);
      const saved = mockCreateRequest.mock.calls[0][0];
      expect(saved.specialCode).toBeUndefined();
      expect(saved.quoteSnapshot.channel).toBe("general");
      expect(saved.quoteSnapshot.specialCode).toBeUndefined();
    });

    it("상담 접수: 최상위 '  ' 도 같음", async () => {
      const caller = consultationsRouter.createCaller({ req: { ip: "127.0.0.1" } } as any);
      await caller.create({
        ...baseLeadInput,
        specialCode: "   ",
        quoteSnapshot: { ...baseQuote, specialCode: "VIP", channel: "special" },
      });

      expect(mockCreateRequest).toHaveBeenCalledTimes(1);
      const saved = mockCreateRequest.mock.calls[0][0];
      expect(saved.specialCode).toBeUndefined();
      expect(saved.quoteSnapshot.channel).toBe("general");
      expect(saved.quoteSnapshot.specialCode).toBeUndefined();
    });

    it("상담 접수: 최상위 'vip'(유효) + 스냅샷 'OTHER' → 저장 스냅샷 specialCode 'VIP'", async () => {
      mockSpecialCodesStore.set("VIP", {
        code: "VIP",
        active: true,
        validFrom: "2020-01-01",
        validTo: "2099-12-31",
      });

      const caller = consultationsRouter.createCaller({ req: { ip: "127.0.0.1" } } as any);
      await caller.create({
        ...baseLeadInput,
        specialCode: "vip",
        quoteSnapshot: { ...baseQuote, specialCode: "OTHER", channel: "special" },
      });

      expect(mockCreateRequest).toHaveBeenCalledTimes(1);
      const saved = mockCreateRequest.mock.calls[0][0];
      expect(saved.specialCode).toBe("VIP");
      expect(saved.quoteSnapshot.specialCode).toBe("VIP");
      expect(saved.quoteSnapshot.channel).toBe("special");
    });
  });
});

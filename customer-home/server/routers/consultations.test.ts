import { describe, expect, it, vi, beforeEach } from "vitest";

const mockCreateRequest = vi.fn();
const mockCreateActivity = vi.fn();
const mockSpecialCodeGet = vi.fn();

vi.mock("../_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn((name: string) => {
      if (name === "special_codes") {
        return {
          doc: vi.fn(() => ({
            get: mockSpecialCodeGet,
          })),
        };
      }
      return {
        doc: vi.fn(() => ({
          get: vi.fn().mockResolvedValue({ exists: false }),
          set: vi.fn().mockResolvedValue(undefined),
        })),
      };
    }),
  },
}));

vi.mock("../rateLimit.js", () => ({
  assertRateLimit: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("../db.js", () => ({
  createConsultationRequest: (...args: any[]) => mockCreateRequest(...args),
  createConsultationActivity: (...args: any[]) => mockCreateActivity(...args),
  getConsultationRequestById: vi.fn(),
  listUsers: vi.fn().mockResolvedValue([]),
  createOperatorNotification: vi.fn().mockResolvedValue(undefined),
  queueLeadAutomations: vi.fn().mockResolvedValue(undefined),
  recordReferralUsage: vi.fn().mockResolvedValue(undefined),
  validateReferralCode: vi.fn().mockResolvedValue({ valid: false }),
}));

vi.mock("../db/autoAssign.js", () => ({
  checkDuplicateLead: vi.fn().mockResolvedValue({ isDuplicate: false }),
  autoAssignLead: vi.fn().mockResolvedValue(undefined),
  createConsultationAtomic: vi.fn(async (input: any) => {
    const payload: any = { ...input };
    if (payload.specialCode === undefined) delete payload.specialCode;
    const cid = await mockCreateRequest(payload);
    return { id: cid || "consultation-hotfix22-lead-id", isDuplicate: false, portalToken: "pt-tok", portalExpiresAt: new Date(), confirmationToken: "ct-tok" };
  }),
}));

vi.mock("../_core/supabase.js", () => ({
  isSupabaseConfigured: () => false,
  getSupabaseClient: () => ({}),
}));

import { consultationsRouter } from "./consultations.js";

describe("HOTFIX22: consultations router - 특판 코드 미존재/무효 시 undefined 방지 검증", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockCreateRequest.mockResolvedValue("consultation-hotfix22-lead-id");
  });

  it("존재하지 않는 특판코드로 상담 생성 시 성공하고, 저장된 payload에 specialCode 키가 없으며 channel === 'general'", async () => {
    // 특판 코드가 존재하지 않음 ({ exists: false })
    mockSpecialCodeGet.mockResolvedValueOnce({
      exists: false,
    });

    const caller = consultationsRouter.createCaller({ req: { ip: "127.0.0.1" } } as any);
    const result = await caller.create({
      idempotencyKey: "22222222-2222-4222-8222-222222222222",
      name: "특판신청자",
      phone: "010-3333-4444",
      preferredAt: new Date(Date.now() + 3600000).toISOString(),
      consent: true,
      planJson: {
        productIds: ["p-icon"],
        monthlyTotal: 31900,
        term: "5년",
        items: [{ productId: "p-icon", monthlyFee: 31900 }],
      },
      quoteSnapshot: {
        rulesVersion: 1,
        channel: "special",
        specialCode: "INVALID_SPECIAL_2026",
        monthlyFee: 31900,
        items: [{ productId: "p-icon", monthlyFee: 31900 }],
      },
      specialCode: "INVALID_SPECIAL_2026",
    });

    expect(result.id).toBe("consultation-hotfix22-lead-id");
    expect(mockCreateRequest).toHaveBeenCalledTimes(1);

    const savedPayload = mockCreateRequest.mock.calls[0][0];

    // 1. channel은 "general"로 강제 변경되어야 함
    expect(savedPayload.quoteSnapshot.channel).toBe("general");

    // 2. quoteSnapshot 내에 specialCode 키가 없어야 함 (undefined 키 제거)
    expect("specialCode" in savedPayload.quoteSnapshot).toBe(false);

    // 3. 최상위 페이로드에도 specialCode 키가 없어야 함
    expect("specialCode" in savedPayload).toBe(false);

    // 4. 페이로드 전체에 undefined 값이 없어야 함
    function checkNoUndefined(obj: any, path = "payload") {
      if (obj === undefined) throw new Error(`Found undefined at ${path}`);
      if (obj === null || typeof obj !== "object" || obj instanceof Date) return;
      for (const k of Object.keys(obj)) {
        if (obj[k] === undefined) throw new Error(`Found undefined property '${k}' at ${path}`);
        checkNoUndefined(obj[k], `${path}.${k}`);
      }
    }
    expect(() => checkNoUndefined(savedPayload)).not.toThrow();
  });
});

describe("HONEYPOT-WIRING: consultations router - 허니팟(website) 봇 유입 차단 검증", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockCreateRequest.mockResolvedValue("consultation-honeypot-lead-id");
  });

  const baseInput = {
    name: "테스트고객",
    phone: "010-1234-5678",
    preferredAt: new Date(Date.now() + 3600000).toISOString(),
    consent: true,
    planJson: {
      productIds: ["p-icon"],
      monthlyTotal: 31900,
      term: "5년",
      items: [{ productId: "p-icon", monthlyFee: 31900 }],
    },
    quoteSnapshot: {
      rulesVersion: 1,
      channel: "general" as const,
      monthlyFee: 31900,
      items: [{ productId: "p-icon", monthlyFee: 31900 }],
    },
  };

  it("시험 1: website에 스팸 URL 입력 시 가짜 성공 응답을 반환하고 Firestore 쓰기 0회", async () => {
    const caller = consultationsRouter.createCaller({ req: { ip: "127.0.0.1" } } as any);
    const result = await caller.create({
      ...baseInput,
      idempotencyKey: "11111111-1111-4111-8111-111111111111",
      website: "http://spam.example",
    });

    expect(result.id).toBe("consultation-ok");
    expect(result.portalToken).toBe("ok");
    expect(mockCreateRequest).toHaveBeenCalledTimes(0);
    expect(mockCreateActivity).toHaveBeenCalledTimes(0);
  });

  it("시험 2: website가 빈 문자열이면 정상 처리된다 (차단 아님)", async () => {
    const caller = consultationsRouter.createCaller({ req: { ip: "127.0.0.1" } } as any);
    const result = await caller.create({
      ...baseInput,
      idempotencyKey: "22222222-2222-4222-8222-222222222222",
      website: "",
    });

    expect(result.id).toBe("consultation-honeypot-lead-id");
    expect(mockCreateRequest).toHaveBeenCalledTimes(1);
  });

  it("시험 3: website 키가 없으면 정상 처리된다", async () => {
    const caller = consultationsRouter.createCaller({ req: { ip: "127.0.0.1" } } as any);
    const result = await caller.create({
      ...baseInput,
      idempotencyKey: "33333333-3333-4333-8333-333333333333",
    });

    expect(result.id).toBe("consultation-honeypot-lead-id");
    expect(mockCreateRequest).toHaveBeenCalledTimes(1);
  });

  it("시험 4: website가 공백만 있으면 정상 처리된다 (trim 후 판정)", async () => {
    const caller = consultationsRouter.createCaller({ req: { ip: "127.0.0.1" } } as any);
    const result = await caller.create({
      ...baseInput,
      idempotencyKey: "44444444-4444-4444-8444-444444444444",
      website: "   ",
    });

    expect(result.id).toBe("consultation-honeypot-lead-id");
    expect(mockCreateRequest).toHaveBeenCalledTimes(1);
  });
});

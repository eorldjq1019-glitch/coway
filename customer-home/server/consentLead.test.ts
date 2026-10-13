import { describe, expect, it, vi, beforeEach } from "vitest";

const mockCreateRequest = vi.fn();
let mockDocs: any[] = [];

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn((colName: string) => {
      if (colName === "special_codes") {
        return { doc: vi.fn(() => ({ get: vi.fn().mockResolvedValue({ exists: false }) })) };
      }
      return {
        where: vi.fn().mockReturnThis(),
        orderBy: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnThis(),
        get: vi.fn(async () => ({
          docs: mockDocs.map((d) => ({ id: d.id, data: () => d })),
          size: mockDocs.length,
        })),
        doc: vi.fn(() => ({
          get: vi.fn().mockResolvedValue({ exists: false }),
          set: vi.fn().mockResolvedValue(undefined),
          update: vi.fn().mockResolvedValue(undefined),
        })),
      };
    }),
  },
}));

vi.mock("./rateLimit.js", () => ({
  assertRateLimit: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("./db/rateGuard.js", () => ({
  rateGuard: {
    checkPhoneRateGuard: vi.fn().mockResolvedValue({ allowed: true }),
  },
}));

vi.mock("./db.js", () => ({
  createConsultationRequest: (...args: any[]) => mockCreateRequest(...args),
  createConsultationActivity: vi.fn().mockResolvedValue(undefined),
  getConsultationRequestById: vi.fn(),
  listUsers: vi.fn().mockResolvedValue([]),
  createOperatorNotification: vi.fn().mockResolvedValue(undefined),
  queueLeadAutomations: vi.fn().mockResolvedValue(undefined),
  recordReferralUsage: vi.fn().mockResolvedValue(undefined),
  validateReferralCode: vi.fn().mockResolvedValue({ valid: false }),
  createAuditLog: vi.fn().mockResolvedValue("log-1"),
}));

import { createHash } from "node:crypto";
vi.mock("./db/autoAssign.js", () => ({
  checkDuplicateLead: vi.fn().mockResolvedValue({ isDuplicate: false }),
  autoAssignLead: vi.fn().mockResolvedValue(undefined),
  createConsultationAtomic: vi.fn().mockImplementation(async (input: any) => {
    const now = input.now || new Date();
    const payload = {
      ...input,
      marketingConsentAt: input.marketingConsent ? now : null,
      nightConsentAt: input.nightConsent ? now : null,
    };
    await mockCreateRequest(payload);
    return {
      id: input?.idempotencyKey || "test-lead-consent-id",
      isDuplicate: false,
      portalToken: "pt-" + Math.random().toString(36).slice(2),
      portalExpiresAt: new Date(now.getTime() + 86400000),
      confirmationToken: "ct-" + Math.random().toString(36).slice(2),
    };
  }),
}));

vi.mock("./db/legalDocs.js", () => {
  const doc = (docId: string) => ({
    docId,
    title: "개인정보처리방침",
    version: 3,
    contentMd: "개인정보처리방침 원문 본문 내용입니다.",
    effectiveDate: "2026-09-01",
    updatedAt: "2026-09-01T00:00:00.000Z",
    updatedBy: "admin",
  });
  return {
    getLegalDoc: vi.fn(async (docId: string) => doc(docId)),
    getEffectiveLegalDoc: vi.fn(async (docId: string) => ({ ...doc(docId), upcoming: null })),
  };
});

vi.mock("./_core/supabase.js", () => ({
  isSupabaseConfigured: () => false,
  getSupabaseClient: () => ({}),
}));

import { consultationsRouter } from "./routers/consultations.js";
import { leadInboxRouter } from "./routers/leadInbox.js";

describe("HOTFIX19-A: 상담 접수 야간 동의 및 관리자 마케팅 동의 필터 검증", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockCreateRequest.mockResolvedValue("test-lead-consent-id");
    mockDocs = [
      { id: "lead-1", customerName: "동의고객", marketingConsentAt: "2026-09-07T00:00:00.000Z", status: "new" },
      { id: "lead-2", customerName: "미동의고객", marketingConsentAt: null, status: "new" },
    ];
  });

  it("1. consultations.create 호출 시 marketingConsent=true이면 marketingConsentAt에 날짜가 저장되고 nightConsentAt은 null이다", async () => {
    const caller = consultationsRouter.createCaller({ req: { ip: "127.0.0.1" } } as any);
    await caller.create({
      idempotencyKey: "11111111-1111-4111-8111-111111111111",
      name: "테스트고객",
      phone: "010-5555-6666",
      consent: true,
      planJson: { productIds: ["p1"], monthlyTotal: 29900 },
      marketingConsent: true,
      preferredAt: new Date(Date.now() + 86400000).toISOString(),
    });

    expect(mockCreateRequest).toHaveBeenCalled();
    const passedArg = mockCreateRequest.mock.calls[0][0];
    expect(passedArg.marketingConsentAt).not.toBeNull();
    expect(passedArg.nightConsentAt).toBeNull();
  });

  it("2. consultations.create 호출 시 marketingConsent=false이면 marketingConsentAt과 nightConsentAt은 null이다", async () => {
    const caller = consultationsRouter.createCaller({ req: { ip: "127.0.0.1" } } as any);
    await caller.create({
      idempotencyKey: "22222222-2222-4222-8222-222222222222",
      name: "테스트고객2",
      phone: "010-7777-8888",
      consent: true,
      planJson: { productIds: ["p1"], monthlyTotal: 29900 },
      marketingConsent: false,
      preferredAt: new Date(Date.now() + 86400000).toISOString(),
    });

    expect(mockCreateRequest).toHaveBeenCalled();
    const passedArg = mockCreateRequest.mock.calls[0][0];
    expect(passedArg.marketingConsentAt).toBeNull();
    expect(passedArg.nightConsentAt).toBeNull();
  });

  it("3. leadInbox.list 호출 시 marketingConsent=true이면 마케팅 동의자만 필터링된다", async () => {
    const caller = leadInboxRouter.createCaller({
      user: { openId: "agent-test", role: "agent", branchId: "gangnam" },
    } as any);

    const res = await caller.list({ marketingConsent: true });
    expect(res.items.length).toBe(1);
    expect(res.items[0].id).toBe("lead-1");
  });

  it("4. leadInbox.list 호출 시 marketingConsent 필터가 없으면 전체 목록이 반환된다", async () => {
    const caller = leadInboxRouter.createCaller({
      user: { openId: "agent-test", role: "agent", branchId: "gangnam" },
    } as any);

    const res = await caller.list({});
    expect(res.items.length).toBe(2);
  });

  it("5. consultations.create 호출 시 legal_docs/privacy_policy에서 버전과 해시가 채워진다", async () => {
    const caller = consultationsRouter.createCaller({ req: { ip: "127.0.0.1" } } as any);
    await caller.create({
      idempotencyKey: "33333333-3333-4333-8333-333333333333",
      name: "버전검증고객",
      phone: "010-8888-9999",
      consent: true,
      planJson: { productIds: ["p1"], monthlyTotal: 29900 },
      preferredAt: new Date(Date.now() + 86400000).toISOString(),
    });

    expect(mockCreateRequest).toHaveBeenCalled();
    const calls = mockCreateRequest.mock.calls;
    const passedArg = calls[calls.length - 1][0];
    const expectedHash = createHash("sha256").update("개인정보처리방침 원문 본문 내용입니다.").digest("hex");
    expect(passedArg.consentVersion).toBe("3");
    expect(passedArg.consentTextHash).toBe(expectedHash);
  });
});

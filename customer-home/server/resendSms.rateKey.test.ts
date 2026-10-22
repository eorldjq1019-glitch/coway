import { describe, expect, it, vi, beforeEach } from "vitest";
import { computePhoneHash, encryptLeadField } from "./db/leadCrypto.js";

const mockConsultationDocs = new Map<string, any>();
const rateLimitCalls: { key: string; opts?: any }[] = [];

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn((colName: string) => ({
      _colName: colName,
      doc: vi.fn((id: string) => ({
        _isDoc: true,
        id,
        colName,
        get: vi.fn(async () => {
          if (mockConsultationDocs.has(id)) {
            return {
              exists: true,
              data: () => mockConsultationDocs.get(id),
            };
          }
          return { exists: false, data: () => undefined };
        }),
      })),
    })),
    runTransaction: vi.fn(),
  },
}));

vi.mock("./rateLimit.js", () => ({
  assertRateLimit: vi.fn(async (key: string, opts?: any) => {
    rateLimitCalls.push({ key, opts });
  }),
}));

vi.mock("./db.js", () => ({
  queueLeadAutomations: vi.fn().mockResolvedValue({ createdCount: 1 }),
  createConsultationActivity: vi.fn().mockResolvedValue(undefined),
  createConsultationRequest: vi.fn(),
  getConsultationRequestById: vi.fn(),
  listUsers: vi.fn().mockResolvedValue([]),
  createOperatorNotification: vi.fn().mockResolvedValue(undefined),
  recordReferralUsage: vi.fn().mockResolvedValue(undefined),
  validateReferralCode: vi.fn(),
}));

vi.mock("./_core/monitoring.js", () => ({
  captureServerError: vi.fn(),
}));

vi.mock("./_core/supabase.js", () => ({
  isSupabaseConfigured: () => false,
  getSupabaseClient: () => ({}),
}));

vi.mock("./db/autoAssign.js", () => ({
  autoAssignLead: vi.fn(),
  createConsultationAtomic: vi.fn(),
}));

vi.mock("./db/legalDocs.js", () => ({
  getLegalDoc: vi.fn().mockResolvedValue(null),
}));

import { consultationsRouter } from "./routers/consultations.js";

describe("PH26 & PL-W1A: 문자 재발송 레이트리밋 키 검증 (resendSms.rateKey.test.ts)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockConsultationDocs.clear();
    rateLimitCalls.length = 0;
  });

  it("① resendSms 호출 시 IP 레이트리밋과 전화번호 해시 레이트리밋이 적용되며 평문 번호를 포함하지 않는다", async () => {
    const rawPhone = "010-1234-5678";
    const plainNormPhone = "01012345678";
    mockConsultationDocs.set("consult-resend-001", {
      name: "테스트고객",
      phone: encryptLeadField(rawPhone),
    });

    const caller = consultationsRouter.createCaller({ req: { ip: "127.0.0.1" } as any, user: null });
    const res = await caller.create({
      action: "resendSms",
      consultationId: "consult-resend-001",
    });

    expect(res.success).toBe(true);
    expect(res.id).toBe("");
    expect(rateLimitCalls.length).toBe(2);
    expect(rateLimitCalls[0]?.key).toBe("resend-sms-ip:127.0.0.1");

    const phoneRateCall = rateLimitCalls.find((c) => !c.key.startsWith("resend-sms-ip:"));
    expect(phoneRateCall).toBeDefined();
    const rateKey = phoneRateCall?.key ?? "";
    // ① resend-sms: 로 시작
    expect(rateKey.startsWith("resend-sms:")).toBe(true);

    // ② 평문 번호(숫자 11자리 또는 하이픈 포함 번호)를 포함하지 않음
    expect(rateKey.includes(rawPhone)).toBe(false);
    expect(rateKey.includes(plainNormPhone)).toBe(false);
    expect(/\d{11}/.test(rateKey)).toBe(false);

    // 정확한 해시 키 일치 검증
    const expectedHash = computePhoneHash(plainNormPhone);
    expect(rateKey).toBe(`resend-sms:${expectedHash}`);
  });

  it("② 같은 번호로 두 번 호출하면 같은 키, 다른 번호면 다른 키가 전달된다", async () => {
    const rawPhoneA = "010-1234-5678";
    const rawPhoneB = "010-9876-5432";

    mockConsultationDocs.set("consult-phone-a1", {
      name: "고객A1",
      phone: encryptLeadField(rawPhoneA),
    });
    mockConsultationDocs.set("consult-phone-a2", {
      name: "고객A2",
      phone: rawPhoneA, // 평문 문서도 동일 처리
    });
    mockConsultationDocs.set("consult-phone-b", {
      name: "고객B",
      phone: encryptLeadField(rawPhoneB),
    });

    const caller = consultationsRouter.createCaller({ req: { ip: "127.0.0.1" } as any, user: null });

    await caller.create({ action: "resendSms", consultationId: "consult-phone-a1" });
    await caller.create({ action: "resendSms", consultationId: "consult-phone-a2" });
    await caller.create({ action: "resendSms", consultationId: "consult-phone-b" });

    const phoneCalls = rateLimitCalls.filter((c) => !c.key.startsWith("resend-sms-ip:"));
    expect(phoneCalls.length).toBe(3);

    const keyA1 = phoneCalls[0]?.key;
    const keyA2 = phoneCalls[1]?.key;
    const keyB = phoneCalls[2]?.key;

    // 같은 번호면 같은 키
    expect(keyA1).toBe(keyA2);
    // 다른 번호면 다른 키
    expect(keyA1).not.toBe(keyB);
  });

  it("③ computePhoneHash 단위 검증: 동일 입력 결정론적 출력, 다른 입력 상이한 출력, 평문 미포함", () => {
    const phone1 = "01012345678";
    const phone2 = "01098765432";

    const hash1a = computePhoneHash(phone1);
    const hash1b = computePhoneHash(phone1);
    const hash2 = computePhoneHash(phone2);

    expect(hash1a).toBe(hash1b);
    expect(hash1a).not.toBe(hash2);
    expect(hash1a.includes(phone1)).toBe(false);
    expect(/\d{11}/.test(hash1a)).toBe(false);
    expect(/^[a-f0-9]{64}$/.test(hash1a)).toBe(true);
  });
});

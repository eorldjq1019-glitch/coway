import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  mockCreateSharedRentalPlan,
  mockGetActiveSharedRentalPlan,
  mockAddSharedPlanVote,
  mockStoreSensitiveEnvelope,
  mockBuildOrUpdateIntakePacket,
  mockSubmitSatisfaction,
  mockRecordPortalEvent,
  mockMarkPortalMessagesAsRead,
  mockGetConsultationRequestByPortalToken,
  mockSpecialCodeGet,
  mockReferralCodeGet,
} = vi.hoisted(() => ({
  mockCreateSharedRentalPlan: vi.fn().mockResolvedValue({ id: "plan-1" }),
  mockGetActiveSharedRentalPlan: vi.fn().mockResolvedValue(null),
  mockAddSharedPlanVote: vi.fn().mockResolvedValue({ id: "vote-1" }),
  mockStoreSensitiveEnvelope: vi.fn().mockResolvedValue({ envelopeId: "env-1", masked: "010-****-5678" }),
  mockBuildOrUpdateIntakePacket: vi.fn().mockResolvedValue({ id: "packet-1" }),
  mockSubmitSatisfaction: vi.fn().mockResolvedValue("survey-1"),
  mockRecordPortalEvent: vi.fn().mockResolvedValue(undefined),
  mockMarkPortalMessagesAsRead: vi.fn().mockResolvedValue({ updated: 1 }),
  mockGetConsultationRequestByPortalToken: vi.fn().mockResolvedValue({
    id: "consultation-1",
    name: "홍길동",
    portalToken: "123456789012345678901234",
  }),
  mockSpecialCodeGet: vi.fn().mockResolvedValue({
    exists: true,
    data: () => ({ code: "SPECIAL8", active: true }),
  }),
  mockReferralCodeGet: vi.fn().mockResolvedValue({
    empty: false,
    docs: [{ data: () => ({ enabled: true, code: "REF12345", partnerName: "파트너" }) }],
  }),
}));

vi.mock("./db/featureFlags.js", () => {
  const flags = [
    {
      key: "rrn_collection",
      name: "주민등록번호 수집",
      category: "SYSTEM",
      isEnabled: true,
      disabledMessage: "꺼짐",
      targetScope: "ADMIN_ONLY",
      updatedBy: "system",
      updatedAt: new Date(),
    },
  ];
  return {
    listFeatureFlags: vi.fn(async () => flags),
    listFeatureFlagsWithState: vi.fn(async () => ({ flags, state: "fresh" })),
  };
});

vi.mock("./db.js", () => ({
  createSharedRentalPlan: mockCreateSharedRentalPlan,
  getActiveSharedRentalPlan: mockGetActiveSharedRentalPlan,
  getConsultationRequestByPortalToken: mockGetConsultationRequestByPortalToken,
  touchConsultationPortal: vi.fn().mockResolvedValue(undefined),
  createAuditLog: vi.fn().mockResolvedValue({ id: "audit-1" }),
}));

vi.mock("./db/crm.js", () => ({
  getConsultationRequestByPortalToken: mockGetConsultationRequestByPortalToken,
  getConsultationRequestById: vi.fn().mockResolvedValue({
    id: "consultation-1",
    name: "홍길동",
  }),
}));

vi.mock("./db/sharedPlans.js", () => ({
  addSharedPlanVote: mockAddSharedPlanVote,
  listSharedPlanVotes: vi.fn().mockResolvedValue([]),
}));

vi.mock("./db/sensitiveEnvelopes.js", () => ({
  storeSensitiveEnvelope: mockStoreSensitiveEnvelope,
  revealSensitiveEnvelope: vi.fn(),
  getSensitiveRetentionDays: vi.fn(),
}));

vi.mock("./db/intakePackets.js", () => ({
  getIntakePacket: vi.fn(),
  buildOrUpdateIntakePacket: mockBuildOrUpdateIntakePacket,
  submitIntakeToHq: vi.fn(),
  confirmHqTransferred: vi.fn(),
  updateLeadHqStage: vi.fn(),
}));

vi.mock("./db/satisfaction.js", () => ({
  submitSatisfaction: mockSubmitSatisfaction,
  getSatisfactionByConsultation: vi.fn(),
}));

vi.mock("./db/portalEvents.js", () => ({
  recordPortalEvent: mockRecordPortalEvent,
}));

vi.mock("./db/portalMessages.js", () => ({
  sendPortalMessage: vi.fn(),
  listPortalMessages: vi.fn().mockResolvedValue([]),
  markPortalMessagesAsRead: mockMarkPortalMessagesAsRead,
}));

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: (col: string) => {
      if (col === "special_codes") {
        return {
          doc: (_id: string) => ({
            get: mockSpecialCodeGet,
            set: vi.fn(),
            delete: vi.fn(),
          }),
        };
      }
      if (col === "referralCodes") {
        return {
          where: () => ({
            limit: () => ({
              get: mockReferralCodeGet,
            }),
          }),
        };
      }
      return {
        doc: () => ({ get: vi.fn(), set: vi.fn() }),
        where: () => ({ limit: () => ({ get: vi.fn() }) }),
        get: vi.fn(),
        add: vi.fn(),
      };
    },
  },
}));

import { sharePlanRouter } from "./routers/sharePlan.js";
import { intakeRouter } from "./routers/intake.js";
import { appointmentsRouter } from "./routers/appointments.js";
import { consultationPortalRouter } from "./routers/consultationPortal.js";
import { portalMessagesRouter } from "./routers/portalMessages.js";
import { pricingRulesRouter } from "./routers/pricingRules.js";
import { productsRouter } from "./routers/products.js";
import { resetRateLimitForTests } from "./rateLimit.js";

function makeContext(ip: string) {
  return {
    req: { ip, headers: {}, protocol: "https" } as any,
    res: { clearCookie: vi.fn() } as any,
    user: null,
  };
}

describe("FORM-ABUSE — 레이트리밋 및 입력 길이 상한 검증", () => {
  beforeEach(() => {
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
    resetRateLimitForTests();
    vi.clearAllMocks();
  });

  it("1. sharePlan.create 한도+1 회 호출 시 마지막 호출 거부 및 DB 쓰기 한도 횟수(10회) 제한", async () => {
    const caller = sharePlanRouter.createCaller(makeContext("192.168.10.1"));
    const planInput = {
      productIds: ["prod-1"],
      term: "36m",
      budget: "30000",
      monthlyTotal: 29900,
      brandMessage: "정수기 플랜 공유",
      expiresInDays: 7,
    };

    for (let i = 0; i < 10; i++) {
      const res = await caller.create(planInput);
      expect(res.token).toBeDefined();
    }

    await expect(caller.create(planInput)).rejects.toThrow(/요청이 너무 많습니다/);
    expect(mockCreateSharedRentalPlan).toHaveBeenCalledTimes(10);
  });

  it("2. intake.storeSensitive 한도+1 회 호출 시 거부 및 민감정보 저장 초과분 0회(총 10회)", async () => {
    const caller = intakeRouter.createCaller(makeContext("192.168.10.2"));
    const sensitiveInput = {
      portalToken: "123456789012345678901234",
      plainText: "010-1234-5678",
    };

    for (let i = 0; i < 10; i++) {
      await caller.storeSensitive(sensitiveInput);
    }

    await expect(caller.storeSensitive(sensitiveInput)).rejects.toThrow(/요청이 너무 많습니다/);
    expect(mockStoreSensitiveEnvelope).toHaveBeenCalledTimes(10);
  });

  it("3. sharePlan.vote 한도+1 회(31회) 호출 시 거부", async () => {
    const caller = sharePlanRouter.createCaller(makeContext("192.168.10.3"));
    const voteInput = {
      token: "plan-tok",
      deviceId: "dev-1",
      productId: "prod-1",
      type: "like" as const,
    };

    for (let i = 0; i < 30; i++) {
      await caller.vote(voteInput);
    }

    await expect(caller.vote(voteInput)).rejects.toThrow(/요청이 너무 많습니다/);
  });

  it("4. appointments.submitSatisfaction 한도+1 회(11회) 호출 시 거부", async () => {
    const caller = appointmentsRouter.createCaller(makeContext("192.168.10.4"));
    const satisfactionInput = {
      portalToken: "123456789012345678901234",
      rating: 5,
      comment: "친절한 상담 감사합니다",
    };

    for (let i = 0; i < 10; i++) {
      await caller.submitSatisfaction(satisfactionInput);
    }

    await expect(caller.submitSatisfaction(satisfactionInput)).rejects.toThrow(/요청이 너무 많습니다/);
  });

  it("5. consultationPortal.recordEvent 한도+1 회(61회) 호출 시 거부", async () => {
    const caller = consultationPortalRouter.createCaller(makeContext("192.168.10.5"));
    const eventInput = {
      token: "123456789012345678901234",
      eventType: "view_portal" as const,
    };

    for (let i = 0; i < 60; i++) {
      await caller.recordEvent(eventInput);
    }

    await expect(caller.recordEvent(eventInput)).rejects.toThrow(/요청이 너무 많습니다/);
  });

  it("6. portalMessages.markRead 한도+1 회(61회) 호출 시 거부", async () => {
    const caller = portalMessagesRouter.createCaller(makeContext("192.168.10.6"));
    const readInput = {
      portalToken: "123456789012345678901234",
      reader: "customer" as const,
    };

    for (let i = 0; i < 60; i++) {
      await caller.markRead(readInput);
    }

    await expect(caller.markRead(readInput)).rejects.toThrow(/요청이 너무 많습니다/);
  });

  it("7. intake.updatePacket 한도+1 회(31회) 호출 시 거부", async () => {
    const caller = intakeRouter.createCaller(makeContext("192.168.10.7"));
    const validValues = {
      contractorName: "홍길동", birthOrRegNo: "", phone: "01012345678", emergencyPhone: "",
      birthDate: "", businessNumber: "", corporateNumber: "", installAddress: "서울",
      preferredDate1: "", preferredDate2: "", businessLicenseFile: "", corporateSealFile: "",
      bankName: "", accountNumber: "", accountHolder: "", residentRegistrationNumber: "",
      email: "", note: "",
    };
    const packetInput = {
      portalToken: "123456789012345678901234",
      values: validValues,
      contractorType: "individual" as const,
    };

    for (let i = 0; i < 30; i++) {
      await caller.updatePacket(packetInput);
    }

    await expect(caller.updatePacket(packetInput)).rejects.toThrow(/요청이 너무 많습니다/);
  });

  it("8. validateSpecialCode 에 65자 코드 입력 시 zod 거부 및 DB 조회 0회", async () => {
    const caller = pricingRulesRouter.createCaller(makeContext("192.168.10.8"));
    const longCode = "S".repeat(65);

    await expect(caller.validateSpecialCode({ code: longCode })).rejects.toThrow();
    expect(mockSpecialCodeGet).toHaveBeenCalledTimes(0);
  });

  it("9. validateReferralCode 에 65자 코드 입력 시 zod 거부 및 DB 조회 0회", async () => {
    const caller = productsRouter.createCaller(makeContext("192.168.10.9"));
    const longCode = "R".repeat(65);

    await expect(caller.validateReferralCode({ code: longCode })).rejects.toThrow();
    expect(mockReferralCodeGet).toHaveBeenCalledTimes(0);
  });

  it("10. 한도 이내 정상 호출 시 모든 프로시저 정상 통과", async () => {
    const ip = "192.168.10.10";
    const shareCaller = sharePlanRouter.createCaller(makeContext(ip));
    const intakeCaller = intakeRouter.createCaller(makeContext(ip));
    const apptCaller = appointmentsRouter.createCaller(makeContext(ip));
    const portalCaller = consultationPortalRouter.createCaller(makeContext(ip));
    const msgCaller = portalMessagesRouter.createCaller(makeContext(ip));
    const priceCaller = pricingRulesRouter.createCaller(makeContext(ip));
    const prodCaller = productsRouter.createCaller(makeContext(ip));

    const shareRes = await shareCaller.create({
      productIds: ["prod-1"],
      term: "36m",
      budget: "30000",
      monthlyTotal: 29900,
      brandMessage: "정상 플랜",
      expiresInDays: 7,
    });
    expect(shareRes.token).toBeDefined();

    const voteRes = await shareCaller.vote({
      token: "plan-tok",
      deviceId: "dev-1",
      productId: "prod-1",
      type: "like",
    });
    expect(voteRes).toBeDefined();

    const sensitiveRes = await intakeCaller.storeSensitive({
      portalToken: "123456789012345678901234",
      plainText: "010-1234-5678",
    });
    expect(sensitiveRes).toBeDefined();

    const validValues = {
      contractorName: "홍길동", birthOrRegNo: "", phone: "01012345678", emergencyPhone: "",
      birthDate: "", businessNumber: "", corporateNumber: "", installAddress: "서울",
      preferredDate1: "", preferredDate2: "", businessLicenseFile: "", corporateSealFile: "",
      bankName: "", accountNumber: "", accountHolder: "", residentRegistrationNumber: "",
      email: "", note: "",
    };
    const packetRes = await intakeCaller.updatePacket({
      portalToken: "123456789012345678901234",
      values: validValues,
    });
    expect(packetRes).toBeDefined();

    const satRes = await apptCaller.submitSatisfaction({
      portalToken: "123456789012345678901234",
      rating: 5,
    });
    expect(satRes.success).toBe(true);

    const eventRes = await portalCaller.recordEvent({
      token: "123456789012345678901234",
      eventType: "view_portal",
    });
    expect(eventRes.success).toBe(true);

    const markRes = await msgCaller.markRead({
      portalToken: "123456789012345678901234",
      reader: "customer",
    });
    expect(markRes).toBeDefined();

    const codeRes = await priceCaller.validateSpecialCode({ code: "SPECIAL8" });
    expect(codeRes).toBeDefined();

    const refRes = await prodCaller.validateReferralCode({ code: "REF12345" });
    expect(refRes.valid).toBe(true);

    expect(mockCreateSharedRentalPlan).toHaveBeenCalledTimes(1);
    expect(mockStoreSensitiveEnvelope).toHaveBeenCalledTimes(1);
    expect(mockSpecialCodeGet).toHaveBeenCalledTimes(1);
    expect(mockReferralCodeGet).toHaveBeenCalledTimes(1);
  });

  it("11. PL-W1C: validateSpecialCode 허용목록 필터링 및 날짜 파싱 유효성 검증", async () => {
    const caller = pricingRulesRouter.createCaller(makeContext("192.168.10.11"));

    // ① internalNote, createdBy 등 비공개 필드 유출 차단 (허용목록만 반환)
    mockSpecialCodeGet.mockResolvedValueOnce({
      exists: true,
      data: () => ({
        code: "SPECIAL_LEAK",
        label: "특판",
        channel: "special",
        active: true,
        validFrom: "2026-01-01",
        validTo: "2099-12-31",
        internalNote: "비밀 메모",
        createdBy: "admin-1",
      }),
    });
    const leakRes = await caller.validateSpecialCode({ code: "SPECIAL_LEAK" });
    expect(leakRes).toEqual({
      code: "SPECIAL_LEAK",
      label: "특판",
      channel: "special",
      active: true,
      validFrom: "2026-01-01",
      validTo: "2099-12-31",
    });
    expect((leakRes as any).internalNote).toBeUndefined();
    expect((leakRes as any).createdBy).toBeUndefined();

    // ② validTo가 ' ' (공백) → null
    mockSpecialCodeGet.mockResolvedValueOnce({
      exists: true,
      data: () => ({ code: "BAD_DATE_1", active: true, validTo: " " }),
    });
    expect(await caller.validateSpecialCode({ code: "BAD_DATE_1" })).toBeNull();

    // ③ validTo가 'garbage' → null
    mockSpecialCodeGet.mockResolvedValueOnce({
      exists: true,
      data: () => ({ code: "BAD_DATE_2", active: true, validTo: "garbage" }),
    });
    expect(await caller.validateSpecialCode({ code: "BAD_DATE_2" })).toBeNull();

    // ④ validFrom이 '' (빈 문자열) → null
    mockSpecialCodeGet.mockResolvedValueOnce({
      exists: true,
      data: () => ({ code: "BAD_DATE_3", active: true, validFrom: "" }),
    });
    expect(await caller.validateSpecialCode({ code: "BAD_DATE_3" })).toBeNull();

    // ⑤ 경계: 지금 시각 = validTo 동작 (비교식 new Date(validTo) < now 이므로 지금과 같으면 false 라 통과)
    const exactNow = new Date("2026-10-23T12:00:00Z");
    vi.setSystemTime(exactNow);
    mockSpecialCodeGet.mockResolvedValueOnce({
      exists: true,
      data: () => ({
        code: "BOUNDARY_NOW",
        label: "경계특판",
        channel: "special",
        active: true,
        validTo: exactNow.toISOString(),
      }),
    });
    const boundRes = await caller.validateSpecialCode({ code: "BOUNDARY_NOW" });
    expect(boundRes).not.toBeNull();
    expect(boundRes?.code).toBe("BOUNDARY_NOW");
    vi.useRealTimers();
  });
});

import { describe, it, expect, vi, beforeEach } from "vitest";

const mockGetSetting = vi.fn();
const mockCreateConsultation = vi.fn();
const mockCaptureServerError = vi.fn();

vi.mock("./db/core.js", () => ({ getSetting: (...args: any[]) => mockGetSetting(...args) }));
vi.mock("./_core/monitoring.js", () => ({ captureServerError: (...args: any[]) => mockCaptureServerError(...args) }));
vi.mock("./db.js", () => ({
  getSetting: (...args: any[]) => mockGetSetting(...args),
  createConsultation: (...args: any[]) => mockCreateConsultation(...args),
  getCampaign: vi.fn(), getConsultationCompletion: vi.fn(), getCustomerPortal: vi.fn(),
  getLeadSurvey: vi.fn(), listContent: vi.fn().mockResolvedValue([]),
  queueLeadAutomations: vi.fn(), recordTrackingEvent: vi.fn(),
  submitLeadSurvey: vi.fn(), toggleOnboardingTask: vi.fn(),
}));
vi.mock("./db/frontendContent.js", () => ({
  listPublicHeroSlides: vi.fn().mockResolvedValue([]),
  listPublicCareerCards: vi.fn().mockResolvedValue([]),
}));
vi.mock("./db/settingsConfig.js", () => ({
  getRecruitingClaims: vi.fn().mockResolvedValue(null), getBusinessInfo: vi.fn().mockResolvedValue({}),
  getCommissionConfig: vi.fn().mockResolvedValue(null), getCommissionTable: vi.fn().mockResolvedValue(null),
}));
vi.mock("./rateLimit.js", () => ({ assertRateLimit: vi.fn().mockResolvedValue(undefined) }));
vi.mock("./db/referralLookup.js", () => ({
  resolveReferralCode: vi.fn().mockResolvedValue({ code: "CW001", branchId: "b1", raw: "CW001", invalid: false }),
}));
vi.mock("./db/leadNotification.js", () => ({ createLeadNewNotification: vi.fn().mockResolvedValue(undefined) }));

import { kstWeekday, assertApplyDayOpen } from "./applyDayLock";
import { appRouter } from "./routers";

describe("applyDayLock unit", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("kstWeekday 계산: UTC 2026-10-24T15:30Z 는 KST 10-25 일요일(0)", () => {
    const sunDate = new Date("2026-10-24T15:30:00Z");
    expect(kstWeekday(sunDate)).toBe(0);
  });

  it("kstWeekday 계산: UTC 2026-10-24T14:30Z 는 KST 10-24 토요일(6)", () => {
    const satDate = new Date("2026-10-24T14:30:00Z");
    expect(satDate.toISOString()).toBe("2026-10-24T14:30:00.000Z");
    expect(kstWeekday(satDate)).toBe(6);
  });

  it("UTC 2026-10-24T15:30Z(=KST 일 00:30)·잠금 [0] -> 거부", async () => {
    mockGetSetting.mockResolvedValue("[0]");
    const sunDate = new Date("2026-10-24T15:30:00Z");
    await expect(assertApplyDayOpen(sunDate)).rejects.toMatchObject({
      code: "PRECONDITION_FAILED",
      message: "오늘은 세컨드잡 신청을 받지 않는 날입니다. 다른 요일에 다시 신청해 주세요.",
    });
  });

  it("UTC 2026-10-24T14:30Z(=KST 토 23:30)·잠금 [0] -> 통과", async () => {
    mockGetSetting.mockResolvedValue("[0]");
    const satDate = new Date("2026-10-24T14:30:00Z");
    await expect(assertApplyDayOpen(satDate)).resolves.toBeUndefined();
  });

  it("잠금 '[]'·설정 없음·'abc'·'[9]' -> 통과", async () => {
    const sunDate = new Date("2026-10-24T15:30:00Z");
    for (const val of ["[]", "", null, "abc", "[9]"]) {
      mockGetSetting.mockResolvedValue(val);
      await expect(assertApplyDayOpen(sunDate)).resolves.toBeUndefined();
    }
  });

  it("getSetting reject -> 통과·capture 1회", async () => {
    mockGetSetting.mockRejectedValue(new Error("Firestore error"));
    const sunDate = new Date("2026-10-24T15:30:00Z");
    await expect(assertApplyDayOpen(sunDate)).resolves.toBeUndefined();
    expect(mockCaptureServerError).toHaveBeenCalledTimes(1);
    expect(mockCaptureServerError).toHaveBeenCalledWith(expect.any(Error), { stage: "applyDayLock.read" });
  });

  it("getSetting 이 timeout 처럼 지연 후 reject -> 통과", async () => {
    mockGetSetting.mockImplementation(() => new Promise((_, reject) => setTimeout(() => reject(new Error("Timeout")), 10)));
    const sunDate = new Date("2026-10-24T15:30:00Z");
    await expect(assertApplyDayOpen(sunDate)).resolves.toBeUndefined();
  });
});

describe("applyDayLock router integration", () => {
  it("잠금 요일에도 상담 신청 접수 성공 (createConsultation 1회 호출)", async () => {
    mockGetSetting.mockImplementation((key: string) => {
      if (key === "applyLockedWeekdays") {
        const today = kstWeekday(new Date());
        return Promise.resolve(`[${today}]`);
      }
      return Promise.resolve("");
    });
    mockCreateConsultation.mockResolvedValueOnce({
      id: "consult-1",
      createdAt: new Date(),
      isExisting: false,
    });

    const caller = appRouter.createCaller({ req: { ip: "127.0.0.1" } } as any);
    const res = await caller.public.submitConsultation({
      name: "홍길동",
      phone: "010-1234-5678",
      preferredTime: "오전 9시~12시",
      preferredTimeSlot: "오전 9시~10시",
      preferredContactMethod: "전화",
      consent: true,
      consentVersion: "",
      idempotencyKey: "123e4567-e89b-12d3-a456-426614174000",
    });

    expect(res).toBeDefined();
    expect(mockCreateConsultation).toHaveBeenCalledTimes(1);
  });
});

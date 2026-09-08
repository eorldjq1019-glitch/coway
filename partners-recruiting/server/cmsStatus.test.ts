import { describe, expect, it, vi, beforeEach } from "vitest";

const mockListHeroSlides = vi.fn();
const mockListCareerCards = vi.fn();
const mockListContent = vi.fn();
const mockCaptureServerError = vi.fn();

vi.mock("./db/frontendContent.js", () => ({
  listPublicHeroSlides: () => mockListHeroSlides(),
  listPublicCareerCards: () => mockListCareerCards(),
}));

vi.mock("./db.js", () => ({
  getSetting: vi.fn().mockResolvedValue(""),
  listContent: (...args: any[]) => mockListContent(...args),
  createAppNotification: vi.fn(),
  createConsultation: vi.fn(),
  getCampaign: vi.fn(),
  getConsultationCompletion: vi.fn(),
  getCustomerPortal: vi.fn(),
  getLeadSurvey: vi.fn(),
  queueLeadAutomations: vi.fn(),
  recordTrackingEvent: vi.fn(),
  submitLeadSurvey: vi.fn(),
  toggleOnboardingTask: vi.fn(),
}));

vi.mock("./db/settingsConfig.js", () => ({
  getRecruitingClaims: vi.fn().mockResolvedValue(null),
  getBusinessInfo: vi.fn().mockResolvedValue({ companyName: "Coway" }),
  getCommissionConfig: vi.fn().mockResolvedValue({ perUnitKrw: 50000 }),
  getCommissionTable: vi.fn().mockResolvedValue(null),
}));

vi.mock("./_core/monitoring.js", () => ({
  captureServerError: (...args: any[]) => mockCaptureServerError(...args),
}));

import { appRouter } from "./routers.js";

describe("HOTFIX15-E: public.config cmsStatus test", () => {
  const caller = appRouter.createCaller({} as any);

  beforeEach(() => {
    vi.clearAllMocks();
    mockListHeroSlides.mockResolvedValue([{ id: "s1" }]);
    mockListCareerCards.mockResolvedValue([{ id: "c1" }]);
    mockListContent.mockResolvedValue([{ id: "f1" }]);
  });

  it("1. 정상 조회 시 cmsStatus가 boolean 값을 반환하고 error는 false이다", async () => {
    const res = await caller.public.config();
    expect(res.cmsStatus).toEqual({
      hasSlides: true,
      hasCards: true,
      hasFaq: true,
      hasCommission: true,
      hasCommissionTable: false,
      hasBusinessInfo: true,
      error: false,
    });
    expect(mockCaptureServerError).not.toHaveBeenCalled();
  });

  it("2. 빈 배열 반환 시 정상적으로 false를 반환하고 error는 false이다", async () => {
    mockListHeroSlides.mockResolvedValueOnce([]);
    mockListCareerCards.mockResolvedValueOnce([]);
    mockListContent.mockResolvedValueOnce([]);
    const res = await caller.public.config();
    expect(res.cmsStatus).toEqual({
      hasSlides: false,
      hasCards: false,
      hasFaq: false,
      hasCommission: true,
      hasCommissionTable: false,
      hasBusinessInfo: true,
      error: false,
    });
  });

  it("3. 슬라이드 읽기 실패 시 hasSlides는 null이며 error: true 및 captureServerError 호출", async () => {
    const slideErr = new Error("Firestore timeout");
    mockListHeroSlides.mockRejectedValueOnce(slideErr);
    const res = await caller.public.config();
    expect(res.cmsStatus.hasSlides).toBeNull();
    expect(res.cmsStatus.hasCards).toBe(true);
    expect(res.cmsStatus.hasFaq).toBe(true);
    expect(res.cmsStatus.error).toBe(true);
    expect(mockCaptureServerError).toHaveBeenCalledWith(slideErr, { stage: "cmsStatus.slides" });
  });

  it("4. 카드/FAQ 읽기 실패 시 해당 필드는 null이며 error: true 반환", async () => {
    mockListCareerCards.mockRejectedValueOnce(new Error("Cards error"));
    mockListContent.mockRejectedValueOnce(new Error("FAQ error"));
    const res = await caller.public.config();
    expect(res.cmsStatus.hasSlides).toBe(true);
    expect(res.cmsStatus.hasCards).toBeNull();
    expect(res.cmsStatus.hasFaq).toBeNull();
    expect(res.cmsStatus.error).toBe(true);
    expect(mockCaptureServerError).toHaveBeenCalledTimes(2);
  });
});

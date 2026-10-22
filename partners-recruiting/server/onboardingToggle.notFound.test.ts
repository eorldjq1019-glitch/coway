import { describe, expect, it, vi, beforeEach } from "vitest";
import { TRPCError } from "@trpc/server";

const mockGetCustomerPortal = vi.fn();
const mockToggleOnboardingTask = vi.fn();

vi.mock("./db.js", () => ({
  createConsultation: vi.fn(),
  getCampaign: vi.fn(),
  getConsultationCompletion: vi.fn(),
  getCustomerPortal: (...args: any[]) => mockGetCustomerPortal(...args),
  getLeadSurvey: vi.fn(),
  getSetting: vi.fn().mockResolvedValue(""),
  listContent: vi.fn(),
  queueLeadAutomations: vi.fn(),
  recordTrackingEvent: vi.fn(),
  submitLeadSurvey: vi.fn(),
  toggleOnboardingTask: (...args: any[]) => mockToggleOnboardingTask(...args),
}));

vi.mock("./db/frontendContent.js", () => ({
  listPublicHeroSlides: vi.fn(),
  listPublicCareerCards: vi.fn(),
}));

vi.mock("./db/settingsConfig.js", () => ({
  getRecruitingClaims: vi.fn().mockResolvedValue(null),
  getBusinessInfo: vi.fn().mockResolvedValue({ companyName: "Coway" }),
  getCommissionConfig: vi.fn().mockResolvedValue({ perUnitKrw: 50000 }),
  getCommissionTable: vi.fn().mockResolvedValue(null),
}));

vi.mock("./_core/monitoring.js", () => ({
  captureServerError: vi.fn(),
}));

import { appRouter } from "./routers.js";

describe("onboardingToggle NOT_FOUND error", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("getCustomerPortal 이 null 이면 TRPCError code NOT_FOUND 발생, toggleOnboardingTask 호출 0회", async () => {
    mockGetCustomerPortal.mockResolvedValue(null);
    const caller = appRouter.createCaller({ req: { ip: "127.0.0.1" } } as any);

    let thrownError: any = null;
    try {
      await caller.public.onboardingToggle({
        token: "tok-invalid-1234567890",
        taskKey: "task-test",
        completed: true,
      });
    } catch (err) {
      thrownError = err;
    }

    expect(thrownError).toBeInstanceOf(TRPCError);
    expect(thrownError?.code).toBe("NOT_FOUND");
    expect(thrownError?.message).toBe("유효하지 않은 고객 확인 링크입니다.");
    expect(mockToggleOnboardingTask).toHaveBeenCalledTimes(0);
  });
});

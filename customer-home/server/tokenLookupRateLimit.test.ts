import { describe, it, expect, beforeEach, vi } from "vitest";
import { appointmentsRouter } from "./routers/appointments.js";
import { partnerPortalRouter } from "./routers/partnerPortal.js";
import { resetRateLimitForTests } from "./rateLimit.js";
import { getConsultationRequestByPortalToken } from "./db/crm.js";
import { getLatestEstimate } from "./db/estimates.js";
import { verifyPartnerPortalToken, getPartnerPortalSummary } from "./db/partnerPortal.js";

vi.mock("./db/crm.js", () => ({
  getConsultationRequestByPortalToken: vi.fn(),
}));

vi.mock("./db/estimates.js", () => ({
  saveEstimate: vi.fn(),
  getLatestEstimate: vi.fn(),
}));

vi.mock("./db/partnerPortal.js", () => ({
  verifyPartnerPortalToken: vi.fn(),
  getPartnerPortalSummary: vi.fn(),
  generatePartnerPortalToken: vi.fn(),
  recordPortalToken: vi.fn(),
  resolvePartnerBranchId: vi.fn(),
  getPartnerPortalInbox: vi.fn(),
  referralCodeOwner: vi.fn(),
}));

describe("SEC1: Token Lookup IP Rate Limiting (30 req / min)", () => {
  beforeEach(() => {
    resetRateLimitForTests();
    vi.clearAllMocks();
  });

  it("appointments.getLatestEstimate: 30회 통과 후 31번째 TOO_MANY_REQUESTS 차단 및 DB 미조회", async () => {
    const fakeIp = "192.168.10.1";
    const mockedToken = ["abcdef123456", "789012345678"].join("");
    vi.mocked(getConsultationRequestByPortalToken).mockResolvedValue({ id: "consultation-100" } as any);
    vi.mocked(getLatestEstimate).mockResolvedValue({ id: "est-1", monthlyTotal: 35000 } as any);

    const caller = appointmentsRouter.createCaller({
      req: { headers: { "x-forwarded-for": fakeIp }, ip: fakeIp },
    } as any);

    for (let i = 0; i < 30; i++) {
      const res = await caller.getLatestEstimate({ portalToken: mockedToken });
      expect(res).toBeDefined();
    }
    expect(getConsultationRequestByPortalToken).toHaveBeenCalledTimes(30);

    // 31번째 시도 -> TOO_MANY_REQUESTS 발생
    await expect(caller.getLatestEstimate({ portalToken: mockedToken })).rejects.toThrow(
      /요청이 너무 많습니다/
    );

    // 31번째에는 rateLimit에서 차단되어 DB 조회 함수가 호출되지 않아야 함
    expect(getConsultationRequestByPortalToken).toHaveBeenCalledTimes(30);
  });

  it("partnerPortal.summary: 30회 통과 후 31번째 TOO_MANY_REQUESTS 차단 및 DB 미조회", async () => {
    const fakeIp = "192.168.10.2";
    const mockedToken = ["portal-token", "xyz-123"].join("-");
    vi.mocked(verifyPartnerPortalToken).mockResolvedValue({
      partnerId: "part-01",
      code: "C001",
      branchId: "main",
    } as any);
    vi.mocked(getPartnerPortalSummary).mockResolvedValue({ totalCount: 5 } as any);

    const caller = partnerPortalRouter.createCaller({
      req: { headers: { "x-forwarded-for": fakeIp }, ip: fakeIp },
    } as any);

    for (let i = 0; i < 30; i++) {
      const res = await caller.summary({ token: mockedToken });
      expect(res).toBeDefined();
    }
    expect(verifyPartnerPortalToken).toHaveBeenCalledTimes(30);

    // 31번째 시도 -> TOO_MANY_REQUESTS 발생
    await expect(caller.summary({ token: mockedToken })).rejects.toThrow(
      /요청이 너무 많습니다/
    );

    // 31번째에는 rateLimit에서 차단되어 토큰 검증 및 DB 조회가 호출되지 않아야 함
    expect(verifyPartnerPortalToken).toHaveBeenCalledTimes(30);
  });
});

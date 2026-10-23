import { describe, expect, it, vi, beforeEach } from "vitest";
import { appRouter } from "./routers.js";
import type { TrpcContext } from "./_core/context.js";
import type { User } from "./db.js";

// Mock DB and helper functions
const mockListOperationNotesByDay = vi.fn().mockResolvedValue({ items: [{ id: "note-1", body: "메모" }], nextCursor: null });
const mockGetConsultationRequestById = vi.fn();
const mockListUsers = vi.fn();
const mockListStaffUsers = vi.fn();
const mockListReferralCodes = vi.fn();
const mockListMessageQueue = vi.fn().mockResolvedValue([]);
const mockGetMonthlySettlementSummary = vi.fn().mockResolvedValue({ totalPaid: 1000 });
const mockListAttributionDisputes = vi.fn().mockResolvedValue([]);
const mockGetInactivePartners = vi.fn();
const mockListPartnerSettlementsForMonth = vi.fn().mockResolvedValue([]);
const mockListReferralUsages = vi.fn().mockResolvedValue([]);
const mockListHqSettlementRows = vi.fn().mockResolvedValue([]);
const mockListAdjustments = vi.fn().mockResolvedValue([]);
const mockGetSpecialCodeStats = vi.fn().mockResolvedValue({ totalUsage: 0 });
const mockGetConversionFunnelStats = vi.fn().mockResolvedValue({ total: 100 });
const mockLoadAnalyticsSummary = vi.fn().mockResolvedValue({ pageViews: 50 });

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn(() => ({
      where: vi.fn().mockReturnThis(),
      orderBy: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      get: vi.fn().mockResolvedValue({ docs: [] }),
      doc: vi.fn(() => ({ get: vi.fn().mockResolvedValue({ exists: false }) })),
    })),
  },
}));

vi.mock("./db/operationNotes.js", () => ({
  listOperationNotesByDay: (...args: any[]) => mockListOperationNotesByDay(...args),
  createOperationNote: vi.fn(),
  updateOperationNote: vi.fn(),
  deleteOperationNote: vi.fn(),
}));

vi.mock("./db/crm.js", () => ({
  getConsultationRequestById: (...args: any[]) => mockGetConsultationRequestById(...args),
}));

vi.mock("./db/partnerSettlementExport.js", () => ({
  getMonthlySettlementSummary: (...args: any[]) => mockGetMonthlySettlementSummary(...args),
  exportPartnerSettlementCsv: vi.fn(),
}));

vi.mock("./db/hqSettlement.js", () => ({
  listHqSettlementRows: (...args: any[]) => mockListHqSettlementRows(...args),
}));

vi.mock("./db/rewardAdjustments.js", () => ({
  listAdjustments: (...args: any[]) => mockListAdjustments(...args),
}));

vi.mock("./db/specialCodeStats.js", () => ({
  getSpecialCodeStats: (...args: any[]) => mockGetSpecialCodeStats(...args),
}));

vi.mock("./db/analyticsSummary.js", () => ({
  loadAnalyticsSummary: (...args: any[]) => mockLoadAnalyticsSummary(...args),
}));

vi.mock("./db/partnerAnalytics.js", () => ({
  getInactivePartners: (...args: any[]) => mockGetInactivePartners(...args),
  getPartnerAnalytics: vi.fn(),
  getPartnerAdvancedAnalytics: vi.fn(),
  listPartnerAppNotifications: vi.fn().mockReturnValue([]),
  markPartnerAppNotificationRead: vi.fn(),
}));

vi.mock("./db/partnerSettlements.js", () => ({
  listPartnerSettlementsForMonth: (...args: any[]) => mockListPartnerSettlementsForMonth(...args),
  getMonthlySettlement: vi.fn(),
}));

vi.mock("./db/partnerReferrals.js", () => ({
  listReferralCodes: (...args: any[]) => mockListReferralCodes(...args),
  listAttributionDisputes: (...args: any[]) => mockListAttributionDisputes(...args),
  listReferralUsages: (...args: any[]) => mockListReferralUsages(...args),
  generateUniqueReferralCode: vi.fn().mockResolvedValue("REF123"),
  createReferralCode: vi.fn(),
  setReferralCodeEnabled: vi.fn(),
  approveConsultationAsPartner: vi.fn(),
  rejectConsultationAsPartner: vi.fn(),
  resolveAttributionDispute: vi.fn(),
  updatePartnerCowaySellerCode: vi.fn(),
}));

vi.mock("./db/referralOwnerName.js", () => ({
  resolveOwnerNames: vi.fn(async (codes: any[]) => codes),
}));

vi.mock("./db.js", async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return {
    ...actual,
    listUsers: (...args: any[]) => mockListUsers(...args),
    listStaffUsers: (...args: any[]) => mockListStaffUsers(...args),
    listMessageQueue: (...args: any[]) => mockListMessageQueue(...args),
    getConversionFunnelStats: (...args: any[]) => mockGetConversionFunnelStats(...args),
    createAuditLog: vi.fn().mockResolvedValue(undefined),
    listOperationsLeads: vi.fn().mockResolvedValue([]),
    getOperationsLead: vi.fn(),
    updateOperationsLead: vi.fn(),
    addOperationsNote: vi.fn(),
    createLeadSurvey: vi.fn(),
    ensureMessageTemplates: vi.fn().mockReturnValue([]),
    upsertMessageTemplate: vi.fn(),
    updateMessageJobStatus: vi.fn(),
    listOrganizationUnits: vi.fn().mockResolvedValue([]),
    listCatalogTags: vi.fn().mockResolvedValue([]),
    listPromotionRules: vi.fn().mockResolvedValue([]),
    listProductCompatibilityRules: vi.fn().mockResolvedValue([]),
    listScheduledPublications: vi.fn().mockResolvedValue([]),
    getConsultationRequestById: (...args: any[]) => mockGetConsultationRequestById(...args),
  };
});

vi.mock("./db/roleMenuPerms.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./db/roleMenuPerms.js")>();
  const { defaultGrants } = await import("../shared/roleMenuPerms.js");
  return { ...actual, getRoleMenuGrants: async () => ({ grants: defaultGrants(), version: 0, degraded: false }) };
});


function callerFor(user: Partial<User>) {
  return appRouter.createCaller({
    user: user as User,
    req: { headers: {} } as any,
    res: {} as any,
  } as TrpcContext);
}

describe("SEC2: 지점 간 누수 12개 차단 및 권한 검증 테스트", () => {
  const branchAManager = { openId: "mgr-a", role: "manager", branchId: "branch-A" } as Partial<User>;
  const branchAAgent = { openId: "agent-a", role: "agent", branchId: "branch-A" } as Partial<User>;
  const president = { openId: "pres", role: "president" } as Partial<User>;

  beforeEach(() => {
    vi.clearAllMocks();

    mockGetConsultationRequestById.mockImplementation(async (id: string) => {
      if (id === "lead-A") return { id: "lead-A", branchId: "branch-A" };
      if (id === "lead-B") return { id: "lead-B", branchId: "branch-B" };
      return null;
    });

    mockListUsers.mockResolvedValue([
      { id: "u-a1", openId: "u-a1", name: "직원A", email: "a@coway.kr", role: "agent", branchId: "branch-A" },
      { id: "u-b1", openId: "u-b1", name: "직원B", email: "b@coway.kr", role: "agent", branchId: "branch-B" },
    ]);

    mockListStaffUsers.mockResolvedValue([
      { id: "u-a1", openId: "u-a1", name: "직원A", email: "a@coway.kr", role: "agent" },
      { id: "u-b1", openId: "u-b1", name: "직원B", email: "b@coway.kr", role: "agent" },
    ]);

    mockListReferralCodes.mockImplementation(async (branchIds?: string[]) => {
      const all = [
        { code: "CODE-A", branchId: "branch-A", ownerName: "소유자A" },
        { code: "CODE-B", branchId: "branch-B", ownerName: "소유자B" },
      ];
      if (!branchIds) return all;
      return all.filter((c) => branchIds.includes(c.branchId));
    });

    mockGetInactivePartners.mockImplementation(async (_days = 30, branchIds?: string[]) => {
      const all = [
        { id: "p-a", label: "파트너A", code: "P-A", branchId: "branch-A" },
        { id: "p-b", label: "파트너B", code: "P-B", branchId: "branch-B" },
      ];
      if (!branchIds) return all;
      return all.filter((p) => branchIds.includes(p.branchId));
    });
  });

  // ① adminOps.operationNotes
  it("① operationNotes: 지점 A 팀장이 타 지점(branch-B) 상담 ID로 메모 조회 시 FORBIDDEN, 대표는 허용", async () => {
    const callerA = callerFor(branchAManager);
    await expect(callerA.adminOps.operationNotes({ entityType: "consultation", entityId: "lead-B" })).rejects.toThrow(/지점/);

    await expect(callerA.adminOps.operationNotes({ entityType: "branch", entityId: "branch-B" })).rejects.toThrow("타 지점");

    await expect(callerA.adminOps.operationNotes({ entityType: "unknown", entityId: "some-id" })).rejects.toThrow("대표 이상");

    const callerPres = callerFor(president);
    const res = await callerPres.adminOps.operationNotes({ entityType: "consultation", entityId: "lead-B" });
    expect(res.items.length).toBe(1);
  });

  // ② partnerAdmin.staffUsers
  it("② staffUsers: 지점 A 상담원 호출 시 지점 A 직원만 반환(지점 B 제외), 대표 호출 시 전원 반환", async () => {
    const callerA = callerFor(branchAAgent);
    const staffA = await callerA.partnerAdmin.staffUsers();
    expect(staffA.every((s: any) => s.id === "u-a1")).toBe(true);
    expect(staffA.some((s: any) => s.id === "u-b1")).toBe(false);

    const callerPres = callerFor(president);
    const staffPres = await callerPres.partnerAdmin.staffUsers();
    expect(staffPres.length).toBe(2);
  });

  // ③ partnerAdmin.referralCodes
  it("③ referralCodes: 지점 A 팀장 호출 시 지점 A 코드만 반환(지점 B 제외), 대표 호출 시 전체 반환", async () => {
    const callerA = callerFor(branchAManager);
    const codesA = await callerA.partnerAdmin.referralCodes();
    expect(codesA.every((c: any) => c.branchId === "branch-A")).toBe(true);
    expect(codesA.some((c: any) => c.branchId === "branch-B")).toBe(false);

    const callerPres = callerFor(president);
    const codesPres = await callerPres.partnerAdmin.referralCodes();
    expect(codesPres.length).toBe(2);
  });

  // ④ partnerAdmin.messageQueue
  it("④ messageQueue: 지점 A 팀장 호출 시 FORBIDDEN (DB 읽기 0회), 대표 호출 시 허용", async () => {
    const callerA = callerFor(branchAManager);
    await expect(callerA.partnerAdmin.messageQueue()).rejects.toThrow("사장님");
    expect(mockListMessageQueue).toHaveBeenCalledTimes(0);

    const callerPres = callerFor(president);
    await callerPres.partnerAdmin.messageQueue();
    expect(mockListMessageQueue).toHaveBeenCalledTimes(1);
  });

  // ⑤ partnerAdmin.settlementSummary
  it("⑤ settlementSummary: 지점 A 상담원 호출 시 FORBIDDEN (DB 읽기 0회), 대표 호출 시 허용", async () => {
    const callerA = callerFor(branchAAgent);
    await expect(callerA.partnerAdmin.settlementSummary({ yearMonth: "2026-10" })).rejects.toThrow("사장님");
    expect(mockGetMonthlySettlementSummary).toHaveBeenCalledTimes(0);

    const callerPres = callerFor(president);
    await callerPres.partnerAdmin.settlementSummary({ yearMonth: "2026-10" });
    expect(mockGetMonthlySettlementSummary).toHaveBeenCalledTimes(1);
  });

  // ⑥ partnerSettlement.listDisputes
  it("⑥ listDisputes: 지점 A 상담원 호출 시 FORBIDDEN (DB 읽기 0회), 대표 호출 시 허용", async () => {
    const callerA = callerFor(branchAAgent);
    await expect(callerA.partnerSettlement.listDisputes()).rejects.toThrow("사장님");
    expect(mockListAttributionDisputes).toHaveBeenCalledTimes(0);

    const callerPres = callerFor(president);
    await callerPres.partnerSettlement.listDisputes();
    expect(mockListAttributionDisputes).toHaveBeenCalledTimes(1);
  });

  // ⑦ partnerCampaign.leaderboard
  it("⑦ leaderboard: 지점 A 팀장 호출 시 지점 A 비활성 파트너만 반환, 대표 호출 시 전체 반환", async () => {
    const callerA = callerFor(branchAManager);
    const resA = await callerA.partnerCampaign.leaderboard();
    expect(resA.inactivePartners.every((p: any) => p.branchId === "branch-A")).toBe(true);
    expect(resA.inactivePartners.some((p: any) => p.branchId === "branch-B")).toBe(false);

    const callerPres = callerFor(president);
    const resPres = await callerPres.partnerCampaign.leaderboard();
    expect(resPres.inactivePartners.length).toBe(2);
  });

  // ⑧ partnerSettlement.listHq
  it("⑧ listHq: 지점 A 팀장 호출 시 FORBIDDEN (DB 읽기 0회), 대표 호출 시 허용", async () => {
    const callerA = callerFor(branchAManager);
    await expect(callerA.partnerSettlement.listHq({ yearMonth: "2026-10" })).rejects.toThrow("사장님");
    expect(mockListHqSettlementRows).toHaveBeenCalledTimes(0);

    const callerPres = callerFor(president);
    await callerPres.partnerSettlement.listHq({ yearMonth: "2026-10" });
    expect(mockListHqSettlementRows).toHaveBeenCalledTimes(1);
  });

  // ⑨ rewardSettlement.listAdjustments
  it("⑨ listAdjustments: 지점 A 팀장 호출 시 FORBIDDEN (DB 읽기 0회), 대표 호출 시 허용", async () => {
    const callerA = callerFor(branchAManager);
    await expect(callerA.rewardSettlement.listAdjustments({ status: "candidate" })).rejects.toThrow("사장님");
    expect(mockListAdjustments).toHaveBeenCalledTimes(0);

    const callerPres = callerFor(president);
    await callerPres.rewardSettlement.listAdjustments({ status: "candidate" });
    expect(mockListAdjustments).toHaveBeenCalledTimes(1);
  });

  // ⑩ pricingRules.specialCodeStats
  it("⑩ specialCodeStats: 지점 A 팀장 호출 시 FORBIDDEN (DB 읽기 0회), 대표 호출 시 허용", async () => {
    const callerA = callerFor(branchAManager);
    await expect(callerA.pricingRules.specialCodeStats({})).rejects.toThrow("사장님");
    expect(mockGetSpecialCodeStats).toHaveBeenCalledTimes(0);

    const callerPres = callerFor(president);
    await callerPres.pricingRules.specialCodeStats({});
    expect(mockGetSpecialCodeStats).toHaveBeenCalledTimes(1);
  });

  // ⑪ adminOps.conversionFunnel
  it("⑪ conversionFunnel: 지점 A 팀장 호출 시 FORBIDDEN (DB 읽기 0회), 대표 호출 시 허용", async () => {
    const callerA = callerFor(branchAManager);
    await expect(callerA.adminOps.conversionFunnel({ period: "week" })).rejects.toThrow("사장님");
    expect(mockGetConversionFunnelStats).toHaveBeenCalledTimes(0);

    const callerPres = callerFor(president);
    await callerPres.adminOps.conversionFunnel({ period: "week" });
    expect(mockGetConversionFunnelStats).toHaveBeenCalledTimes(1);
  });

  // ⑫ analytics.summary
  it("⑫ analytics.summary: 지점 A 팀장 호출 시 FORBIDDEN (DB 읽기 0회), 대표 호출 시 허용", async () => {
    const callerA = callerFor(branchAManager);
    await expect(callerA.analytics.summary({ app: "customer" })).rejects.toThrow("사장님");
    expect(mockLoadAnalyticsSummary).toHaveBeenCalledTimes(0);

    const callerPres = callerFor(president);
    await callerPres.analytics.summary({ app: "customer" });
    expect(mockLoadAnalyticsSummary).toHaveBeenCalledTimes(1);
  });
});

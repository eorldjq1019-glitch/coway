import { describe, it, expect, vi, beforeEach } from "vitest";
import { appRouter } from "./routers.js";
import { defaultGrants, normalizeGrants } from "../shared/roleMenuPerms.js";
import { MENU_OFF_ERR_MSG, MENU_DEGRADED_ERR_MSG } from "./_core/menuGate.js";

const h = vi.hoisted(() => ({ grants: null as unknown, degraded: false, reads: 0 }));
const fx = vi.hoisted(() => {
  const d = { writes: 0, leadReads: 0, bannerDeletes: 0, bannerLists: 0, historyCalls: 0, perfArgs: [] as unknown[], partnerDocs: new Map<string, { branchId: string }>() };
  const q = (name: string): any => ({
    doc: (id: string) => ({ get: async () => ({ exists: name === "referralCodes" && d.partnerDocs.has(id), data: () => d.partnerDocs.get(id) }) }),
    where: () => q(name), orderBy: () => q(name), limit: () => q(name), get: async () => ({ empty: true, docs: [], size: 0 }),
  });
  return { d, q };
});

vi.mock("./_core/firestore.js", () => ({ firestore: { collection: (name: string) => fx.q(name), runTransaction: async () => { throw new Error("no transaction in menuGate.router.test"); } } }));
vi.mock("./db/roleMenuPerms.js", async (orig) => ({ ...(await orig<Record<string, unknown>>()), getRoleMenuGrants: async () => { h.reads += 1; return { grants: h.grants, version: h.degraded ? null : 0, degraded: h.degraded }; } }));
vi.mock("./db/rewardLedger.js", async (orig) => ({ ...(await orig<Record<string, unknown>>()), approveReward: async () => { fx.d.writes += 1; return {}; }, rejectReward: async () => { fx.d.writes += 1; return {}; } }));
vi.mock("./db/crm.js", async (orig) => ({ ...(await orig<Record<string, unknown>>()), getConsultationRequestById: async (id: string) => { fx.d.leadReads += 1; return { id, branchId: "bundang", assignedAgentId: "op-other" }; } }));
vi.mock("./db/storeBanners.js", async (orig) => ({ ...(await orig<Record<string, unknown>>()), listBanners: async () => { fx.d.bannerLists += 1; return []; }, deleteBanner: async () => { fx.d.bannerDeletes += 1; return { success: true }; } }));
vi.mock("./db/rewardHistory.js", async (orig) => ({ ...(await orig<Record<string, unknown>>()), partnerRewardHistory: async () => { fx.d.historyCalls += 1; return []; } }));
vi.mock("./db/admin.js", async (orig) => ({ ...(await orig<Record<string, unknown>>()), listAuditLogs: async () => [] }));
vi.mock("./db/referralPerformanceCalc.js", async (orig) => ({ ...(await orig<Record<string, unknown>>()), getReferralPerformanceData: async (a: unknown) => { fx.d.perfArgs.push(a); return { items: [] }; } }));

const agentCaller = appRouter.createCaller({ user: { id: "u-ag", openId: "op-ag", role: "agent", branchId: "gangnam" }, req: { headers: {} }, res: {} } as any);
const managerCaller = appRouter.createCaller({ user: { id: "u-mg", openId: "op-mg", role: "manager", branchId: "gangnam" }, req: { headers: {} }, res: {} } as any);
const presidentCaller = appRouter.createCaller({ user: { id: "u-pr", openId: "op-pr", role: "president" }, req: { headers: {} }, res: {} } as any);

describe("server/menuGate.router.test (PL-RP2-3 배선 확인)", () => {
  beforeEach(() => {
    h.grants = defaultGrants();
    h.degraded = false;
    h.reads = 0;
    fx.d.writes = 0;
    fx.d.leadReads = 0;
    fx.d.bannerDeletes = 0;
    fx.d.bannerLists = 0;
    fx.d.historyCalls = 0;
    fx.d.perfArgs = [];
    fx.d.partnerDocs.clear();
    fx.d.partnerDocs.set("P-BD", { branchId: "bundang" });
    fx.d.partnerDocs.set("P-GN", { branchId: "gangnam" });
  });

  it("1. 제한: agent, 기본값에서 dashboard·inbox·customers·partnerLeads 의 agent 칸만 끔 -> leadInbox.list({}) MENU_OFF_ERR_MSG", async () => {
    const g = defaultGrants();
    g.dashboard.agent = false;
    g.inbox.agent = false;
    g.customers.agent = false;
    g.partnerLeads.agent = false;
    h.grants = g;
    await expect(agentCaller.leadInbox.list({})).rejects.toMatchObject({ code: "FORBIDDEN", message: MENU_OFF_ERR_MSG });
  });

  it("2. 대표 전용은 펼치지 않음: auditLogs.manager = true 로 바꿔도 manager auditLogs.list 사장님(대표) 이상 권한 필요", async () => {
    const g = defaultGrants();
    (g as any).auditLogs.manager = true;
    h.grants = g;
    await expect(managerCaller.auditLogs.list({ limit: 10 })).rejects.toThrow("사장님(대표) 이상의 권한이 필요합니다.");
    expect(h.reads).toBe(0);
    await expect(presidentCaller.auditLogs.list({ limit: 10 })).resolves.toEqual([]);
  });

  it("3. 펼침: agent + storeSite.agent 켬 -> storeAdmin.bannerList() resolve, bannerLists === 1", async () => {
    const g = defaultGrants();
    g.storeSite.agent = true;
    h.grants = g;
    await expect(agentCaller.storeAdmin.bannerList()).resolves.toEqual([]);
    expect(fx.d.bannerLists).toBe(1);

    h.grants = defaultGrants();
    await expect(agentCaller.storeAdmin.bannerList()).rejects.toThrow("팀장 이상의 권한이 필요합니다");
    expect(fx.d.bannerLists).toBe(1);
  });

  it("4. RESTRICT 는 직급을 올리지 않음 + 부수효과 0", async () => {
    const g = defaultGrants();
    g.storeSite.agent = true;
    h.grants = g;
    await expect(agentCaller.storeAdmin.bannerDelete({ id: "b1" })).rejects.toThrow("팀장 이상의 권한이 필요합니다");
    expect(fx.d.bannerDeletes).toBe(0);

    const g2 = defaultGrants();
    g2.storeSite.manager = false;
    h.grants = g2;
    await expect(managerCaller.storeAdmin.bannerDelete({ id: "b1" })).rejects.toMatchObject({ code: "FORBIDDEN", message: MENU_OFF_ERR_MSG });
    expect(fx.d.bannerDeletes).toBe(0);
  });

  it("5. 펼쳐도 지점 범위 유지: rewardSettlement.partnerHistory 지점 검증", async () => {
    const g = defaultGrants();
    g.partnerReferrals.agent = true;
    h.grants = g;
    await expect(agentCaller.rewardSettlement.partnerHistory({ partnerId: "P-BD", months: ["2026-10"] })).rejects.toThrow("다른 지점 회원의 실적은 조회할 수 없습니다.");
    expect(fx.d.historyCalls).toBe(0);

    await expect(agentCaller.rewardSettlement.partnerHistory({ partnerId: "P-GN", months: ["2026-10"] })).resolves.toEqual([]);
    expect(fx.d.historyCalls).toBe(1);

    h.grants = defaultGrants();
    await expect(agentCaller.rewardSettlement.partnerHistory({ partnerId: "P-GN", months: ["2026-10"] })).rejects.toThrow("팀장 이상의 권한이 필요합니다");
  });

  it("6. branchScoped 지점 필터 유지: partnerAdmin.referralPerformance", async () => {
    const g = defaultGrants();
    g.partnerReferrals.agent = true;
    h.grants = g;
    await expect(agentCaller.partnerAdmin.referralPerformance({})).resolves.toBeDefined();
    expect(fx.d.perfArgs[0]).toMatchObject({ branchScope: { kind: "only", ids: ["gangnam"] }, userRole: "agent" });

    h.grants = defaultGrants();
    fx.d.perfArgs = [];
    await expect(agentCaller.partnerAdmin.referralPerformance({})).rejects.toMatchObject({ code: "FORBIDDEN", message: MENU_OFF_ERR_MSG });
    expect(fx.d.perfArgs.length).toBe(0);
  });

  it("7. reward.approve 판정 및 리드 접근 검사", async () => {
    const g = defaultGrants();
    g.partnerReferrals.agent = true;
    h.grants = g;
    await expect(agentCaller.reward.approve({ consultationId: "c-bd", track: "contract" })).rejects.toThrow("팀장 이상의 권한이 필요합니다");
    expect(fx.d.leadReads).toBe(0);
    expect(fx.d.writes).toBe(0);

    h.grants = defaultGrants();
    await expect(managerCaller.reward.approve({ consultationId: "c-bd", track: "contract" })).rejects.toThrow("다른 지점의 상담 건입니다.");
    expect(fx.d.leadReads).toBe(1);
    expect(fx.d.writes).toBe(0);

    h.grants = normalizeGrants(null);
    await expect(managerCaller.reward.approve({ consultationId: "c-bd", track: "contract" })).rejects.toMatchObject({ code: "FORBIDDEN", message: MENU_OFF_ERR_MSG });
    expect(fx.d.leadReads).toBe(1);
    expect(fx.d.writes).toBe(0);
  });

  it("8. degraded(degraded=true) 처리", async () => {
    h.degraded = true;
    h.grants = normalizeGrants(null);
    await expect(agentCaller.leadInbox.list({})).rejects.toMatchObject({ code: "FORBIDDEN", message: MENU_DEGRADED_ERR_MSG });
    await expect(presidentCaller.storeAdmin.bannerList()).resolves.toEqual([]);
    expect(h.reads).toBe(1);
  });

  it("9. 지도 밖 products.reorder agent 호출 시 팀장 이상 필요", async () => {
    await expect(agentCaller.products.reorder({ items: [{ id: "p1", sortOrder: 1 }] })).rejects.toThrow("팀장 이상의 권한이 필요합니다");
    expect(h.reads).toBe(0);
  });
});

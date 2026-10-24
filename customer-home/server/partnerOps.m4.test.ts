import { describe, it, expect, vi, beforeEach } from "vitest";

const h = vi.hoisted(() => ({
  usages: vi.fn(),
  codes: vi.fn(),
  notif: vi.fn(),
  settlements: vi.fn(),
  updates: vi.fn(),
  sets: [] as Array<{ key: string; value: any }>,
  roleQueries: [] as string[],
  jobs: new Map<string, any>(),
}));

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    getAll: async (...refs: any[]) => refs.map((r: any) => ({ id: r?.id, exists: false, data: () => ({}) })),
    collection: (name: string) => ({
      doc: (id: string) => ({
        id,
        get: async () => ({ exists: h.jobs.has(id), data: () => h.jobs.get(id) }),
        update: async (p: any) => { h.updates(id, p); },
        set: async (v: any) => { h.sets.push({ key: id, value: v }); },
        delete: async () => undefined,
      }),
      where: (_f: string, _o: string, role: string) => {
        if (name === "appNotifications") h.roleQueries.push(role);
        const q: any = { where: () => q, orderBy: () => q, limit: () => q, get: async () => ({ docs: [] }) };
        return q;
      },
    }),
    batch: () => {
      const ops: Array<() => void> = [];
      return {
        set: (ref: any, v: any) => { ops.push(() => { h.sets.push({ key: ref.id, value: v }); }); },
        delete: (_ref: any) => undefined,
        commit: async () => { ops.forEach((op) => op()); },
      };
    },
  },
}));
vi.mock("./db/partnerReferrals.js", async (orig) => ({ ...(await orig<Record<string, unknown>>()), listReferralUsages: h.usages, listReferralCodes: h.codes }));
vi.mock("./db.js", async (orig) => ({ ...(await orig<Record<string, unknown>>()), listReferralUsages: h.usages, listReferralCodes: h.codes, listPartnerAppNotifications: h.notif }));
vi.mock("./db/partnerSettlements.js", async (orig) => ({ ...(await orig<Record<string, unknown>>()), listPartnerSettlementsForMonth: h.settlements }));
vi.mock("./db/partnerAnalytics.js", async (orig) => ({ ...(await orig<Record<string, unknown>>()), getInactivePartners: async () => [] }));

import { partnerCampaignRouter } from "./routers/partnerCampaignRouter.js";
import { partnerAdminRouter } from "./routers/partnerAdmin.js";
import { updateMessageJobStatus } from "./db/partnerMessaging.js";
import { updatePartnerSiteSettings } from "./db/partnerSettings.js";
import { monthKeyKst } from "../shared/kst.js";

const caller = (role: string) => ({ user: { openId: `${role}-1`, role, branchId: "hq" } }) as any;

beforeEach(() => {
  vi.clearAllMocks();
  h.sets.length = 0;
  h.roleQueries.length = 0;
  h.jobs.clear();
});

describe("FX-MD4", () => {
  it("leaderboard leads = 이번 달 유입 건수", async () => {
    h.settlements.mockResolvedValue([{ partnerId: "p1", name: "A", hqAmount: 100, contracts: 1, confirmedAt: new Date() }]);
    h.usages.mockResolvedValue([
      { referralCode: "p1", createdAt: new Date().toISOString() },
      { referralCode: "p1", createdAt: new Date().toISOString() },
      { referralCode: "p1", createdAt: "2020-01-01T00:00:00Z" },
      { referralCode: "p2", createdAt: new Date().toISOString() },
    ]);
    const res = await partnerCampaignRouter.createCaller(caller("president")).leaderboard();
    expect(res.topPartners[0].leads).toBe(2);
  });

  it("알림: president 는 세 역할, manager 는 agent·manager", async () => {
    h.notif.mockResolvedValue([]);
    await partnerAdminRouter.createCaller(caller("president")).notifications();
    expect(h.notif).toHaveBeenLastCalledWith(["agent", "manager", "admin"], { openId: "president-1", role: "president", branchId: "hq" });
    await partnerAdminRouter.createCaller(caller("manager")).notifications();
    expect(h.notif).toHaveBeenLastCalledWith(["agent", "manager"], { openId: "manager-1", role: "manager", branchId: "hq" });
  });

  it("알림 조회: 배열은 역할마다 질의, 단일 agent 는 agent 만", async () => {
    const { listPartnerAppNotifications } = await vi.importActual<typeof import("./db/partnerAnalytics.js")>("./db/partnerAnalytics.js");
    await listPartnerAppNotifications(["agent", "manager", "admin"], { role: "president", branchId: "hq" });
    expect(h.roleQueries).toEqual(["agent", "manager", "admin"]);
    h.roleQueries.length = 0;
    await listPartnerAppNotifications("agent", { role: "president", branchId: "hq" });
    expect(h.roleQueries).toEqual(["agent"]);
  });

  it("referralPerformance: 상담원은 이름 가림, 팀장은 원문", async () => {
    h.codes.mockResolvedValue([{ code: "C1", label: "L", enabled: true }]);
    h.usages.mockResolvedValue([{ referralCode: "C1", customerName: "홍길동", monthlyTotal: 1 }]);
    const agent = await partnerAdminRouter.createCaller(caller("agent")).referralPerformance({});
    expect(agent[0].usages[0].customerName).not.toBe("홍길동");
    const mgr = await partnerAdminRouter.createCaller(caller("manager")).referralPerformance({});
    expect(mgr[0].usages[0].customerName).toBe("홍길동");
  });

  it("메시지: sent→ready CONFLICT·쓰기 0회, draft→ready 정상", async () => {
    h.jobs.set("j1", { status: "sent" });
    await expect(updateMessageJobStatus("j1", "ready")).rejects.toMatchObject({ code: "CONFLICT" });
    expect(h.updates).not.toHaveBeenCalled();
    h.jobs.set("j2", { status: "draft" });
    await updateMessageJobStatus("j2", "ready");
    expect(h.updates).toHaveBeenCalledTimes(1);
  });

  it("공지 기준월을 비우면 이번 달", async () => {
    await updatePartnerSiteSettings({ recruitingClaims: { asOf: "" } } as any);
    const claims = h.sets.find((s) => s.key === "recruitingClaims");
    expect(JSON.parse(claims?.value.settingValue).asOf).toBe(monthKeyKst());
  });

  it("applyLockedWeekdays [6,0,6] -> [0,6] 저장", async () => {
    await updatePartnerSiteSettings({ applyLockedWeekdays: [6, 0, 6] } as any);
    const locked = h.sets.find((s) => s.key === "applyLockedWeekdays");
    expect(locked?.value.settingValue).toBe("[0,6]");
  });

  it("키 없는 저장은 기존 문서 미변경", async () => {
    h.sets.length = 0;
    await updatePartnerSiteSettings({ kakaoChannelUrl: "https://pf.kakao.com/test" } as any);
    expect(h.sets.some((s) => s.key === "heroEyebrow")).toBe(false);
    expect(h.sets.some((s) => s.key === "heroHeadline")).toBe(false);
    expect(h.sets.some((s) => s.key === "heroStatLine")).toBe(false);
    expect(h.sets.some((s) => s.key === "applyLockedWeekdays")).toBe(false);
  });
});

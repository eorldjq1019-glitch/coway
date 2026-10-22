import { describe, expect, it } from "vitest";
import { computeOpsDashboard } from "./db/opsDashboard.js";
import { computeAgentPerformanceMetrics } from "./db/analyticsLeads.js";

describe("OPS1: opsDashboard 순수 계산 로직 검증", () => {
  const defaultRange = { from: "2026-10-15", to: "2026-10-15" };

  it("① 파트너 지원·isPurged·status deleted 제외", () => {
    const leads = [
      { id: "p1", source: "partner", createdAt: "2026-10-15T10:00:00+09:00" },
      { id: "p2", isPurged: true, createdAt: "2026-10-15T10:00:00+09:00" },
      { id: "p3", status: "deleted", createdAt: "2026-10-15T10:00:00+09:00" },
      { id: "p4", leadStage: "deleted", createdAt: "2026-10-15T10:00:00+09:00" },
      { id: "l1", status: "new", createdAt: "2026-10-15T10:00:00+09:00" },
    ];
    const res = computeOpsDashboard({ leads, users: [], range: defaultRange });
    expect(res.kpi.leads).toBe(1);
    expect(res.funnel.find((f) => f.step === "lead")?.count).toBe(1);
  });

  it("② 대표·개발자·pending 배정 건은 순위에 없음, 지점장 배정 건은 순위에 포함, 배정 0 상담원은 맨 아래에 있음, assignedToUserId 만 있는 건도 집계", () => {
    const users = [
      { openId: "ag1", name: "상담원1", role: "agent" },
      { openId: "ag2", name: "상담원2", role: "agent" },
      { openId: "mgr1", name: "팀장1", role: "manager" },
      { openId: "pres", name: "대표", role: "president" },
      { openId: "dev", name: "개발자", role: "developer" },
      { openId: "bm", name: "지점장", role: "branch_manager" },
      { openId: "pend", name: "승인대기", role: "pending" },
    ];
    const leads = [
      { id: "l1", assigneeId: "pres", createdAt: "2026-10-15T10:00:00+09:00" },
      { id: "l2", assigneeId: "dev", createdAt: "2026-10-15T10:00:00+09:00" },
      { id: "l3", assigneeId: "bm", createdAt: "2026-10-15T10:00:00+09:00" },
      { id: "l4", assigneeId: "pend", createdAt: "2026-10-15T10:00:00+09:00" },
      // assignedToUserId 만 있는 건
      { id: "l5", assignedToUserId: "ag1", leadStage: "won", createdAt: "2026-10-15T10:00:00+09:00" },
      { id: "l6", assigneeId: "mgr1", leadStage: "new", createdAt: "2026-10-15T10:00:00+09:00" },
    ];
    const res = computeOpsDashboard({ leads, users, range: defaultRange });
    const agentIds = res.agents.map((a) => a.userId);
    expect(agentIds).toEqual(["ag1", "mgr1", "bm", "ag2"]);
    expect(agentIds).not.toContain("pres");
    expect(agentIds).not.toContain("dev");
    expect(agentIds).toContain("bm");
    expect(agentIds).not.toContain("pend");

    const ag1 = res.agents.find((a) => a.userId === "ag1")!;
    expect(ag1.assigned).toBe(1);
    expect(ag1.won).toBe(1);
    expect(ag1.conversionRate).toBe(100);

    // 배정 0 상담원은 맨 아래
    expect(res.agents[res.agents.length - 1].userId).toBe("ag2");
    expect(res.agents[res.agents.length - 1].assigned).toBe(0);
  });

  it("③ 첫 응답 [5분,10분,26149분] → 중앙값 10, over24h 1, 30분 안 2/3", () => {
    const base = new Date("2026-10-15T09:00:00+09:00").getTime();
    const leads = [
      { id: "l1", createdAt: new Date(base), firstContactAt: new Date(base + 5 * 60000) },
      { id: "l2", createdAt: new Date(base), firstContactAt: new Date(base + 10 * 60000) },
      { id: "l3", createdAt: new Date(base), firstContactAt: new Date(base + 26149 * 60000) },
    ];
    const res = computeOpsDashboard({ leads, users: [], range: defaultRange });
    expect(res.kpi.firstResponseMedianMin).toBe(10);
    expect(res.kpi.over24hCount).toBe(1);
    expect(res.kpi.within30Rate).toBe(67);
  });

  it("④ 마감 전 응답률 — slaDueAt 접수+4h, 미응답 마감 전 분모 제외·마감 후 실패, slaDueAt 없는 건 제외", () => {
    const now = new Date("2026-10-15T14:00:00+09:00");
    const leads = [
      // 1. 응답 성공: 11:00 <= 13:00 (성공)
      { id: "l1", createdAt: "2026-10-15T09:00:00+09:00", slaDueAt: "2026-10-15T13:00:00+09:00", firstContactAt: "2026-10-15T11:00:00+09:00" },
      // 2. 응답 실패: 14:00 > 13:00 (실패)
      { id: "l2", createdAt: "2026-10-15T09:00:00+09:00", slaDueAt: "2026-10-15T13:00:00+09:00", firstContactAt: "2026-10-15T14:00:00+09:00" },
      // 3. 미응답 마감 전: slaDueAt 16:00 > now 14:00 (분모 제외)
      { id: "l3", createdAt: "2026-10-15T12:00:00+09:00", slaDueAt: "2026-10-15T16:00:00+09:00", firstContactAt: null },
      // 4. 미응답 마감 후: slaDueAt 12:00 <= now 14:00 (실패로 분모 포함)
      { id: "l4", createdAt: "2026-10-15T08:00:00+09:00", slaDueAt: "2026-10-15T12:00:00+09:00", firstContactAt: null },
      // 5. slaDueAt 없음 (분모 제외)
      { id: "l5", createdAt: "2026-10-15T09:00:00+09:00", slaDueAt: null, firstContactAt: "2026-10-15T10:00:00+09:00" },
    ];
    const res = computeOpsDashboard({ leads, users: [], range: defaultRange, now });
    // 분모 = l1, l2, l4 (3건), 분자 = l1 (1건) -> 1/3 = 33%
    expect(res.kpi.slaComplianceRate).toBe(33);
  });

  it("⑤ daily 빈 날 0 채움 + KST 경계(UTC 2026-10-18T15:00Z 접수 = 10-19)", () => {
    const range = { from: "2026-10-18", to: "2026-10-20" };
    const leads = [
      { id: "l1", createdAt: "2026-10-18T15:00:00Z" }, // KST 10-19 00:00:00
    ];
    const res = computeOpsDashboard({ leads, users: [], range });
    expect(res.daily).toHaveLength(3);
    expect(res.daily[0]).toEqual({ date: "2026-10-18", visitors: null, leads: 0, won: 0 });
    expect(res.daily[1]).toEqual({ date: "2026-10-19", visitors: null, leads: 1, won: 0 });
    expect(res.daily[2]).toEqual({ date: "2026-10-20", visitors: null, leads: 0, won: 0 });
  });

  it("⑥ productId 단수+productIds 중복 제거", () => {
    const leads = [
      {
        id: "l1",
        createdAt: "2026-10-15T10:00:00+09:00",
        leadStage: "won",
        planJson: { productIds: ["pA", "pB", "pA"], productId: "pB" },
      },
    ];
    const products = [{ id: "pA", name: "정수기 A" }];
    const res = computeOpsDashboard({ leads, users: [], products, range: defaultRange });
    expect(res.products).toHaveLength(2);
    const pA = res.products.find((p) => p.productId === "pA")!;
    expect(pA.name).toBe("정수기 A");
    expect(pA.interested).toBe(1);
    expect(pA.won).toBe(1);

    const pB = res.products.find((p) => p.productId === "pB")!;
    expect(pB.name).toBe("삭제된 제품");
    expect(pB.interested).toBe(1);
    expect(pB.won).toBe(1);
  });

  it("⑦ 방문 null 이면 visitors·funnel 방문 단계 null", () => {
    const leads = [{ id: "l1", createdAt: "2026-10-15T10:00:00+09:00", leadStage: "won" }];
    const res = computeOpsDashboard({ leads, users: [], analytics: null, range: defaultRange });
    expect(res.kpi.visitors).toBeNull();
    expect(res.devices).toBeNull();
    expect(res.funnel).toEqual([
      { step: "visit", count: null },
      { step: "product_view", count: null },
      { step: "consult_open", count: null },
      { step: "lead", count: 1 },
      { step: "won", count: 1 },
    ]);
  });

  it("⑧ 계약 이후 단계(installed, contract-sent, submitted-to-hq) 계약 집계 및 lost·on_hold 제외", () => {
    const leads = [
      { id: "w1", leadStage: "installed", createdAt: "2026-10-15T10:00:00+09:00" },
      { id: "w2", leadStage: "contract-sent", createdAt: "2026-10-15T10:00:00+09:00" },
      { id: "w3", leadStage: "submitted-to-hq", createdAt: "2026-10-15T10:00:00+09:00" },
      { id: "l1", leadStage: "lost", createdAt: "2026-10-15T10:00:00+09:00" },
      { id: "l2", leadStage: "on_hold", createdAt: "2026-10-15T10:00:00+09:00" },
    ];
    const res = computeOpsDashboard({ leads, users: [], range: defaultRange });
    expect(res.kpi.leads).toBe(5);
    expect(res.kpi.won).toBe(3);
    expect(res.kpi.conversionRate).toBe(60);

    const agentLeads = [
      { id: "al1", assigneeId: "ag1", leadStage: "installed", createdAt: "2026-10-15T10:00:00+09:00" },
      { id: "al2", assigneeId: "ag1", leadStage: "lost", createdAt: "2026-10-15T10:00:00+09:00" },
    ];
    const users = [{ openId: "ag1", name: "상담원1", role: "agent" }];
    const perf = computeAgentPerformanceMetrics(agentLeads, users);
    expect(perf[0].assignedCount).toBe(2);
    expect(perf[0].wonCount).toBe(1);
    expect(perf[0].conversionRate).toBe(50);
  });
});

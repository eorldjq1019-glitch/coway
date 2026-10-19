import { describe, it, expect, vi, beforeEach } from "vitest";
import { Timestamp } from "firebase-admin/firestore";
import { runDailyAggregation } from "./db/dailyAggregation.js";
import { marketingConsentsRouter } from "./routers/marketingConsents.js";
import { consultationsExportRouter } from "./routers/consultationsExport.js";
import { getPartnerAnalytics } from "./db/partnerAnalytics.js";
import { listOperationsLeads } from "./db/partnerLeads.js";
import { clearMemo } from "./db/readMemo.js";

const TARGET_DATE = "2026-09-05";
const tStart = new Date(`${TARGET_DATE}T00:00:00+09:00`);

const fixtureDocs: any[] = [
  {
    id: "c-1",
    name: "고객A",
    customerName: "고객A",
    phone: "010-1111-2222",
    source: "home_form",
    referralCode: "P1",
    status: "new",
    leadStage: "new",
    branchId: "branch-1",
    marketingConsentAt: new Date(`${TARGET_DATE}T10:00:00+09:00`),
    createdAt: Timestamp.fromDate(new Date(`${TARGET_DATE}T10:00:00+09:00`)),
  },
  {
    id: "c-2",
    name: "고객B",
    customerName: "고객B",
    phone: "010-3333-4444",
    referralCode: "P1",
    status: "new",
    leadStage: "new",
    branchId: "branch-1",
    marketingConsentAt: new Date(`${TARGET_DATE}T11:00:00+09:00`),
    createdAt: Timestamp.fromDate(new Date(`${TARGET_DATE}T11:00:00+09:00`)),
  },
  {
    id: "c-3",
    name: "***",
    customerName: "***",
    phone: "010-****-****",
    source: "home_form",
    isPurged: true,
    status: "new",
    leadStage: "new",
    branchId: "branch-1",
    marketingConsentAt: new Date(`${TARGET_DATE}T12:00:00+09:00`),
    createdAt: Timestamp.fromDate(new Date(`${TARGET_DATE}T12:00:00+09:00`)),
  },
  {
    id: "p-1",
    name: "파트너지원1",
    phone: "010-5555-6666",
    source: "partner_application",
    referralCode: "P1",
    status: "new",
    leadStage: "new",
    branchId: "branch-1",
    inboundChannel: "partner_recruiting",
    marketingConsentAt: new Date(`${TARGET_DATE}T13:00:00+09:00`),
    createdAt: Timestamp.fromDate(new Date(`${TARGET_DATE}T13:00:00+09:00`)),
  },
  {
    id: "p-2",
    name: "파트너지원2",
    phone: "010-7777-8888",
    partnerApprovalStatus: "pending",
    status: "new",
    leadStage: "new",
    branchId: "branch-1",
    marketingConsentAt: new Date(`${TARGET_DATE}T14:00:00+09:00`),
    createdAt: Timestamp.fromDate(new Date(`${TARGET_DATE}T14:00:00+09:00`)),
  },
];

vi.mock("./_core/firestore.js", () => {
  function makeQuery(items: any[]) {
    let filtered = [...items];
    let queryLimit = 5000;
    const q: any = {
      where: vi.fn((field: string, op: string, val: any) => {
        if (field === "createdAt") {
          const tVal = val?.toMillis ? val.toMillis() : (val instanceof Date ? val.getTime() : new Date(val).getTime());
          filtered = filtered.filter((d) => {
            const raw = d.createdAt;
            const t = raw?.toMillis ? raw.toMillis() : (raw instanceof Date ? raw.getTime() : new Date(raw).getTime());
            return op === ">=" ? t >= tVal : op === "<=" ? t <= tVal : true;
          });
        }
        if (field === "marketingConsentAt" && op === "!=") {
          filtered = filtered.filter((d) => d.marketingConsentAt != null);
        }
        if (field === "branchId" && op === "in") {
          filtered = filtered.filter((d) => Array.isArray(val) && val.includes(d.branchId));
        }
        return q;
      }),
      orderBy: vi.fn(() => q),
      limit: vi.fn((n: number) => { queryLimit = n; return q; }),
      get: vi.fn(async () => ({
        size: Math.min(filtered.length, queryLimit),
        docs: filtered.slice(0, queryLimit).map((doc) => ({
          id: doc.id,
          data: () => doc,
        })),
      })),
    };
    return q;
  }

  return {
    firestore: {
      collection: vi.fn((colName: string) => {
        if (colName === "consultationRequests") return makeQuery(fixtureDocs);
        if (colName === "dailyStats") {
          return { doc: vi.fn(() => ({ set: vi.fn().mockResolvedValue(undefined) })) };
        }
        if (colName === "auditLogs" || colName === "consultationEvents" || colName === "appNotifications") {
          return { add: vi.fn().mockResolvedValue({ id: "mock-id" }) };
        }
        return makeQuery([]);
      }),
    },
  };
});

vi.mock("./db/dailyVisitors.js", () => ({
  countDailyVisitors: vi.fn().mockResolvedValue({ visitors: 10, capped: false, source: "rest", status: "ok" }),
}));

describe("PSEP1b: 고객 3(그중 파기 1) + 파트너 지원 2 분리 검증", () => {
  beforeEach(() => {
    clearMemo();
    vi.clearAllMocks();
  });

  it("① 일일 집계 totalLeads 2·partnerReferrals 2 (고객 파기 제외)", async () => {
    const res = await runDailyAggregation(TARGET_DATE);
    expect(res.totalLeads).toBe(2);
    expect(res.partnerReferrals).toBe(2);
    expect(res.newLeads).toBe(2);
    expect(res.leadsByBranch["branch-1"]).toBe(2);
  });

  it("② 마케팅 동의 분류 — 파트너 지원이 '고객' 칸에 없음", async () => {
    const caller = marketingConsentsRouter.createCaller({
      user: { openId: "pres-1", role: "president" },
    } as any);
    const customerList = await caller.list({ source: "customer" });
    expect(customerList.items).toHaveLength(2);
    expect(customerList.items.every((i) => i.source === "customer")).toBe(true);
    expect(customerList.items.some((i) => i.id === "p-1" || i.id === "p-2")).toBe(false);

    const partnerList = await caller.list({ source: "partner" });
    expect(partnerList.items).toHaveLength(2);
    expect(partnerList.items.every((i) => i.source === "partner")).toBe(true);
    expect(partnerList.items.some((i) => i.id === "c-1" || i.id === "c-2" || i.id === "c-3")).toBe(false);
  });

  it("③ 고객 CSV 행 2 (파트너 지원 및 파기 제외)", async () => {
    const caller = consultationsExportRouter.createCaller({
      user: { openId: "pres-1", role: "president", email: "pres@coway.test" },
    } as any);
    const res = await caller.exportCsv({ reason: "고객 CSV 내보내기 검증", includeContact: false });
    expect(res.rowCount).toBe(2);
    expect(res.csv).toContain("고객A");
    expect(res.csv).toContain("고객B");
    expect(res.csv).not.toContain("파트너지원1");
    expect(res.csv).not.toContain("파트너지원2");
  });

  it("④ 파트너 분석 consultations 4(파기 제외) & referralLeads P1 = 3", async () => {
    const res = await getPartnerAnalytics(tStart);
    expect(res.consultations).toBe(4);
    expect(res.referralLeads.find((r) => r.code === "P1")?.count).toBe(3);
  });

  it("⑤ partnerLeads 2(고객 0, source 없는 문서 0건)", async () => {
    const leads = await listOperationsLeads(50);
    expect(leads).toHaveLength(2);
    expect(leads.map((l) => l.id)).toEqual(expect.arrayContaining(["p-1", "p-2"]));
    expect(leads.some((l) => l.id.startsWith("c-"))).toBe(false);
    expect(leads.some((l) => l.id === "c-2")).toBe(false);
  });

  it("⑥ 깔때기 접수 단계 2", async () => {
    const res = await getPartnerAnalytics(tStart);
    expect(res.funnelStats.applied).toBe(2);
  });
});

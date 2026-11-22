import { beforeEach, describe, expect, it, vi } from "vitest";
import { loadPartnerDashboard } from "./partnerDashboard.js";
import { clearAllReadCache } from "./readCache.js";

type MockDoc = { id: string; data: Record<string, unknown> };
const whereCalls: Array<{ col: string; field: string; op: string; val: unknown }> = [];
const limitCalls: Array<{ col: string; n: number }> = [];
let mockCollections: Record<string, MockDoc[]> = {};
let throwCollections = new Set<string>();
const mockLoadAnalyticsSummary = vi.fn();

vi.mock("../_core/firestore.js", () => ({
  firestore: {
    collection: (col: string) => {
      let branchFilter: string[] | null = null;
      const chain = {
        where: (field: string, op: string, val: unknown) => {
          whereCalls.push({ col, field, op, val });
          if (field === "branchId" && op === "in" && Array.isArray(val)) {
            branchFilter = val as string[];
          }
          return chain;
        },
        limit: (n: number) => {
          limitCalls.push({ col, n });
          return chain;
        },
        get: async () => {
          if (throwCollections.has(col)) throw new Error(`mock error: ${col}`);
          const raw = mockCollections[col] ?? [];
          const filtered = branchFilter
            ? raw.filter((d) => typeof d.data.branchId === "string" && branchFilter!.includes(d.data.branchId))
            : raw;
          return {
            size: filtered.length,
            docs: filtered.map((d) => ({ id: d.id, data: () => d.data })),
          };
        },
      };
      return chain;
    },
  },
}));

vi.mock("./analyticsSummary.js", () => ({
  loadAnalyticsSummary: (...args: unknown[]) => mockLoadAnalyticsSummary(...args),
}));

const NOW = Date.UTC(2026, 10, 19, 3, 0, 0);

describe("loadPartnerDashboard", () => {
  beforeEach(() => {
    clearAllReadCache();
    whereCalls.length = 0;
    limitCalls.length = 0;
    throwCollections = new Set();
    mockCollections = {};
    mockLoadAnalyticsSummary.mockReset();
    mockLoadAnalyticsSummary.mockResolvedValue({
      uniqueVisitors: 40,
      funnel: [
        { stage: "apply_start", count: 12 },
        { stage: "apply_submit", count: 5 },
      ],
    });
  });

  it("all 범위에서 consultationRequests where/limit 및 funnel30 을 반환한다", async () => {
    mockCollections.consultationRequests = [
      {
        id: "c1",
        data: {
          leadSource: "partner_recruiting",
          partnerApprovalStatus: "pending",
          status: "new",
          createdAt: NOW - 1000,
          name: "테스트가",
          phone: "010-0000-0000",
          email: "test@example.com",
        },
      },
    ];
    const res = await loadPartnerDashboard({ kind: "all" }, NOW);

    expect(whereCalls).toContainEqual({
      col: "consultationRequests",
      field: "partnerApprovalStatus",
      op: "in",
      val: ["pending", "approved", "rejected"],
    });
    expect(limitCalls).toContainEqual({ col: "consultationRequests", n: 3000 });
    expect(res.funnel30).toEqual({ visitors: 40, applyStarts: 12, applySubmits: 1, approved: 0 });
    const json = JSON.stringify(res);
    expect(json).not.toContain("010-0000-0000");
    expect(json).not.toContain("test@example.com");
  });

  it("only 범위에서 ids 11개면 branchId in 조회 2번, funnel/compliance null", async () => {
    const ids = Array.from({ length: 11 }, (_, i) => `b${i + 1}`);
    mockCollections.consultationRequests = [
      {
        id: "c1",
        data: {
          branchId: "b1",
          leadSource: "partner_recruiting",
          partnerApprovalStatus: "pending",
          status: "new",
          createdAt: NOW - 1000,
        },
      },
    ];
    mockCollections.partner_documents = [
      { id: "d1", data: { status: "submitted", partnerId: "c1" } },
      { id: "d2", data: { status: "submitted", partnerId: "other-branch-c" } },
    ];
    const res = await loadPartnerDashboard({ kind: "only", ids }, NOW);
    const branchQueries = whereCalls.filter((w) => w.col === "consultationRequests" && w.field === "branchId");
    expect(branchQueries).toHaveLength(2);
    expect((branchQueries[0].val as string[]).length).toBe(10);
    expect((branchQueries[1].val as string[]).length).toBe(1);
    expect(res.funnel30.visitors).toBeNull();
    expect(res.funnel30.applySubmits).toBe(1);
    expect(res.complianceOpen).toBeNull();
    expect(mockLoadAnalyticsSummary).not.toHaveBeenCalled();
    expect(res.docsPending).toBe(1);
  });

  it("loadAnalyticsSummary 가 throw 해도 결과가 나오고 visitors 는 null 이다", async () => {
    mockLoadAnalyticsSummary.mockRejectedValue(new Error("analytics down"));
    const res = await loadPartnerDashboard({ kind: "all" }, NOW);
    expect(res.funnel30.visitors).toBeNull();
  });

  it("referralCodes 중 ownerConsultationId 없는 문서는 제외하고 isPurged:true 는 무시한다", async () => {
    mockCollections.consultationRequests = [
      {
        id: "purged",
        data: {
          leadSource: "partner_recruiting",
          partnerApprovalStatus: "pending",
          status: "new",
          createdAt: NOW,
          isPurged: true,
        },
      },
    ];
    mockCollections.referralCodes = [
      { id: "r1", data: { ownerConsultationId: "c1", createdAt: NOW } },
      { id: "r2", data: { ownerConsultationId: "", createdAt: NOW } },
      { id: "r3", data: { createdAt: NOW } },
    ];
    const res = await loadPartnerDashboard({ kind: "all" }, NOW);
    expect(res.approvalPending).toBe(0);
    expect(res.approvedThisMonth).toBe(1);
  });

  it("지원자 조회 문서 수 3000 이면 truncated true, partner_documents throw 시 docsPending 0", async () => {
    mockCollections.consultationRequests = Array.from({ length: 3000 }, (_, i) => ({
      id: `c${i}`,
      data: {
        leadSource: "partner_recruiting",
        partnerApprovalStatus: "pending",
        status: "new",
        createdAt: NOW,
      },
    }));
    throwCollections.add("partner_documents");
    const res = await loadPartnerDashboard({ kind: "all" }, NOW);
    expect(res.truncated).toBe(true);
    expect(res.docsPending).toBe(0);
  });
});

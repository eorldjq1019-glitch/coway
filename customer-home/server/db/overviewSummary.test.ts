import { describe, expect, it, vi, beforeEach } from "vitest";

let mockConsultations: any[] = [];
let firestoreGetCount = 0;

vi.mock("../_core/firestore.js", () => {
  const chain: any = {
    where: vi.fn(() => chain),
    limit: vi.fn(() => chain),
    get: vi.fn(async () => {
      firestoreGetCount++;
      return {
        docs: mockConsultations.map((c, idx) => ({
          id: `doc-${idx}`,
          data: () => c,
        })),
      };
    }),
  };
  return {
    firestore: {
      collection: vi.fn(() => chain),
    },
  };
});

vi.mock("./business.org.js", () => ({
  listOrganizationUnits: vi.fn(async () => [
    { id: "b-gangnam", name: "강남지점", unitType: "branch", code: "GN", active: 1 },
    { id: "b-mapo", name: "마포지점", unitType: "branch", code: "MP", active: 1 },
  ]),
}));

import {
  getOverviewSummary,
  clearOverviewCache,
  _setRedisClientForTests,
} from "./overviewSummary.js";

describe("overviewSummary DB & business tests", () => {
  beforeEach(() => {
    clearOverviewCache();
    _setRedisClientForTests(null);
    mockConsultations = [];
    firestoreGetCount = 0;
  });

  it("KST 월 경계(UTC 10-31T15:30 계약은 11월)", async () => {
    // 2026-10-31T15:30:00Z -> KST 2026-11-01T00:30:00 (11월)
    // 2026-10-31T14:30:00Z -> KST 2026-10-31T23:30:00 (10월)
    mockConsultations = [
      {
        id: "c1",
        createdAt: "2026-10-25T00:00:00Z",
        contractedAt: "2026-10-31T15:30:00Z",
        leadStage: "won",
        quoteSnapshot: { monthlyFee: 30000 },
      },
      {
        id: "c2",
        createdAt: "2026-10-25T00:00:00Z",
        contractedAt: "2026-10-31T14:30:00Z",
        leadStage: "won",
        quoteSnapshot: { monthlyFee: 40000 },
      },
    ];

    const novNow = new Date("2026-11-05T12:00:00+09:00");
    const resNov = await getOverviewSummary({ days: 30, now: novNow, forceRefresh: true });

    // c1은 11월, c2는 10월이므로 11월 집계에는 c1 1건만 포함되어야 함
    expect(resNov.month.contractCount).toBe(1);
    expect(resNov.month.contractMonthlyFee).toBe(30000);

    clearOverviewCache();
    const octNow = new Date("2026-10-31T23:59:00+09:00");
    const resOct = await getOverviewSummary({ days: 30, now: octNow, forceRefresh: true });

    // 10월 집계에는 c2 1건만 포함되어야 함
    expect(resOct.month.contractCount).toBe(1);
    expect(resOct.month.contractMonthlyFee).toBe(40000);
  });

  it("계약일 없는 상담 제외", async () => {
    mockConsultations = [
      {
        id: "c1",
        createdAt: "2026-10-15T00:00:00Z",
        contractedAt: null,
        leadStage: "won",
      },
      {
        id: "c2",
        createdAt: "2026-10-15T00:00:00Z",
        leadStage: "consulting",
      },
      {
        id: "c3",
        createdAt: "2026-10-15T00:00:00Z",
        contractedAt: "2026-10-16T00:00:00Z",
        leadStage: "won",
        quoteSnapshot: { monthlyFee: 25000 },
      },
    ];

    const res = await getOverviewSummary({
      days: 30,
      now: new Date("2026-10-20T00:00:00+09:00"),
      forceRefresh: true,
    });

    expect(res.month.contractCount).toBe(1);
    expect(res.month.contractMonthlyFee).toBe(25000);
  });

  it("월 렌탈료 근거 우선순위·0 처리", async () => {
    mockConsultations = [
      // 1순위: quoteSnapshot.monthlyFee > 0
      {
        id: "c1",
        createdAt: "2026-10-10T00:00:00Z",
        contractedAt: "2026-10-10T10:00:00+09:00",
        leadStage: "won",
        quoteSnapshot: { monthlyFee: 32000 },
        planJson: { monthlyTotal: 28000 },
      },
      // 2순위: quote 없음, planJson.monthlyTotal > 0
      {
        id: "c2",
        createdAt: "2026-10-11T00:00:00Z",
        contractedAt: "2026-10-11T10:00:00+09:00",
        leadStage: "won",
        planJson: { monthlyTotal: 18000 },
      },
      // 둘 다 없음 -> 0원
      {
        id: "c3",
        createdAt: "2026-10-12T00:00:00Z",
        contractedAt: "2026-10-12T10:00:00+09:00",
        leadStage: "won",
      },
    ];

    const res = await getOverviewSummary({
      days: 30,
      now: new Date("2026-10-20T00:00:00+09:00"),
      forceRefresh: true,
    });

    expect(res.month.contractCount).toBe(3);
    expect(res.month.contractMonthlyFee).toBe(50000);
    expect(res.month.fromQuote).toBe(1);
    expect(res.month.fromPlan).toBe(1);
    expect(res.month.missing).toBe(1);
    expect(res.month.feeBasis).toEqual({
      total: 50000,
      fromQuote: 1,
      fromPlan: 1,
      missing: 1,
    });
  });

  it("days 별 캐시 키 분리", async () => {
    mockConsultations = [
      {
        id: "c1",
        createdAt: "2026-10-15T00:00:00Z",
        contractedAt: "2026-10-15T10:00:00+09:00",
        leadStage: "won",
      },
    ];

    const res7 = await getOverviewSummary({ days: 7, now: new Date("2026-10-20T00:00:00+09:00") });
    expect(res7.daily).toHaveLength(7);

    const res90 = await getOverviewSummary({ days: 90, now: new Date("2026-10-20T00:00:00+09:00") });
    expect(res90.daily).toHaveLength(90);

    const res30 = await getOverviewSummary({ days: 30, now: new Date("2026-10-20T00:00:00+09:00") });
    expect(res30.daily).toHaveLength(30);
  });

  it("동시 호출 2번에 Firestore 읽기 1번(single-flight)", async () => {
    mockConsultations = [
      {
        id: "c1",
        createdAt: "2026-10-15T00:00:00Z",
        contractedAt: "2026-10-15T10:00:00+09:00",
        leadStage: "won",
      },
    ];

    const [res1, res2] = await Promise.all([
      getOverviewSummary({ days: 30, now: new Date("2026-10-20T00:00:00+09:00") }),
      getOverviewSummary({ days: 30, now: new Date("2026-10-20T00:00:00+09:00") }),
    ]);

    expect(res1).toEqual(res2);
    // leads query 1회 + contracts query 1회 = 총 2회 get() (호출 2개에 4회가 아님)
    expect(firestoreGetCount).toBe(2);
  });

  it("truncated 플래그 및 상한 5000 처리", async () => {
    // 5001건 생성
    mockConsultations = Array.from({ length: 5001 }, (_, i) => ({
      id: `c-${i}`,
      createdAt: "2026-10-15T00:00:00Z",
      contractedAt: "2026-10-15T10:00:00+09:00",
      leadStage: "won",
    }));

    const res = await getOverviewSummary({
      days: 30,
      now: new Date("2026-10-20T00:00:00+09:00"),
      forceRefresh: true,
    });

    expect(res.truncated).toBe(true);
    expect(res.month.contractCount).toBe(5000);
  });
});

import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  unitPriceFor,
  calcUsagePerformance,
  aggregateReferralPerformanceForCode,
  fetchProductSummaries,
  type CatalogProductItem,
} from "./referralPerformanceCalc.js";
import { monthKeyKst } from "../../shared/kst.js";
import { clearAllReadCache } from "./readCache.js";

const { mockGetAll } = vi.hoisted(() => ({ mockGetAll: vi.fn() }));

vi.mock("../_core/firestore.js", () => ({
  firestore: {
    getAll: (...args: any[]) => mockGetAll(...args),
    collection: (name: string) => ({
      doc: (id: string) => ({ id, path: `${name}/${id}` }),
    }),
  },
}));

beforeEach(() => {
  vi.clearAllMocks();
  clearAllReadCache();
});

const sampleCatalog = new Map<string, CatalogProductItem>([
  ["p-water", { id: "p-water", name: "아이콘 정수기", category: "정수기" }],
  ["p-bidet", { id: "p-bidet", name: "더블케어 비데", category: "비데" }],
]);

describe("referralPerformanceCalc", () => {
  it("(a) 정수기 단가 50,000·비데 미설정+기본 30,000 → 정수기 1+비데 1 = 80,000", () => {
    const commission = {
      byCategory: { 정수기: 50000 },
      perUnitKrw: 30000,
    };
    expect(unitPriceFor("정수기", commission)).toBe(50000);
    expect(unitPriceFor("비데", commission)).toBe(30000);

    const res = calcUsagePerformance(["p-water", "p-bidet"], sampleCatalog, commission);
    expect(res.missingPrice).toBe(false);
    expect(res.amount).toBe(80000);
    expect(res.products).toHaveLength(2);
    expect(res.products[0].unitPrice).toBe(50000);
    expect(res.products[1].unitPrice).toBe(30000);
  });

  it("(b) byCategory·기본 둘 다 없음 → amount null·missingPrice", () => {
    const commission = {};
    const res = calcUsagePerformance(["p-water"], sampleCatalog, commission);
    expect(res.missingPrice).toBe(true);
    expect(res.amount).toBeNull();
    expect(res.products[0].unitPrice).toBeNull();
  });

  it("(c) 카탈로그에 없는 productId → missingPrice", () => {
    const commission = { perUnitKrw: 30000 };
    const res = calcUsagePerformance(["unknown-product-id"], sampleCatalog, commission);
    expect(res.missingPrice).toBe(true);
    expect(res.amount).toBeNull();
    expect(res.products[0].unitPrice).toBeNull();
    expect(res.products[0].name).toBe("unknown-product-id");
  });

  it("(d) 이번 달 접수 2건 중 installed 1건 → expected 합 2건·confirmed 1건", () => {
    const commission = { perUnitKrw: 40000 };
    const stageMap = new Map([["c1", "consulting"], ["c2", "installed"]]);
    const now = new Date("2026-10-15T12:00:00+09:00");
    const usages = [
      { id: "u1", consultationId: "c1", productIds: ["p-water"], createdAt: "2026-10-02T10:00:00+09:00" },
      { id: "u2", consultationId: "c2", productIds: ["p-bidet"], createdAt: "2026-10-05T10:00:00+09:00" },
    ];

    const res = aggregateReferralPerformanceForCode({
      code: "CODE-D", usages, catalogMap: sampleCatalog, commission, stageMap, now,
    });

    expect(res.usageCount).toBe(2);
    expect(res.expectedThisMonth).toBe(80000);
    expect(res.confirmedThisMonth).toBe(40000);
    expect(res.installedCount).toBe(1);
    expect(res.missingPriceCount).toBe(0);
  });

  it("(e) 지난달 installed 건은 이번 달 합에 0", () => {
    const commission = { perUnitKrw: 50000 };
    const stageMap = new Map([["c-old", "installed"]]);
    const now = new Date("2026-10-15T12:00:00+09:00");
    const usages = [
      { id: "u-old", consultationId: "c-old", productIds: ["p-water"], createdAt: "2026-09-20T10:00:00+09:00" },
    ];

    const res = aggregateReferralPerformanceForCode({
      code: "CODE-E", usages, catalogMap: sampleCatalog, commission, stageMap, now,
    });

    expect(res.usageCount).toBe(1);
    expect(res.expectedThisMonth).toBe(0);
    expect(res.confirmedThisMonth).toBe(0);
    expect(res.installedCount).toBe(1);
  });

  it("(f) KST 월 경계 — UTC 2026-10-31T15:30Z 접수는 11월", () => {
    const utcIso = "2026-10-31T15:30:00Z";
    expect(monthKeyKst(utcIso)).toBe("2026-11");

    const commission = { perUnitKrw: 30000 };
    const stageMap = new Map([["c-boundary", "new"]]);
    const novNow = new Date("2026-11-01T10:00:00+09:00");
    const octNow = new Date("2026-10-31T12:00:00+09:00");
    const usages = [{ id: "u-b", consultationId: "c-boundary", productIds: ["p-water"], createdAt: utcIso }];

    const octRes = aggregateReferralPerformanceForCode({
      code: "CODE-F", usages, catalogMap: sampleCatalog, commission, stageMap, now: octNow,
    });
    expect(octRes.expectedThisMonth).toBe(0);

    const novRes = aggregateReferralPerformanceForCode({
      code: "CODE-F", usages, catalogMap: sampleCatalog, commission, stageMap, now: novNow,
    });
    expect(novRes.expectedThisMonth).toBe(30000);
  });

  it("(g) productIds 빈 배열 → 0원·missingPrice false", () => {
    const commission = { perUnitKrw: 30000 };
    const res = calcUsagePerformance([], sampleCatalog, commission);
    expect(res.amount).toBe(0);
    expect(res.missingPrice).toBe(false);
    expect(res.products).toEqual([]);

    const agg = aggregateReferralPerformanceForCode({
      code: "CODE-G",
      usages: [{ id: "u-empty", consultationId: "c-empty", productIds: [], createdAt: new Date() }],
      catalogMap: sampleCatalog,
      commission,
      stageMap: new Map(),
    });
    expect(agg.expectedThisMonth).toBe(0);
    expect(agg.missingPriceCount).toBe(0);
  });

  it("(h) byCategory {전기레인지: 260000} + 제품 category '인덕션' → 260000(기본 200000 아님)", () => {
    const commission = { byCategory: { 전기레인지: 260000 }, perUnitKrw: 200000 };
    expect(unitPriceFor("인덕션", commission)).toBe(260000);
  });

  it("(i) 단가표에 '인덕션' 키가 직접 있으면 그 값 우선", () => {
    const commission = { byCategory: { 전기레인지: 260000, 인덕션: 300000 }, perUnitKrw: 200000 };
    expect(unitPriceFor("인덕션", commission)).toBe(300000);
  });
});

describe("fetchProductSummaries", () => {
  it("(a) productIds 가 [] 뿐이면 getAll 0회", async () => {
    const res = await fetchProductSummaries([]);
    expect(res.size).toBe(0);
    expect(mockGetAll).not.toHaveBeenCalled();

    const resEmpty = await fetchProductSummaries(["", ""]);
    expect(resEmpty.size).toBe(0);
    expect(mockGetAll).not.toHaveBeenCalled();
  });

  it("(b) 중복 id 는 한 번만 요청 (정렬·중복제거)", async () => {
    mockGetAll.mockResolvedValueOnce([
      { id: "p-bidet", exists: true, data: () => ({ name: "더블케어 비데", category: "비데" }) },
      { id: "p-water", exists: true, data: () => ({ name: "아이콘 정수기", category: "정수기" }) },
    ]);
    const res = await fetchProductSummaries(["p-water", "p-water", "p-bidet"]);
    expect(mockGetAll).toHaveBeenCalledTimes(1);
    const passedRefs = mockGetAll.mock.calls[0];
    expect(passedRefs.map((r: any) => r.id)).toEqual(["p-bidet", "p-water"]);
    expect(res.size).toBe(2);
    expect(res.get("p-water")).toEqual({ id: "p-water", name: "아이콘 정수기", category: "정수기" });
    expect(res.get("p-bidet")).toEqual({ id: "p-bidet", name: "더블케어 비데", category: "비데" });
  });

  it("(c) 없는 문서 id(exists: false)는 Map 에 없음 → 기존대로 missingPrice", async () => {
    mockGetAll.mockResolvedValueOnce([
      { id: "p-water", exists: true, data: () => ({ name: "아이콘 정수기", category: "정수기" }) },
      { id: "p-missing", exists: false, data: () => ({}) },
    ]);
    const catalog = await fetchProductSummaries(["p-water", "p-missing"]);
    expect(catalog.has("p-water")).toBe(true);
    expect(catalog.has("p-missing")).toBe(false);

    const commission = { perUnitKrw: 30000 };
    const res = calcUsagePerformance(["p-missing"], catalog, commission);
    expect(res.missingPrice).toBe(true);
    expect(res.amount).toBeNull();
  });
});

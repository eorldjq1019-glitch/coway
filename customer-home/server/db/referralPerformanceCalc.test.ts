import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  unitPriceFor, calcUsagePerformance, aggregateReferralPerformanceForCode,
  fetchProductSummaries, getReferralPerformanceData, type CatalogProductItem,
} from "./referralPerformanceCalc.js";
import { monthKeyKst } from "../../shared/kst.js";
import { clearAllReadCache } from "./readCache.js";

const { mockGetAll, mockPartnerGetSetting, mockGetPartnerSiteSettings, mockListReferralCodes, mockListReferralUsages } =
  vi.hoisted(() => ({
    mockGetAll: vi.fn(), mockPartnerGetSetting: vi.fn(), mockGetPartnerSiteSettings: vi.fn(),
    mockListReferralCodes: vi.fn(), mockListReferralUsages: vi.fn(),
  }));

vi.mock("../_core/firestore.js", () => ({
  firestore: {
    getAll: (...args: any[]) => mockGetAll(...args),
    collection: (name: string) => ({ doc: (id: string) => ({ id, path: `${name}/${id}` }) }),
  },
}));
vi.mock("./partnerSettings.js", () => ({
  partnerGetSetting: (...args: any[]) => mockPartnerGetSetting(...args),
  getPartnerSiteSettings: (...args: any[]) => mockGetPartnerSiteSettings(...args),
}));
vi.mock("./partnerReferrals.js", () => ({
  listReferralCodes: (...args: any[]) => mockListReferralCodes(...args),
  listReferralUsages: (...args: any[]) => mockListReferralUsages(...args),
}));

beforeEach(() => { vi.clearAllMocks(); clearAllReadCache(); });

const sampleCatalog = new Map<string, CatalogProductItem>([
  ["p-water", { id: "p-water", name: "아이콘 정수기", category: "정수기" }],
  ["p-bidet", { id: "p-bidet", name: "더블케어 비데", category: "비데" }],
]);

describe("referralPerformanceCalc", () => {
  it("(a) 정수기 단가 50,000·비데 미설정+기본 30,000 → 정수기 1+비데 1 = 80,000", () => {
    const commission = { byCategory: { 정수기: 50000 }, perUnitKrw: 30000 };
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
    const res = calcUsagePerformance(["p-water"], sampleCatalog, {});
    expect(res.missingPrice).toBe(true);
    expect(res.amount).toBeNull();
    expect(res.products[0].unitPrice).toBeNull();
  });

  it("(c) 카탈로그에 없는 productId → missingPrice", () => {
    const res = calcUsagePerformance(["unknown-product-id"], sampleCatalog, { perUnitKrw: 30000 });
    expect(res.missingPrice).toBe(true);
    expect(res.amount).toBeNull();
    expect(res.products[0].unitPrice).toBeNull();
    expect(res.products[0].name).toBe("unknown-product-id");
  });

  it("(d) 이번 달 접수 2건 중 installed 1건 → expected 합 2건·confirmed 1건", () => {
    const stageMap = new Map([["c1", "consulting"], ["c2", "installed"]]);
    const now = new Date("2026-10-15T12:00:00+09:00");
    const usages = [
      { id: "u1", consultationId: "c1", productIds: ["p-water"], createdAt: "2026-10-02T10:00:00+09:00" },
      { id: "u2", consultationId: "c2", productIds: ["p-bidet"], createdAt: "2026-10-05T10:00:00+09:00" },
    ];
    const res = aggregateReferralPerformanceForCode({
      code: "CODE-D", usages, catalogMap: sampleCatalog, commission: { perUnitKrw: 40000 }, stageMap, now,
    });
    expect(res.usageCount).toBe(2);
    expect(res.expectedThisMonth).toBe(80000);
    expect(res.confirmedThisMonth).toBe(40000);
    expect(res.installedCount).toBe(1);
    expect(res.missingPriceCount).toBe(0);
  });

  it("(e) 지난달 installed 건은 이번 달 합에 0", () => {
    const stageMap = new Map([["c-old", "installed"]]);
    const now = new Date("2026-10-15T12:00:00+09:00");
    const usages = [{ id: "u-old", consultationId: "c-old", productIds: ["p-water"], createdAt: "2026-09-20T10:00:00+09:00" }];
    const res = aggregateReferralPerformanceForCode({
      code: "CODE-E", usages, catalogMap: sampleCatalog, commission: { perUnitKrw: 50000 }, stageMap, now,
    });
    expect(res.usageCount).toBe(1);
    expect(res.expectedThisMonth).toBe(0);
    expect(res.confirmedThisMonth).toBe(0);
    expect(res.installedCount).toBe(1);
  });

  it("(f) KST 월 경계 — UTC 2026-10-31T15:30Z 접수는 11월", () => {
    const utcIso = "2026-10-31T15:30:00Z";
    expect(monthKeyKst(utcIso)).toBe("2026-11");
    const stageMap = new Map([["c-boundary", "new"]]);
    const usages = [{ id: "u-b", consultationId: "c-boundary", productIds: ["p-water"], createdAt: utcIso }];
    const octRes = aggregateReferralPerformanceForCode({
      code: "CODE-F", usages, catalogMap: sampleCatalog, commission: { perUnitKrw: 30000 }, stageMap, now: new Date("2026-10-31T12:00:00+09:00"),
    });
    expect(octRes.expectedThisMonth).toBe(0);
    const novRes = aggregateReferralPerformanceForCode({
      code: "CODE-F", usages, catalogMap: sampleCatalog, commission: { perUnitKrw: 30000 }, stageMap, now: new Date("2026-11-01T10:00:00+09:00"),
    });
    expect(novRes.expectedThisMonth).toBe(30000);
  });

  it("(g) productIds 빈 배열 → 0원·missingPrice false", () => {
    const res = calcUsagePerformance([], sampleCatalog, { perUnitKrw: 30000 });
    expect(res.amount).toBe(0);
    expect(res.missingPrice).toBe(false);
    expect(res.products).toEqual([]);
    const agg = aggregateReferralPerformanceForCode({
      code: "CODE-G",
      usages: [{ id: "u-empty", consultationId: "c-empty", productIds: [], createdAt: new Date() }],
      catalogMap: sampleCatalog, commission: { perUnitKrw: 30000 }, stageMap: new Map(),
    });
    expect(agg.expectedThisMonth).toBe(0);
    expect(agg.missingPriceCount).toBe(0);
  });

  it("(h) byCategory {전기레인지: 260000} + 제품 category '인덕션' → 260000(기본 200000 아님)", () => {
    expect(unitPriceFor("인덕션", { byCategory: { 전기레인지: 260000 }, perUnitKrw: 200000 })).toBe(260000);
  });

  it("(i) 단가표에 '인덕션' 키가 직접 있으면 그 값 우선", () => {
    expect(unitPriceFor("인덕션", { byCategory: { 전기레인지: 260000, 인덕션: 300000 }, perUnitKrw: 200000 })).toBe(300000);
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
    const res = calcUsagePerformance(["p-missing"], catalog, { perUnitKrw: 30000 });
    expect(res.missingPrice).toBe(true);
    expect(res.amount).toBeNull();
  });
});

describe("getReferralPerformanceData", () => {
  it("단가 읽기가 siteSettings 문서 1건만(getPartnerSiteSettings 미호출) — 목 호출 횟수 단언", async () => {
    mockListReferralCodes.mockResolvedValue([
      { code: "CODE-1", label: "코드1", ownerName: "홍길동", enabled: true },
    ]);
    mockListReferralUsages.mockResolvedValue([]);
    mockPartnerGetSetting.mockResolvedValue(JSON.stringify({ perUnitKrw: 35000 }));

    const res = await getReferralPerformanceData({ branchScope: { kind: "all" } });

    expect(mockGetPartnerSiteSettings).not.toHaveBeenCalled();
    expect(mockPartnerGetSetting).toHaveBeenCalledTimes(1);
    expect(mockPartnerGetSetting).toHaveBeenCalledWith("commission");
    expect(res).toHaveLength(1);
    expect(res[0].code).toBe("CODE-1");
  });
});

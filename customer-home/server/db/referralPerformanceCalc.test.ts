import { describe, it, expect } from "vitest";
import {
  unitPriceFor,
  calcUsagePerformance,
  aggregateReferralPerformanceForCode,
  type CatalogProductItem,
} from "./referralPerformanceCalc.js";
import { monthKeyKst } from "../../shared/kst.js";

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
      code: "CODE-D",
      usages,
      catalogMap: sampleCatalog,
      commission,
      stageMap,
      now,
    });

    expect(res.usageCount).toBe(2);
    expect(res.expectedThisMonth).toBe(80000); // 2건 합
    expect(res.confirmedThisMonth).toBe(40000); // installed 1건 합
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
      code: "CODE-E",
      usages,
      catalogMap: sampleCatalog,
      commission,
      stageMap,
      now,
    });

    expect(res.usageCount).toBe(1);
    expect(res.expectedThisMonth).toBe(0);
    expect(res.confirmedThisMonth).toBe(0);
    expect(res.installedCount).toBe(1); // 전체 설치 건수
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
    expect(octRes.expectedThisMonth).toBe(0); // 10월에는 미반영

    const novRes = aggregateReferralPerformanceForCode({
      code: "CODE-F", usages, catalogMap: sampleCatalog, commission, stageMap, now: novNow,
    });
    expect(novRes.expectedThisMonth).toBe(30000); // 11월에 반영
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
});

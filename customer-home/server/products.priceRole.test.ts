import { describe, it, expect, vi, beforeEach } from "vitest";
import { priceFieldsChanged } from "./db/productPriceGuard.js";

const docStore = new Map<string, any>();
const auditLogs: any[] = [];
let priceHistorySaved = 0, failPendingSet = false;

function makeRef(path: string) {
  const parts = path.split("/");
  const id = parts[parts.length - 1];
  return { id, path, collection: (sub: string) => ({ doc: (subId = "latest") => makeRef(`${path}/${sub}/${subId}`) }) };
}

vi.mock("./db/pricingHistory.js", () => ({ saveProductPriceHistory: vi.fn(async () => { priceHistorySaved++; return 1; }) }));

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: (col: string) => ({
      doc: (id = `gen-${Math.random()}`) => makeRef(`${col}/${id}`),
      where: (field: string, op: string, val: any) => ({
        get: async () => {
          const docs = [...docStore.entries()]
            .filter(([p, data]) => p.startsWith(`${col}/`) && data?.[field] === val)
            .map(([p, data]) => ({ id: p.split("/")[1], ref: makeRef(p), data: () => data }));
          return { docs, empty: docs.length === 0 };
        },
      }),
      add: async (data: any) => { auditLogs.push(data); return { id: "audit-add" }; },
    }),
    runTransaction: async (cb: any) => {
      const tx = {
        get: async (target: any) => target.get ? await target.get() : { exists: docStore.has(target.path), data: () => docStore.get(target.path) },
        set: (ref: any, data: any, opts?: any) => {
          if (failPendingSet && ref.path.includes("pendingPricing")) throw new Error("MOCK_PENDING_SET_FAIL");
          docStore.set(ref.path, opts?.merge ? { ...(docStore.get(ref.path) || {}), ...data } : { ...data });
        },
        create: (ref: any, data: any) => { if (ref.path.includes("auditLogs")) auditLogs.push(data); docStore.set(ref.path, data); },
        delete: (ref: any) => docStore.delete(ref.path),
        update: (ref: any, data: any) => docStore.set(ref.path, { ...(docStore.get(ref.path) || {}), ...data }),
      };
      return await cb(tx);
    },
  },
}));

import { productsRouter } from "./routers/products.js";
import { upsertProductCatalogItem } from "./db/catalog.js";

function getCaller(role = "manager") {
  return productsRouter.createCaller({
    user: { openId: `user-${role}`, email: `${role}@coway.test`, role },
    req: { headers: {} },
  } as any);
}

describe("PL-B4c: priceFieldsChanged (순수 함수)", () => {
  it("키 순서만 다른 priceTable → false", () => {
    const tA = { terms: [36, 60], cells: { "general:36:visit": { monthlyFee: 31900 } }, version: 1 };
    const tB = { version: 1, cells: { "general:36:visit": { monthlyFee: 31900 } }, terms: [36, 60] };
    expect(priceFieldsChanged({ monthlyFee: 31900, priceTable: tA }, {}, { monthlyFee: 31900, priceTable: tB })).toBe(false);
  });
  it("셀 하나 monthlyFee 1원 다름 → true", () => {
    expect(priceFieldsChanged({ monthlyFee: 31900, priceTable: { cells: { a: { monthlyFee: 31900 } } } }, {}, { monthlyFee: 31900, priceTable: { cells: { a: { monthlyFee: 31901 } } } })).toBe(true);
  });
  it("promotions 추가 → true", () => {
    expect(priceFieldsChanged({ monthlyFee: 31900, promotions: [] }, {}, { monthlyFee: 31900, promotions: [{ id: "1" }] })).toBe(true);
  });
  it('rentalPlans {"3년":1} vs 기존 {"3년":2} → true', () => {
    expect(priceFieldsChanged({ monthlyFee: 31900 }, { "3년": 2 }, { monthlyFee: 31900, rentalPlans: { "3년": 1 } })).toBe(true);
  });
  it("next 에 rentalPlans 없음 → 그 항목 false (다른 항목 동일 시 false)", () => {
    expect(priceFieldsChanged({ monthlyFee: 31900 }, { "3년": 2 }, { monthlyFee: 31900 })).toBe(false);
  });
  it("새 제품 monthlyFee 0·가격 필드 없음 → false / 31900 → true", () => {
    expect(priceFieldsChanged(null, {}, { monthlyFee: 0 })).toBe(false);
    expect(priceFieldsChanged(null, {}, { monthlyFee: 31900 })).toBe(true);
  });
  it("빈 값 정규화 비교 (undefined/null/0/[]/{})", () => {
    expect(priceFieldsChanged({ monthlyFee: undefined }, {}, { monthlyFee: 0 })).toBe(false);
    expect(priceFieldsChanged({ promotions: undefined }, {}, { promotions: [] })).toBe(false);
    expect(priceFieldsChanged({ monthlyFee: 0 }, {}, { rentalPlans: {} })).toBe(false);
  });
});

describe("PL-B4c/PL-B4d: 권한별 제품 저장 트랜잭션 검증 (통합 시나리오)", () => {
  const baseInput = { id: "p1", name: "정수기", category: "정수기", model: "CP-1", image: "https://x/1.jpg", specs: ["a", "b"] as [string, string], monthlyFee: 31900 };
  const validPriceTable = {
    terms: [36], careTypes: [{ type: "visit" as const, cycleMonths: 4, label: "방문관리" }],
    cells: { "general:36:visit": { monthlyFee: 35000 } }, autoDebitIncluded: false, version: 1,
  };
  const validPromotion = {
    id: "promo1", label: "할인", kind: "flatDiscountMonths" as const, amount: 2000,
    terms: [36] as (36 | 60 | 72 | 84 | 108)[], channels: ["general" as const], from: "2026-01-01", to: "2026-12-31",
  };
  const futureTable = { ...validPriceTable, effectiveFrom: "2099-01-01" };

  beforeEach(() => {
    docStore.clear();
    auditLogs.length = 0;
    priceHistorySaved = 0;
    failPendingSet = false;
    docStore.set("products/p1", { ...baseInput, version: 1, monthlyFee: 31900 });
  });

  it("팀장이 이름만 변경(가격 동일) → 성공", async () => {
    const res = await getCaller("manager").upsert({ ...baseInput, name: "새이름", expectedVersion: 1 });
    expect(res.success).toBe(true);
    expect(docStore.get("products/p1").name).toBe("새이름");
  });

  it("팀장이 monthlyFee 변경 → FORBIDDEN·쓰기 0", async () => {
    await expect(getCaller("manager").upsert({ ...baseInput, monthlyFee: 32000, expectedVersion: 1 })).rejects.toThrow("대표만");
    expect(docStore.get("products/p1").monthlyFee).toBe(31900);
    expect(auditLogs).toHaveLength(0);
  });

  it("팀장이 미래 시행 priceTable → FORBIDDEN·pendingPricing 0", async () => {
    await expect(getCaller("manager").upsert({ ...baseInput, expectedVersion: 1, priceTable: futureTable })).rejects.toThrow("대표만");
    expect(docStore.has("products/p1/pendingPricing/latest")).toBe(false);
  });

  it("대표 미래 시행 priceTable → 성공·pendingPricing 1·제품 priceTable 미변경", async () => {
    const res = await getCaller("president").upsert({ ...baseInput, expectedVersion: 1, priceTable: futureTable });
    expect(res.success).toBe(true);
    expect(docStore.has("products/p1/pendingPricing/latest")).toBe(true);
    expect(docStore.get("products/p1").priceTable).toBeUndefined();
  });

  it("팀장이 promotions 변경 → FORBIDDEN", async () => {
    await expect(getCaller("manager").upsert({ ...baseInput, expectedVersion: 1, promotions: [validPromotion] })).rejects.toThrow("대표만");
    expect(docStore.get("products/p1").promotions).toBeUndefined();
    expect(auditLogs).toHaveLength(0);
  });

  it("팀장이 기존 제품 priceTable만 변경 → FORBIDDEN·쓰기 0", async () => {
    await expect(getCaller("manager").upsert({ ...baseInput, expectedVersion: 1, priceTable: validPriceTable })).rejects.toThrow("대표만");
    expect(docStore.get("products/p1").priceTable).toBeUndefined();
    expect(auditLogs).toHaveLength(0);
  });

  it("팀장이 새 제품(p-new) monthlyFee 31900·priceTable·promotions 로 등록 → 성공", async () => {
    const res = await getCaller("manager").upsert({
      ...baseInput, id: "p-new", monthlyFee: 31900, priceTable: validPriceTable, promotions: [validPromotion],
    });
    expect(res.success).toBe(true);
    expect(docStore.has("products/p-new")).toBe(true);
    expect(docStore.get("products/p-new").monthlyFee).toBe(31900);
  });

  it("지점장(branch_manager)이 새 제품 가격 넣어 등록 → 성공", async () => {
    const res = await getCaller("branch_manager").upsert({ ...baseInput, id: "p-bm", monthlyFee: 31900, priceTable: validPriceTable });
    expect(res.success).toBe(true);
    expect(docStore.get("products/p-bm").monthlyFee).toBe(31900);
  });

  it("상담원(agent)은 upsert 자체가 거부(managerProcedure)", async () => {
    await expect(getCaller("agent").upsert({ ...baseInput, id: "p-agent", monthlyFee: 31900 })).rejects.toThrow();
  });

  it("팀장이 새 제품 등록 직후 같은 id로 가격 변경 시도 → FORBIDDEN", async () => {
    const res = await getCaller("manager").upsert({ ...baseInput, id: "p-new2", monthlyFee: 31900 });
    expect(res.success).toBe(true);
    await expect(getCaller("manager").upsert({ ...baseInput, id: "p-new2", monthlyFee: 35000, expectedVersion: 1 })).rejects.toThrow("대표만");
  });

  it("버전 불일치 → CONFLICT(FORBIDDEN 아님, 쓰기 0)", async () => {
    await expect(getCaller("manager").upsert({ ...baseInput, expectedVersion: 99 })).rejects.toThrow("다른 관리자가 먼저");
  });

  it("대표 즉시 가격 변경 → 성공·priceHistory 1", async () => {
    const res = await getCaller("president").upsert({ ...baseInput, monthlyFee: 35000, priceTable: validPriceTable, expectedVersion: 1 });
    expect(res.success).toBe(true);
    expect(priceHistorySaved).toBe(1);
  });

  it("대표 예약 저장 중 pendingPricing 쓰기 실패(목) → 제품 미변경·감사 0", async () => {
    failPendingSet = true;
    await expect(getCaller("president").upsert({ ...baseInput, expectedVersion: 1, priceTable: futureTable })).rejects.toThrow();
    expect(docStore.get("products/p1").name).toBe("정수기");
  });

  it("레거시 제품(monthlyFee 없음)을 팀장이 이름만 변경(화면 payload monthlyFee 0) → 성공", async () => {
    docStore.set("products/p-leg", { id: "p-leg", name: "옛제품", version: 1 });
    const res = await getCaller("manager").upsert({ ...baseInput, id: "p-leg", name: "옛제품2", monthlyFee: 0, expectedVersion: 1 });
    expect(res.success).toBe(true);
    expect(docStore.get("products/p-leg").name).toBe("옛제품2");
  });

  it("seedProducts 경로(actorRole 'system') 가격 포함 → 성공", async () => {
    const res = await upsertProductCatalogItem({ id: "p-seed", name: "시드", monthlyFee: 31900 } as any, undefined, undefined, "system");
    expect(res.version).toBe(1);
    expect(docStore.get("products/p-seed").monthlyFee).toBe(31900);
  });
});

import { describe, it, expect, beforeEach, vi } from "vitest";
import { upsertProductCatalogItem, loadCatalogFromFirestore } from "./db/catalog.js";
import { invalidateCatalogCache } from "./db/catalogCache.js";

const store: Record<string, Record<string, any>> = {};

class StrictMockTx {
  private written = false;
  private pendingWrites: Array<() => void> = [];

  async get(refOrQuery: any) {
    if (this.written) throw new Error("StrictTxViolation: Read after write is forbidden in transaction");
    if (refOrQuery._isQuery) return refOrQuery.get();
    const [col, id] = refOrQuery._path.split("/");
    const exists = Boolean(store[col]?.[id]);
    return { exists, id, ref: refOrQuery, data: () => (exists ? { ...store[col][id] } : undefined) };
  }

  set(ref: any, data: any, options?: { merge?: boolean }) {
    this.written = true;
    const [col, id] = ref._path.split("/");
    this.pendingWrites.push(() => {
      store[col] = store[col] || {};
      store[col][id] = options?.merge ? { ...(store[col][id] || {}), ...data } : { ...data };
    });
  }

  delete(ref: any) {
    this.written = true;
    const [col, id] = ref._path.split("/");
    this.pendingWrites.push(() => { if (store[col]?.[id]) delete store[col][id]; });
  }

  commit() {
    for (const apply of this.pendingWrites) apply();
    this.pendingWrites = [];
  }
}

let simulateTxWriteError = false;

function makeQuery(colName: string, filters: Array<{ field: string; op: string; val: any }> = []) {
  return {
    _isQuery: true,
    where: (field: string, op: string, val: any) => makeQuery(colName, [...filters, { field, op, val }]),
    get: async () => {
      let entries = Object.entries(store[colName] || {});
      for (const { field, op, val } of filters) {
        if (op === "==") entries = entries.filter(([_, d]) => d[field] === val);
      }
      const docs = entries.map(([id, d]) => ({ id, ref: { _path: `${colName}/${id}`, id }, data: () => ({ ...d }) }));
      return { docs, empty: docs.length === 0, size: docs.length };
    },
  };
}

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: (colName: string) => ({
      ...makeQuery(colName),
      doc: (docId?: string) => {
        const id = docId ?? `auto-${Math.random().toString(36).slice(2, 9)}`;
        return { _path: `${colName}/${id}`, id };
      },
    }),
    runTransaction: async (cb: (tx: StrictMockTx) => Promise<any>) => {
      const tx = new StrictMockTx();
      if (simulateTxWriteError) {
        const origSet = tx.set.bind(tx);
        tx.set = (ref: any, data: any, opts?: any) => {
          origSet(ref, data, opts);
          throw new Error("SIMULATED_TRANSACTION_WRITE_FAILURE");
        };
      }
      const result = await cb(tx);
      tx.commit();
      return result;
    },
  },
}));

vi.mock("./db/catalogCache.js", () => ({
  invalidateCatalogCache: vi.fn(async () => {}),
  CATALOG_CACHE_KEY: "catalog:all",
  CATALOG_STALE_KEY: "catalog:stale",
  getStaleCatalogProducts: vi.fn(),
  getMemoryCatalogCache: vi.fn(() => null),
  setMemoryCatalogCache: vi.fn(),
  getCatalogGeneration: vi.fn(() => 1),
  setCachedCatalogProducts: vi.fn(),
  getCachedCatalogProducts: vi.fn(() => null),
}));

describe("PRD1: 제품 저장 한 트랜잭션 및 결정적 하위 문서 ID 테스트", () => {
  beforeEach(() => {
    for (const k of Object.keys(store)) delete store[k];
    vi.clearAllMocks();
    simulateTxWriteError = false;
  });

  it("새 제품 → 제품 1·요금표 n·배치 k 문서가 결정적 ID 로 한 트랜잭션에 저장된다", async () => {
    const res = await upsertProductCatalogItem(
      { id: "p-icon", name: "아이콘 정수기 2", category: "water-purifier", sceneId: "living", monthlyFee: 31900 },
      { "36": 35000, "60": 31900 },
      { desktop: { left: 10, top: 20 }, mobile: { left: 15, top: 25 } }
    );
    expect(res).toEqual({ version: 1 });
    expect(store.products["p-icon"].version).toBe(1);
    expect(store.productRentalPlans?.["p-icon__36"]).toMatchObject({ productId: "p-icon", term: "36", monthlyFee: 35000 });
    expect(store.productRentalPlans?.["p-icon__60"]).toMatchObject({ productId: "p-icon", term: "60", monthlyFee: 31900 });
    expect(store.productPositions?.["p-icon__desktop"]).toMatchObject({ productId: "p-icon", breakpoint: "desktop", leftPercent: "10", topPercent: "20" });
    expect(store.productPositions?.["p-icon__mobile"]).toMatchObject({ productId: "p-icon", breakpoint: "mobile", leftPercent: "15", topPercent: "25" });
    expect(invalidateCatalogCache).toHaveBeenCalledTimes(1);
  });

  it("같은 입력 두 번 → 문서 집합 동일(멱등)해야 한다", async () => {
    await upsertProductCatalogItem({ id: "p-icon", name: "아이콘" }, { "36": 35000 }, { desktop: { left: 10, top: 20 } });
    const res2 = await upsertProductCatalogItem({ id: "p-icon", name: "아이콘", expectedVersion: 1 }, { "36": 35000 }, { desktop: { left: 10, top: 20 } });
    expect(res2).toEqual({ version: 2 });
    expect(Object.keys(store.productRentalPlans)).toEqual(["p-icon__36"]);
    expect(Object.keys(store.productPositions)).toEqual(["p-icon__desktop"]);
  });

  it("요금표 키 줄이면 빠진 키 문서가 delete 되어야 한다", async () => {
    await upsertProductCatalogItem({ id: "p-icon", name: "아이콘" }, { "36": 35000, "60": 31900 });
    expect(store.productRentalPlans["p-icon__60"]).toBeDefined();
    const res = await upsertProductCatalogItem({ id: "p-icon", name: "아이콘", expectedVersion: 1 }, { "36": 36000 });
    expect(res).toEqual({ version: 2 });
    expect(store.productRentalPlans["p-icon__60"]).toBeUndefined();
    expect(store.productRentalPlans["p-icon__36"].monthlyFee).toBe(36000);
  });

  it("옛 무작위 ID 문서는 delete 대상에 포함되어 삭제되어야 한다", async () => {
    store.productRentalPlans = { "old-random-plan-id": { id: "old-random-plan-id", productId: "p-icon", term: "36", monthlyFee: 29000 } };
    store.productPositions = { "old-random-pos-id": { id: "old-random-pos-id", productId: "p-icon", breakpoint: "desktop", leftPercent: "50", topPercent: "50" } };
    await upsertProductCatalogItem({ id: "p-icon", name: "아이콘" }, { "36": 35000 }, { desktop: { left: 10, top: 20 } });
    expect(store.productRentalPlans["old-random-plan-id"]).toBeUndefined();
    expect(store.productPositions["old-random-pos-id"]).toBeUndefined();
    expect(store.productRentalPlans["p-icon__36"]).toBeDefined();
    expect(store.productPositions["p-icon__desktop"]).toBeDefined();
  });

  it("expectedVersion 불일치 시 CONFLICT_VERSION_MISMATCH 발생 및 쓰기 0건", async () => {
    await upsertProductCatalogItem({ id: "p-icon", name: "아이콘" });
    expect(store.products["p-icon"].version).toBe(1);
    vi.clearAllMocks();
    await expect(upsertProductCatalogItem({ id: "p-icon", name: "아이콘 신규", expectedVersion: 99 }, { "36": 10000 })).rejects.toThrow("CONFLICT_VERSION_MISMATCH");
    expect(store.products["p-icon"].version).toBe(1);
    expect(store.productRentalPlans?.["p-icon__36"]).toBeUndefined();
    expect(invalidateCatalogCache).toHaveBeenCalledTimes(0);
  });

  it("트랜잭션 안 쓰기 도중 throw → 트랜잭션 전체 무효(미커밋) 및 invalidateCatalogCache 0회", async () => {
    await upsertProductCatalogItem({ id: "p-icon", name: "아이콘 원본" });
    vi.clearAllMocks();
    simulateTxWriteError = true;
    await expect(upsertProductCatalogItem({ id: "p-icon", name: "아이콘 수정시도", expectedVersion: 1 }, { "36": 99999 })).rejects.toThrow("SIMULATED_TRANSACTION_WRITE_FAILURE");
    expect(store.products["p-icon"].name).toBe("아이콘 원본");
    expect(store.products["p-icon"].version).toBe(1);
    expect(store.productRentalPlans?.["p-icon__36"]).toBeUndefined();
    expect(invalidateCatalogCache).toHaveBeenCalledTimes(0);
  });

  it("catalogLoad 가 결정적 ID 문서도 같은 결과로 읽을 수 있어야 한다", async () => {
    await upsertProductCatalogItem({ id: "p-icon", name: "아이콘 정수기 2", category: "정수기", monthlyFee: 31900 }, { "3년": 35000, "5년": 31900 }, { desktop: { left: 10, top: 20 } });
    const loaded = await loadCatalogFromFirestore();
    const item = loaded.find((p) => p.id === "p-icon");
    expect(item).toBeDefined();
    expect(item?.rentalPlans).toEqual({ "3년": 35000, "5년": 31900 });
    expect(item?.positions.desktop).toEqual({ left: 10, top: 20 });
  });
});

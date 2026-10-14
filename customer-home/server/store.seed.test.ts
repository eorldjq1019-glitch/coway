import { describe, it, expect, beforeEach, vi } from "vitest";
import { CATEGORY_LABELS } from "../shared/categoryLabels.js";

const store: Record<string, Record<string, any>> = {};
let createCalls: Array<{ path: string; data: any }> = [];
let setCalls: Array<{ path: string; data: any }> = [];

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: (colName: string) => ({
      doc: (docId: string) => ({
        create: async (data: any) => {
          createCalls.push({ path: `${colName}/${docId}`, data });
          if (store[colName]?.[docId]) {
            const err: any = new Error("ALREADY_EXISTS");
            err.code = 6;
            throw err;
          }
          store[colName] = store[colName] || {};
          store[colName][docId] = JSON.parse(JSON.stringify(data));
        },
        set: async (data: any) => {
          setCalls.push({ path: `${colName}/${docId}`, data });
          store[colName] = store[colName] || {};
          store[colName][docId] = JSON.parse(JSON.stringify(data));
        },
        get: async () => {
          const exists = Boolean(store[colName]?.[docId]);
          return {
            exists,
            id: docId,
            data: () => (exists ? JSON.parse(JSON.stringify(store[colName][docId])) : undefined),
          };
        },
      }),
      get: async () => {
        const col = store[colName] || {};
        const docs = Object.entries(col).map(([id, d]) => ({
          id,
          data: () => JSON.parse(JSON.stringify(d)),
        }));
        return { docs, size: docs.length, empty: docs.length === 0 };
      },
    }),
  },
}));

import {
  buildSeedCategories,
  buildSeedReviews,
  applySeedDocs,
} from "./db/storeSeed.js";
import { assertSeedTarget } from "./db/catalogSeedGuard.js";

describe("storeSeed", () => {
  beforeEach(() => {
    for (const k of Object.keys(store)) delete store[k];
    createCalls = [];
    setCalls = [];
  });

  it("dry-run 시 쓰기 호출 0건", () => {
    const cats = buildSeedCategories();
    const reviews = buildSeedReviews();
    expect(cats.length).toBeGreaterThan(0);
    expect(reviews.length).toBe(20);
    expect(createCalls).toHaveLength(0);
    expect(setCalls).toHaveLength(0);
  });

  it("apply 시 create 만 호출하며 set 호출은 0건", async () => {
    const docs = [{ id: "cat-1", name: "카테고리 1" }];
    const res = await applySeedDocs("storeCategories", docs);
    expect(res.created).toBe(1);
    expect(res.skipped).toBe(0);
    expect(createCalls).toHaveLength(1);
    expect(setCalls).toHaveLength(0);
    expect(store.storeCategories["cat-1"]).toBeDefined();
  });

  it("create 가 ALREADY_EXISTS 면 건너뛰고 기존 문서 그대로 보존 (경합 상황)", async () => {
    store.storeCategories = {
      purifier: { id: "purifier", name: "기존 유지된 정수기", customField: 123 },
    };

    const docs = [
      { id: "purifier", name: "새로 덮어쓰려는 정수기" },
      { id: "softener", name: "신규 연수기" },
    ];

    const res = await applySeedDocs("storeCategories", docs);
    expect(res.created).toBe(1);
    expect(res.skipped).toBe(1);

    expect(store.storeCategories.purifier.name).toBe("기존 유지된 정수기");
    expect(store.storeCategories.purifier.customField).toBe(123);
    expect(store.storeCategories.softener.name).toBe("신규 연수기");
  });

  it("에뮬레이터나 --allow-prod 없으면 거부", () => {
    expect(() => assertSeedTarget({})).toThrow("catalog seed: refusing");
    expect(() => assertSeedTarget({ emulatorHost: "remote.host:8080" })).toThrow("catalog seed: refusing");
    expect(() => assertSeedTarget({ emulatorHost: "127.0.0.1:8080" })).not.toThrow();
    expect(() => assertSeedTarget({ emulatorHost: "localhost:8080" })).not.toThrow();
    expect(() => assertSeedTarget({ allowProd: true })).not.toThrow();
  });

  it("소분류 15개가 CATEGORY_LABELS 15개 값을 빠짐없이 덮고 대분류·소분류 slug 중복 0", () => {
    const cats = buildSeedCategories();
    const rootCats = cats.filter((c) => c.parentId === null);
    const subCats = cats.filter((c) => c.parentId !== null);

    expect(rootCats).toHaveLength(5);
    expect(subCats).toHaveLength(15);

    const expectedLabels = Object.values(CATEGORY_LABELS);
    const subLabels = subCats.map((c) => c.name);
    for (const label of expectedLabels) {
      expect(subLabels).toContain(label);
    }

    const expectedSlugs = Object.keys(CATEGORY_LABELS);
    const subSlugs = subCats.map((c) => c.slug);
    expect(new Set(subSlugs).size).toBe(15);
    for (const slug of expectedSlugs) {
      expect(subSlugs).toContain(slug);
    }

    const rootSlugs = new Set(rootCats.map((c) => c.slug));
    expect(rootSlugs.size).toBe(5);
    for (const s of subSlugs) {
      expect(rootSlugs.has(s)).toBe(false);
    }
  });
});

import { describe, it, expect, beforeEach, vi } from "vitest";
import { TRPCError } from "@trpc/server";

const store: Record<string, Record<string, any>> = {};
const mockAuditCalls: any[] = [];

vi.mock("./db.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./db.js")>();
  return {
    ...actual,
    createAuditLog: vi.fn(async (params: any) => {
      mockAuditCalls.push(params);
    }),
  };
});

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: (colName: string) => {
      const queryObj = (filters: Array<{ field: string; op: string; val: any }> = [], limitVal = 200) => ({
        _isQuery: true,
        where: (f: string, op: string, v: any) => queryObj([...filters, { field: f, op, val: v }], limitVal),
        limit: (n: number) => queryObj(filters, n),
        get: async () => {
          const col = store[colName] || {};
          let entries = Object.entries(col);
          for (const { field, val } of filters) {
            entries = entries.filter(([_, d]) => (d[field] ?? null) === (val ?? null));
          }
          const docs = entries.slice(0, limitVal).map(([id, d]) => ({
            id,
            ref: { _path: `${colName}/${id}` },
            data: () => JSON.parse(JSON.stringify(d)),
          }));
          return { docs, empty: docs.length === 0, size: docs.length };
        },
      });

      return {
        ...queryObj(),
        doc: (docId: string) => ({
          _path: `${colName}/${docId}`,
          id: docId,
          get: async () => {
            const exists = Boolean(store[colName]?.[docId]);
            return {
              exists,
              id: docId,
              data: () => (exists ? JSON.parse(JSON.stringify(store[colName][docId])) : undefined),
            };
          },
          create: async (data: any) => {
            store[colName] = store[colName] || {};
            store[colName][docId] = JSON.parse(JSON.stringify(data));
          },
          set: async (data: any, opts?: any) => {
            store[colName] = store[colName] || {};
            const existing = opts?.merge ? store[colName][docId] || {} : {};
            store[colName][docId] = { ...existing, ...JSON.parse(JSON.stringify(data)) };
          },
          delete: async () => {
            if (store[colName]) delete store[colName][docId];
          },
        }),
      };
    },
    runTransaction: async (cb: any) => {
      const tx = {
        get: async (refOrQuery: any) => {
          if (refOrQuery._isQuery) return refOrQuery.get();
          const [col, id] = refOrQuery._path.split("/");
          const exists = Boolean(store[col]?.[id]);
          return {
            exists,
            id,
            ref: refOrQuery,
            data: () => (exists ? JSON.parse(JSON.stringify(store[col][id])) : undefined),
          };
        },
        set: (ref: any, data: any, opts?: any) => {
          const [col, id] = ref._path.split("/");
          store[col] = store[col] || {};
          const existing = opts?.merge ? store[col][id] || {} : {};
          store[col][id] = { ...existing, ...JSON.parse(JSON.stringify(data)) };
        },
        update: (ref: any, data: any) => {
          const [col, id] = ref._path.split("/");
          store[col] = store[col] || {};
          const existing = store[col][id] || {};
          store[col][id] = { ...existing, ...JSON.parse(JSON.stringify(data)) };
        },
      };
      return cb(tx);
    },
  },
}));

import { storeRouter } from "./routers/storeRouter.js";
import { storeAdminRouter } from "./routers/storeAdminRouter.js";

describe("store.router", () => {
  const agentCtx: any = {
    user: { id: "agent-1", openId: "agent-1", role: "agent" },
  };

  const managerCtx: any = {
    user: { id: "mgr-1", openId: "mgr-1", role: "manager", email: "mgr@coway.test" },
  };

  beforeEach(() => {
    for (const k of Object.keys(store)) delete store[k];
    mockAuditCalls.length = 0;
  });

  it("storeAdmin을 agent 권한으로 호출하면 FORBIDDEN 에러를 던진다", async () => {
    const caller = storeAdminRouter.createCaller(agentCtx);
    await expect(caller.categoryList()).rejects.toThrowError(TRPCError);
    await expect(
      caller.categoryUpsert({ slug: "purifier", name: "정수기" })
    ).rejects.toThrowError(TRPCError);
  });

  it("store.reviews 응답에 isSample 문서는 0건이어야 한다", async () => {
    store.storeReviews = {
      s1: { id: "s1", isSample: true, visible: true, productCategory: "정수기", createdAt: "2026-10-10T00:00:00Z" },
      s2: { id: "s2", isSample: true, visible: true, productCategory: "정수기", createdAt: "2026-10-11T00:00:00Z" },
      r1: { id: "r1", isSample: false, visible: true, productCategory: "정수기", createdAt: "2026-10-12T00:00:00Z" },
    };

    const caller = storeRouter.createCaller({} as any);
    const res = await caller.reviews();
    expect(res.items).toHaveLength(1);
    expect(res.items[0].id).toBe("r1");
    expect(res.items.some((r) => r.isSample)).toBe(false);
  });

  it("관리자 쓰기 성공 시 감사로그가 정확한 액션 리터럴로 1회 기록된다", async () => {
    const caller = storeAdminRouter.createCaller(managerCtx);
    await caller.categoryUpsert({
      slug: "purifier",
      name: "정수기",
    });

    expect(mockAuditCalls).toHaveLength(1);
    expect(mockAuditCalls[0].action).toBe("store.category_upsert");
    expect(mockAuditCalls[0].actorId).toBe("mgr-1");
  });
});

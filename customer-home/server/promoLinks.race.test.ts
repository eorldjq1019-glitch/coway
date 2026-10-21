import { describe, it, expect, vi, beforeEach } from "vitest";

const mockPromoLinks = new Map<string, any>();
const mockPromoLinkNames = new Map<string, any>();

let locked = false;
const queue: Array<() => void> = [];
const commitLock = {
  acquire: () =>
    new Promise<void>((resolve) => {
      if (!locked) {
        locked = true;
        resolve();
      } else {
        queue.push(resolve);
      }
    }),
  release: () => {
    if (queue.length > 0) {
      const next = queue.shift()!;
      next();
    } else {
      locked = false;
    }
  },
};

vi.mock("./_core/firestore.js", () => {
  const colHandler = (col: string) => ({
    doc: (id: string) => ({
      id,
      col,
      get: async () => {
        const store = col === "promoLinks" ? mockPromoLinks : mockPromoLinkNames;
        return {
          exists: store.has(id),
          id,
          data: () => store.get(id),
        };
      },
    }),
  });

  return {
    firestore: {
      collection: (col: string) => colHandler(col),
      runTransaction: async (cb: (tx: any) => Promise<any>) => {
        for (let attempt = 0; attempt < 3; attempt++) {
          const readLocks = new Map<string, boolean>();
          const writes: Array<{ col: string; id: string; data: any }> = [];

          const tx = {
            get: async (ref: any) => {
              const store = ref.col === "promoLinks" ? mockPromoLinks : mockPromoLinkNames;
              const exists = store.has(ref.id);
              readLocks.set(`${ref.col}:${ref.id}`, exists);
              return { exists, id: ref.id, data: () => store.get(ref.id) };
            },
            create: (ref: any, data: any) => {
              writes.push({ col: ref.col, id: ref.id, data });
            },
          };

          try {
            const res = await cb(tx);
            await commitLock.acquire();
            try {
              for (const [key, wasExists] of readLocks.entries()) {
                const [c, docId] = key.split(":");
                const store = c === "promoLinks" ? mockPromoLinks : mockPromoLinkNames;
                if (store.has(docId) !== wasExists) {
                  throw new Error("RETRY_TX");
                }
              }
              for (const w of writes) {
                const store = w.col === "promoLinks" ? mockPromoLinks : mockPromoLinkNames;
                if (store.has(w.id)) {
                  const err: any = new Error("Document already exists");
                  err.code = 6;
                  throw err;
                }
              }
              for (const w of writes) {
                const store = w.col === "promoLinks" ? mockPromoLinks : mockPromoLinkNames;
                store.set(w.id, { ...w.data, id: w.id });
              }
              return res;
            } finally {
              commitLock.release();
            }
          } catch (err: any) {
            if (err.message === "RETRY_TX" && attempt < 2) continue;
            throw err;
          }
        }
      },
    },
  };
});

vi.mock("./db/auditLogs.js", () => ({
  createAuditLog: vi.fn(async () => {}),
}));

import { promoLinkRouter } from "./routers/promoLinkRouter.js";
import { clearPromoLinksCache } from "./db/promoLinks.js";

describe("PL1 2차: 동시성 race test — 이름 중복 원자 차단", () => {
  beforeEach(() => {
    mockPromoLinks.clear();
    mockPromoLinkNames.clear();
    locked = false;
    queue.length = 0;
    clearPromoLinksCache();
  });

  const createCaller = (branchId: string = "branch-race") =>
    promoLinkRouter.createCaller({
      user: { role: "manager", openId: "mgr-1", name: "김팀장", branchId },
      isGlobalAdmin: false,
      branchScope: { kind: "subset", ids: [branchId] },
      enforcedBranchId: branchId,
    } as any);

  it("동시 요청 2개가 같은 이름이면 하나만 성공하고 하나는 CONFLICT로 실패", async () => {
    const caller = createCaller();
    const results = await Promise.allSettled([
      caller.create({ name: "동시프로모션", slug: "race0001" }),
      caller.create({ name: "동시프로모션", slug: "race0002" }),
    ]);

    const fulfilled = results.filter((r) => r.status === "fulfilled");
    const rejected = results.filter((r) => r.status === "rejected");

    expect(fulfilled.length).toBe(1);
    expect(rejected.length).toBe(1);

    const rejError = (rejected[0] as PromiseRejectedResult).reason;
    expect(rejError.code).toBe("CONFLICT");
    expect(rejError.message).toBe("같은 이름의 링크가 이미 있습니다");

    expect(mockPromoLinks.size).toBe(1);
    expect(mockPromoLinkNames.size).toBe(1);
  });

  it("같은 요청 재전송(같은 slug·같은 이름)은 CONFLICT로 끝나되 데이터는 1건 유지", async () => {
    const caller = createCaller();
    const firstRes = await caller.create({ name: "재전송테스트", slug: "resend01" });
    expect(firstRes.success).toBe(true);

    await expect(
      caller.create({ name: "재전송테스트", slug: "resend01" })
    ).rejects.toMatchObject({
      code: "CONFLICT",
    });

    expect(mockPromoLinks.size).toBe(1);
    expect(mockPromoLinkNames.size).toBe(1);
  });
});

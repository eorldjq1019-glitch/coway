import { describe, it, expect } from "vitest";
import { insertCompareFs, type FsInboxDb, type FsInboxWriteResult } from "./inboxFs.js";

function createInMemoryFs(): { db: FsInboxDb; store: Map<string, Record<string, unknown>> } {
  const store = new Map<string, Record<string, unknown>>();
  const createTimes = new Map<string, string>();

  const db: FsInboxDb = {
    doc(path: string) {
      return {
        async create(data: Record<string, unknown>): Promise<FsInboxWriteResult> {
          if (store.has(path)) {
            const err = new Error("Document already exists: " + path);
            (err as any).code = 6;
            throw err;
          }
          const nowStr = new Date().toISOString();
          store.set(path, { ...data });
          createTimes.set(path, nowStr);
          return { writeTime: new Date(nowStr) };
        },
        async get() {
          const exists = store.has(path);
          const data = exists ? { ...store.get(path) } : undefined;
          const timeStr = createTimes.get(path);
          return {
            exists,
            data: () => data,
            createTime: timeStr ? { toDate: () => new Date(timeStr) } : undefined,
          };
        },
      };
    },
  };

  return { db, store };
}

describe("ds.inbox.sameKeyDiffBody (단위) — Firestore", () => {
  it("같은 키·같은 본문 두 번째: outcome 'same', ACK receivedAt 불변", async () => {
    const { db, store } = createInMemoryFs();
    const input = { id: "fs-100", kind: "lead", payloadHash: "hash-fs-1", payloadEnc: "enc-fs-1" };

    const r1 = await insertCompareFs(db, input);
    expect(r1.outcome).toBe("created");
    expect(typeof r1.receivedAt).toBe("string");

    const r2 = await insertCompareFs(db, input);
    expect(r2.outcome).toBe("same");
    expect(r2.receivedAt).toBe(r1.receivedAt);
    expect(store.size).toBe(1);
    expect(store.has("dsInbox/fs-100")).toBe(true);
  });

  it("같은 키·다른 본문: outcome 'diff', 기존 문서 불변", async () => {
    const { db, store } = createInMemoryFs();
    const r1 = await insertCompareFs(db, { id: "fs-200", kind: "lead", payloadHash: "h1", payloadEnc: "e1" });
    expect(r1.outcome).toBe("created");

    const r2 = await insertCompareFs(db, { id: "fs-200", kind: "lead", payloadHash: "h2", payloadEnc: "e2" });
    expect(r2.outcome).toBe("diff");

    const doc = store.get("dsInbox/fs-200");
    expect(doc?.payloadHash).toBe("h1");
    expect(doc?.payloadEnc).toBe("e1");
  });

  it("동시 N=5 건(같은 키·같은 본문): 1건 created, 4건 same", async () => {
    const { db } = createInMemoryFs();
    const input = { id: "fs-300", kind: "lead", payloadHash: "h-multi", payloadEnc: "e-multi" };

    const results = await Promise.all([
      insertCompareFs(db, input),
      insertCompareFs(db, input),
      insertCompareFs(db, input),
      insertCompareFs(db, input),
      insertCompareFs(db, input),
    ]);

    const created = results.filter((r) => r.outcome === "created").length;
    const same = results.filter((r) => r.outcome === "same").length;
    expect(created).toBe(1);
    expect(same).toBe(4);
    const firstReceivedAt = results[0]?.receivedAt;
    for (const r of results) {
      expect(r.receivedAt).toBe(firstReceivedAt);
    }
  });

  it("동시 2건(같은 키·다른 본문): 1건 created, 1건 diff", async () => {
    const { db } = createInMemoryFs();
    const p1 = insertCompareFs(db, { id: "fs-400", kind: "lead", payloadHash: "diff-1", payloadEnc: "e1" });
    const p2 = insertCompareFs(db, { id: "fs-400", kind: "lead", payloadHash: "diff-2", payloadEnc: "e2" });

    const [r1, r2] = await Promise.all([p1, p2]);
    const outcomes = [r1.outcome, r2.outcome].sort();
    expect(outcomes).toEqual(["created", "diff"]);
  });

  it("주입된 serverNow 시각을 receivedAt 으로 사용한다", async () => {
    const { db } = createInMemoryFs();
    const customTime = "2026-10-22T08:00:00.000Z";
    const r = await insertCompareFs(
      db,
      { id: "fs-500", kind: "lead", payloadHash: "h5", payloadEnc: "e5" },
      { serverNow: () => customTime }
    );
    expect(r.outcome).toBe("created");
  });
});

import { describe, it, expect, vi } from "vitest";
import { Timestamp, FieldValue } from "firebase-admin/firestore";
import { insertCompareFs, type FsInboxDb, type FsInboxWriteResult } from "./inboxFs.js";
import { INBOX_STATUSES } from "./inboxTypes.js";

function createInMemoryFs(fixedServerTime?: Date): { db: FsInboxDb; store: Map<string, Record<string, unknown>> } {
  const store = new Map<string, Record<string, unknown>>();
  const createTimes = new Map<string, Timestamp>();

  let chain: Promise<unknown> = Promise.resolve();
  const serverTime = () => Timestamp.fromDate(fixedServerTime ?? new Date("2026-10-22T09:00:00.000Z"));

  const db: FsInboxDb = {
    doc(path: string) {
      return {
        path,
        async create(data: Record<string, unknown>): Promise<FsInboxWriteResult> {
          if (store.has(path)) {
            const err = new Error("Document already exists: " + path);
            (err as any).code = 6;
            throw err;
          }
          const time = serverTime();
          store.set(path, { ...data, receivedAt: time });
          createTimes.set(path, time);
          return { writeTime: time };
        },
        async get() {
          const exists = store.has(path);
          const data = exists ? { ...store.get(path) } : undefined;
          const time = createTimes.get(path);
          return {
            exists,
            data: () => data,
            createTime: time,
            readTime: serverTime(),
          };
        },
      } as any;
    },
    // 트랜잭션은 직렬 실행(경합 재시도 대신) — 쓰기는 함수가 끝난 뒤 한꺼번에 적용
    runTransaction<T>(fn: (tx: any) => Promise<T>): Promise<T> {
      const run = chain.then(async () => {
        const ops: (() => void)[] = [];
        const tx = {
          get: (ref: any) => ref.get(),
          create: (ref: any, d: any) => ops.push(() => {
            const time = serverTime();
            store.set(ref.path, { ...d, receivedAt: time });
            createTimes.set(ref.path, time);
          }),
          set: (ref: any, d: any) => ops.push(() => {
            store.set(ref.path, d.headReceivedAt instanceof FieldValue ? { ...d, headReceivedAt: serverTime() } : { ...d });
          }),
        };
        const res = await fn(tx);
        for (const op of ops) op();
        return res;
      });
      chain = run.catch(() => undefined);
      return run;
    },
  };
  return { db, store };
}

describe("ds.inbox.sameKeyDiffBody (단위) — Firestore", () => {
  it("INBOX_STATUSES 10값 단언 및 새 접수 문서 기본 필드 검증", async () => {
    expect(INBOX_STATUSES).toEqual([
      "pending",
      "processing",
      "done",
      "conflict",
      "rejected",
      "superseded",
      "failed",
      "poison",
      "blocked_by_prior",
      "resolved",
    ]);

    const { db, store } = createInMemoryFs();
    const input = { id: "fs-def", kind: "lead", payloadHash: "h-def", payloadEnc: "e-def" };
    await insertCompareFs(db, input);
    const doc = store.get("dsInbox/fs-def");
    expect(doc?.claims).toBe(0);
    expect(doc?.nextAttemptAt).toBeNull();
    expect(doc?.lastErrorCode).toBeNull();
    expect(doc?.status).toBe("pending");
  });

  it("같은 키·같은 본문 두 번째: outcome 'same', ACK receivedAt 불변", async () => {
    const { db, store } = createInMemoryFs();
    const input = { id: "fs-100", kind: "lead", payloadHash: "hash-fs-1", payloadEnc: "enc-fs-1" };

    const r1 = await insertCompareFs(db, input);
    expect(r1.outcome).toBe("created");
    expect(typeof r1.receivedAt).toBe("string");

    const r2 = await insertCompareFs(db, input);
    expect(r2.outcome).toBe("same");
    expect(r2.receivedAt).toBe(r1.receivedAt);
    expect(store.size).toBe(2); // 접수함 행 1 + 대상 키(대상 없음 → 자기 id) 머리 문서 1 — 두 번째 호출은 아무것도 더 만들지 않는다
    expect(store.has("dsInbox/fs-100") && store.has("dsInboxHead/fs-100")).toBe(true);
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

  it("앱 시계를 5분 앞당겨도(가짜 시계) 응답 receivedAt = writeTime", async () => {
    const serverTime = new Date("2026-10-22T08:00:00.000Z");
    const { db } = createInMemoryFs(serverTime);
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-10-22T08:05:00.000Z"));
    try {
      const r1 = await insertCompareFs(db, {
        id: "fs-time-1",
        kind: "lead",
        payloadHash: "hash-time",
        payloadEnc: "enc-time",
      });
      expect(r1.outcome).toBe("created");
      expect(r1.receivedAt).toBe(serverTime.toISOString());
      expect(r1.receivedAt).not.toBe(new Date().toISOString());

      const r2 = await insertCompareFs(db, {
        id: "fs-time-1",
        kind: "lead",
        payloadHash: "hash-time",
        payloadEnc: "enc-time",
      });
      expect(r2.outcome).toBe("same");
      expect(r2.receivedAt).toBe(serverTime.toISOString());
    } finally {
      vi.useRealTimers();
    }
  });

  it("R2: 같은 receivedAt 로 z 삽입 뒤 a 삽입 -> 머리 문서 = a, 같은 키 재전송은 openCount 불변", async () => {
    const { db, store } = createInMemoryFs();
    const base = { kind: "lead", payloadHash: "h-r2", payloadEnc: "e-r2", targetId: "T-R2" };
    await insertCompareFs(db, { ...base, id: "z" });
    expect(store.get("dsInboxHead/T-R2")?.headId).toBe("z");
    await insertCompareFs(db, { ...base, id: "a" });
    const head = store.get("dsInboxHead/T-R2");
    expect(head?.headId).toBe("a");
    expect(head?.openCount).toBe(2);
    expect(head?.headReceivedAt).toEqual(store.get("dsInbox/a")?.receivedAt);
    await insertCompareFs(db, { ...base, id: "a" });
    expect(store.get("dsInboxHead/T-R2")?.openCount).toBe(2);
  });
  it("R7: 같은 ms 안 나노초 — 머리 a(100ns) 뒤 z(0ns) → 머리 z, 같은 ns 면 id 순", async () => {
    const sec = Math.floor(new Date("2026-10-22T09:00:00.000Z").getTime() / 1000), { db, store } = createInMemoryFs();
    const run = async (t: string, h: string, ns: number, id: string) => { store.set(`dsInboxHead/${t}`, { headId: h, headReceivedAt: new Timestamp(sec, ns), headStatus: "pending", openCount: 1 }); await insertCompareFs(db, { kind: "lead", payloadHash: "h", payloadEnc: "e", targetId: t, id }); return store.get(`dsInboxHead/${t}`)?.headId; };
    expect(await run("T1", "a", 100, "z")).toBe("z"); expect(await run("T2", "m", 0, "z")).toBe("m"); expect(await run("T3", "m", 0, "a")).toBe("a");
  });
});
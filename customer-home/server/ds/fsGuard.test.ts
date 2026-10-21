import { describe, it, expect, vi } from "vitest";
import { fsGuardedTx, fsGuardedBatch, DsBatchTooLargeError, type FsBatchOp } from "./fsGuard.js";
import { DsFenceError } from "./control.js";
import { DS_CONTROL_PATH } from "./protocol.js";

function createMockDb(initialDocs: Record<string, unknown> = {}) {
  const store = new Map<string, unknown>(Object.entries(initialDocs));
  const log: string[] = [];

  const db = {
    store,
    log,
    doc(path: string) {
      return { path, id: path.split("/").pop() };
    },
    async runTransaction<T>(updateFunction: (tx: any) => Promise<T>): Promise<T> {
      const writes: Array<() => void> = [];
      const tx = {
        async get(ref: { path: string }) {
          log.push(`get:${ref.path}`);
          const exists = store.has(ref.path);
          const data = exists ? store.get(ref.path) : undefined;
          return {
            exists,
            data: () => (data ? JSON.parse(JSON.stringify(data)) : undefined),
            readTime: { seconds: 1700000000, nanoseconds: 0 },
          };
        },
        set(ref: { path: string }, data: unknown) {
          log.push(`set:${ref.path}`);
          writes.push(() => store.set(ref.path, JSON.parse(JSON.stringify(data))));
          return tx;
        },
        update(ref: { path: string }, data: unknown) {
          log.push(`update:${ref.path}`);
          writes.push(() => store.set(ref.path, { ...(store.get(ref.path) as any), ...(data as any) }));
          return tx;
        },
        delete(ref: { path: string }) {
          log.push(`delete:${ref.path}`);
          writes.push(() => store.delete(ref.path));
          return tx;
        },
        create(ref: { path: string }, data: unknown) {
          log.push(`create:${ref.path}`);
          if (store.has(ref.path)) {
            throw new Error("ALREADY_EXISTS");
          }
          writes.push(() => store.set(ref.path, JSON.parse(JSON.stringify(data))));
          return tx;
        },
      };
      const result = await updateFunction(tx);
      for (const w of writes) w();
      return result;
    },
  };
  return db;
}

const DEFAULT_CONTROL = {
  n: 1,
  primary: "firestore",
  open: true,
  frozenAtUs: null,
  protocol: 1,
  rehearsal: null,
  switching: false,
};

describe("ds.fence.barrierFs (단위)", () => {
  it("allows write and commits when control is valid and open", async () => {
    const db = createMockDb({ [DS_CONTROL_PATH]: DEFAULT_CONTROL });
    const fn = vi.fn(async (tx) => {
      await tx.get({ path: "leads/lead1" });
      tx.set({ path: "leads/lead1" }, { name: "test" });
      return "done";
    });

    const res = await fsGuardedTx(db as any, fn);
    expect(res).toBe("done");
    expect(fn).toHaveBeenCalledTimes(1);
    expect(db.store.get("leads/lead1")).toEqual({ name: "test" });
    // First read MUST be _ds/control
    expect(db.log[0]).toBe(`get:${DS_CONTROL_PATH}`);
    expect(db.log[1]).toBe("get:leads/lead1");
  });

  it("rejects write when control document is closed (open=false)", async () => {
    const db = createMockDb({ [DS_CONTROL_PATH]: { ...DEFAULT_CONTROL, open: false } });
    const fn = vi.fn(async (tx) => tx.set({ path: "leads/l1" }, { x: 1 }));

    await expect(fsGuardedTx(db as any, fn)).rejects.toThrow(DsFenceError);
    expect(fn).toHaveBeenCalledTimes(0);
    expect(db.store.has("leads/l1")).toBe(false);
  });

  it("rejects write when control doc is missing", async () => {
    const db = createMockDb({});
    const fn = vi.fn(async (tx) => tx.set({ path: "leads/l1" }, { x: 1 }));
    await expect(fsGuardedTx(db as any, fn)).rejects.toThrow(DsFenceError);
    expect(fn).toHaveBeenCalledTimes(0);
  });

  it("rejects corrupted rehearsal control record without write", async () => {
    const badControl = {
      ...DEFAULT_CONTROL,
      rehearsal: { token: "bad", roundTripId: "", startedAtUs: 100, deadlineUs: 100, phase: "bad" },
    };
    const db = createMockDb({ [DS_CONTROL_PATH]: badControl });
    const fn = vi.fn(async (tx) => tx.set({ path: "leads/l1" }, { x: 1 }));
    await expect(fsGuardedTx(db as any, fn)).rejects.toThrow(DsFenceError);
    expect(fn).toHaveBeenCalledTimes(0);
    expect(db.store.has("leads/l1")).toBe(false);
  });

  it("propagates fn errors with 0 writes", async () => {
    const db = createMockDb({ [DS_CONTROL_PATH]: DEFAULT_CONTROL });
    const fn = vi.fn(async (tx) => {
      tx.set({ path: "leads/fail" }, { ok: 1 });
      throw new Error("USER_ABORT");
    });
    await expect(fsGuardedTx(db as any, fn)).rejects.toThrow("USER_ABORT");
    expect(db.store.has("leads/fail")).toBe(false);
  });

  it("handles fsGuardedBatch limits (500 OK, 501 DsBatchTooLargeError)", async () => {
    const db = createMockDb({ [DS_CONTROL_PATH]: DEFAULT_CONTROL });
    const ops500: FsBatchOp[] = Array.from({ length: 500 }, (_, i) => ({
      type: "set",
      ref: { path: `items/${i}` },
      data: { i },
    }));

    await fsGuardedBatch(db as any, ops500);
    expect(db.store.size).toBe(501); // 500 items + 1 control

    const ops501: FsBatchOp[] = Array.from({ length: 501 }, (_, i) => ({
      type: "set",
      ref: { path: `too_many/${i}` },
      data: { i },
    }));
    await expect(fsGuardedBatch(db as any, ops501)).rejects.toThrow(DsBatchTooLargeError);
    expect(db.store.has("too_many/0")).toBe(false);
  });

  it("supports fsGuardedBatch with 0 ops and mixed operation types", async () => {
    const db = createMockDb({
      [DS_CONTROL_PATH]: DEFAULT_CONTROL,
      "items/old": { v: 1 },
    });
    // 0 ops
    await fsGuardedBatch(db as any, []);

    // Mixed ops
    const mixedOps: FsBatchOp[] = [
      { type: "set", ref: { path: "items/new1" }, data: { v: 2 } },
      { type: "update", ref: { path: "items/old" }, data: { v: 3 } },
      { type: "create", ref: { path: "items/created" }, data: { v: 4 } },
      { type: "delete", ref: { path: "items/old" } },
    ];
    await fsGuardedBatch(db as any, mixedOps);
    expect(db.store.get("items/new1")).toEqual({ v: 2 });
    expect(db.store.get("items/created")).toEqual({ v: 4 });
    expect(db.store.has("items/old")).toBe(false);
  });

  it("rejects fsGuardedBatch create op when doc already exists with 0 writes", async () => {
    const db = createMockDb({ [DS_CONTROL_PATH]: DEFAULT_CONTROL, "items/exist": { v: 1 } });
    const ops: FsBatchOp[] = [
      { type: "set", ref: { path: "items/new" }, data: { v: 9 } },
      { type: "create", ref: { path: "items/exist" }, data: { v: 2 } },
    ];
    await expect(fsGuardedBatch(db as any, ops)).rejects.toThrow("ALREADY_EXISTS");
    expect(db.store.get("items/exist")).toEqual({ v: 1 });
    expect(db.store.has("items/new")).toBe(false);
  });
});

describe("ds.fence.deploySkew (단위)", () => {
  it("rejects write when control doc has future protocol and allows when protocol matches", async () => {
    const db = createMockDb({ [DS_CONTROL_PATH]: { ...DEFAULT_CONTROL, protocol: 2 } });
    const fn = vi.fn(async (tx) => tx.set({ path: "leads/l1" }, { ok: 1 }));

    await expect(fsGuardedTx(db as any, fn, { protocol: 1 })).rejects.toThrow(DsFenceError);
    expect(fn).toHaveBeenCalledTimes(0);

    // After protocol matches, write is allowed
    db.store.set(DS_CONTROL_PATH, { ...DEFAULT_CONTROL, protocol: 1 });
    await fsGuardedTx(db as any, fn, { protocol: 1 });
    expect(fn).toHaveBeenCalledTimes(1);
    expect(db.store.has("leads/l1")).toBe(true);
  });
});

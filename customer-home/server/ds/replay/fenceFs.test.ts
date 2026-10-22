import { describe, it, expect, vi } from "vitest";
import { createFencedRunnerFs } from "./fenceFs.js";
import { ReplayAbortedError, ReplayMarkerMismatchError, ReplayFencedError } from "./types.js";
import { DsFenceError } from "../control.js";

import { DS_CONTROL_PATH } from "../protocol.js";

const VALID_HASH = "a".repeat(64);
const DIFF_HASH = "b".repeat(64);

function createMockDb(initialControlOpen = true) {
  const store = new Map<string, any>();
  const callLog: string[] = [];

  store.set(DS_CONTROL_PATH, {
    n: 1,
    primary: "firestore",
    open: initialControlOpen,
    frozenAtUs: null,
    protocol: 1,
    rehearsal: null,
    switching: false,
  });

  const db: any = {
    doc(path: string) {
      return {
        path,
        id: path.split("/").pop(),
      };
    },
    runTransaction: async (fn: any) => {
      const tx = {
        async get(ref: any) {
          callLog.push(`get:${ref.path}`);
          const exists = store.has(ref.path);
          const data = exists ? store.get(ref.path) : undefined;
          return {
            exists,
            data: () => data,
            readTime: { seconds: 1700000000, nanoseconds: 0 },
          };
        },
        create(ref: any, data: any) {
          callLog.push(`create:${ref.path}`);
          if (store.has(ref.path)) throw new Error(`Already exists: ${ref.path}`);
          store.set(ref.path, data);
        },
        set(ref: any, data: any) {
          callLog.push(`set:${ref.path}`);
          store.set(ref.path, data);
        },
        update(ref: any, data: any) {
          callLog.push(`update:${ref.path}`);
          store.set(ref.path, { ...(store.get(ref.path) ?? {}), ...data });
        },
      };
      return fn(tx);
    },
  };

  return { db, store, callLog };
}

describe("ds.replay.fenceFs (단위)", () => {
  it("호출 순서 단언: 제어 문서 -> 펜스 -> 마커 -> fn읽기 -> fn쓰기 -> 마커create -> 펜스set", async () => {
    const { db, store, callLog } = createMockDb(true);
    const runner = createFencedRunnerFs(db);

    const fn = vi.fn(async (tx: any) => {
      await tx.get(db.doc("leads/target-1"));
      tx.set(db.doc("leads/target-1"), { name: "test" });
      return "done-value";
    });

    const res = await runner.run({ id: "id-1", gen: 1, hash: VALID_HASH }, fn);
    expect(res).toEqual({ applied: true, value: "done-value" });
    expect(fn).toHaveBeenCalledTimes(1);

    expect(callLog).toEqual([
      `get:${DS_CONTROL_PATH}`,
      "get:_dsFence/id-1",
      "get:_dsApplied/id-1",
      "get:leads/target-1",
      "set:leads/target-1",
      "create:_dsApplied/id-1",
      "set:_dsFence/id-1",
    ]);

    expect(store.has("_dsApplied/id-1")).toBe(true);
    expect(store.get("_dsFence/id-1")?.gen).toBe(1);
  });

  it("제어 문서 닫힘 시: DsFenceError 예외 및 fn·쓰기 0건", async () => {
    const { db, callLog } = createMockDb(false); // open = false
    const runner = createFencedRunnerFs(db);
    const fn = vi.fn();

    await expect(runner.run({ id: "id-closed", gen: 1, hash: VALID_HASH }, fn)).rejects.toThrow(DsFenceError);
    expect(fn).not.toHaveBeenCalled();
    expect(callLog).toEqual([`get:${DS_CONTROL_PATH}`]);
  });

  it("펜스 stale gen: ReplayFencedError 예외 및 fn·쓰기 0건", async () => {
    const { db, store, fn, runner } = setupWithStored(true, {
      "_dsFence/id-stale": { key: "id-stale", gen: 5 },
    });

    await expect(runner.run({ id: "id-stale", gen: 3, hash: VALID_HASH }, fn)).rejects.toThrow(ReplayFencedError);
    expect(fn).not.toHaveBeenCalled();
  });

  it("마커 이미 존재 + 동일 hash: already_applied 반환 및 fn·쓰기 0건", async () => {
    const { runner, fn } = setupWithStored(true, {
      "_dsFence/id-app": { key: "id-app", gen: 1 },
      "_dsApplied/id-app": { inboxId: "id-app", payloadHash: VALID_HASH, gen: 1 },
    });

    const res = await runner.run({ id: "id-app", gen: 2, hash: VALID_HASH }, fn);
    expect(res).toEqual({ applied: false, reason: "already_applied" });
    expect(fn).not.toHaveBeenCalled();
  });

  it("마커 이미 존재 + 다른 hash: ReplayMarkerMismatchError 예외", async () => {
    const { runner, fn } = setupWithStored(true, {
      "_dsFence/id-diff": { key: "id-diff", gen: 1 },
      "_dsApplied/id-diff": { inboxId: "id-diff", payloadHash: DIFF_HASH, gen: 1 },
    });

    await expect(runner.run({ id: "id-diff", gen: 2, hash: VALID_HASH }, fn)).rejects.toThrow(ReplayMarkerMismatchError);
    expect(fn).not.toHaveBeenCalled();
  });

  it("AbortSignal 처리: 사전 abort 및 실행 도중 abort 시 ReplayAbortedError", async () => {
    const { db } = createMockDb(true);
    const runner = createFencedRunnerFs(db);
    const fn = vi.fn();

    // 사전 abort
    const preAborted = AbortSignal.abort();
    await expect(runner.run({ id: "id-ab1", gen: 1, hash: VALID_HASH, signal: preAborted }, fn)).rejects.toThrow(ReplayAbortedError);
    expect(fn).not.toHaveBeenCalled();

    // fn 실행 중 abort
    const ctrl = new AbortController();
    const abortingFn = vi.fn(async () => {
      ctrl.abort();
    });
    await expect(runner.run({ id: "id-ab2", gen: 1, hash: VALID_HASH, signal: ctrl.signal }, abortingFn)).rejects.toThrow(ReplayAbortedError);
  });
});

function setupWithStored(open: boolean, initialData: Record<string, any>) {
  const { db, store, callLog } = createMockDb(open);
  for (const [k, v] of Object.entries(initialData)) {
    store.set(k, v);
  }
  const runner = createFencedRunnerFs(db);
  const fn = vi.fn();
  return { db, store, callLog, runner, fn };
}

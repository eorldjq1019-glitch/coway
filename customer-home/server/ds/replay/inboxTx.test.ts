import { describe, it, expect } from "vitest";
import { runInboxTx, type PgReplayClient, type PgReplayPool } from "./inboxTx.js";

function fakePool(opts: { failOn?: string; connectError?: Error } = {}) {
  const log: string[] = [];
  const releases: unknown[] = [];
  const client: PgReplayClient = {
    async query(text: string) {
      log.push(text);
      if (opts.failOn && text.startsWith(opts.failOn)) throw new Error(`fail:${opts.failOn}`);
      return { rows: [] };
    },
    release(err) {
      releases.push(err);
      log.push("RELEASE");
    },
  };
  const pool: PgReplayPool = {
    async connect() {
      if (opts.connectError) throw opts.connectError;
      return client;
    },
  };
  return { pool, log, releases };
}

describe("ds.replay.pg.inboxTx (단위)", () => {
  it("성공이면 BEGIN → SET LOCAL → fn → COMMIT → release 1회", async () => {
    const { pool, log, releases } = fakePool();
    const out = await runInboxTx(pool, async (c) => {
      await c.query("SELECT 1");
      return 42;
    });
    expect(out).toBe(42);
    expect(log).toEqual(["BEGIN", "SET LOCAL statement_timeout = 5000", "SELECT 1", "COMMIT", "RELEASE"]);
    expect(releases).toHaveLength(1);
  });

  it("fn 이 던지면 ROLLBACK 후 원 오류, release 1회", async () => {
    const { pool, log, releases } = fakePool();
    await expect(runInboxTx(pool, async () => { throw new Error("boom"); })).rejects.toThrow("boom");
    expect(log).toContain("ROLLBACK");
    expect(log).not.toContain("COMMIT");
    expect(releases).toHaveLength(1);
  });

  it("롤백이 실패해도 원 오류를 던지고 연결은 폐기 표시로 release 1회", async () => {
    const { pool, releases } = fakePool({ failOn: "ROLLBACK" });
    await expect(runInboxTx(pool, async () => { throw new Error("orig"); })).rejects.toThrow("orig");
    expect(releases).toEqual([true]);
  });

  it("COMMIT 실패도 원 오류 전달, release 1회", async () => {
    const { pool, releases } = fakePool({ failOn: "COMMIT" });
    await expect(runInboxTx(pool, async () => 1)).rejects.toThrow("fail:COMMIT");
    expect(releases).toHaveLength(1);
  });

  it("연결 획득 실패는 그대로 던지고 release 없음", async () => {
    const err = new Error("no conn");
    const { pool, log } = fakePool({ connectError: err });
    await expect(runInboxTx(pool, async () => 1)).rejects.toBe(err);
    expect(log).toEqual([]);
  });

  it("statement_timeout 은 SET LOCAL 로 설정, 0·음수·소수·NaN 이면 연결 전에 throws", async () => {
    const { pool, log } = fakePool();
    await runInboxTx(pool, async () => 1, { statementTimeoutMs: 1234 });
    expect(log[1]).toBe("SET LOCAL statement_timeout = 1234");
    for (const bad of [0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const p = fakePool();
      await expect(runInboxTx(p.pool, async () => 1, { statementTimeoutMs: bad })).rejects.toThrow();
      expect(p.log).toEqual([]);
    }
  });

  it("fn 이 끝나기 전에는 연결이 release 되지 않는다", async () => {
    const { pool, log } = fakePool();
    let releasedDuringFn = true;
    await runInboxTx(pool, async () => {
      await new Promise((r) => setTimeout(r, 20));
      releasedDuringFn = log.includes("RELEASE");
    });
    expect(releasedDuringFn).toBe(false);
    expect(log[log.length - 1]).toBe("RELEASE");
  });
});

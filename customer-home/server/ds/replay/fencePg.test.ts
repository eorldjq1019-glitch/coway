import { describe, it, expect, beforeEach, afterEach } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { createPgFencedRunner, withPgReplayFence, type PgFenceClient } from "./fencePg.js";
import { ReplayAbortedError, ReplayFencedError, ReplayMarkerMismatchError } from "./types.js";
import { setPoolForTest, closePool } from "../../_core/db/pool.js";
import { withTx } from "../../_core/db/withTx.js";
import { DB_ERR_UNAVAILABLE } from "../../_core/db/errors.js";

const ds = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "fencePg.ts"), "utf8");
const H1 = "a".repeat(64);
const H2 = "b".repeat(64);

describe("ds.replay.pg.fenceRace (단위)", () => {
  let db: PGlite;
  const runner = createPgFencedRunner({ runInTx: (fn) => withTx((c) => fn(c as PgFenceClient)) });

  async function setPrimary(primary: "supabase" | "firestore") {
    const now = Number((await db.query<{ n: string }>("SELECT (extract(epoch from clock_timestamp())*1000000)::bigint AS n")).rows[0]?.n);
    const value = JSON.stringify({
      n: 1, primary, open: true, frozenAtUs: null, protocol: 1, switching: false,
      rehearsal: { token: "REH-20261022T0600KST", roundTripId: "rt1", startedAtUs: now - 10_000_000, deadlineUs: now + 100_000_000, phase: "to_s" },
    });
    await db.query("INSERT INTO fs.meta (key, value) VALUES ('control', $1::jsonb) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value", [value]);
  }
  const count = async (sql: string) => Number((await db.query<{ n: string }>(sql)).rows[0]?.n);
  const write = (id: string) => async (tx: unknown) => {
    await (tx as PgFenceClient).query("INSERT INTO t_target (id) VALUES ($1)", [id]);
    return id;
  };

  beforeEach(async () => {
    db = new PGlite();
    await db.exec(fs.readFileSync(path.join(ds, "inbox.sql"), "utf8"));
    await db.exec(fs.readFileSync(path.join(ds, "replay.sql"), "utf8"));
    await db.exec("CREATE SCHEMA IF NOT EXISTS fs; CREATE TABLE IF NOT EXISTS fs.meta (key text PRIMARY KEY, value jsonb NOT NULL); CREATE TABLE t_target (id text PRIMARY KEY)");
    setPoolForTest(db);
    await setPrimary("supabase");
  });

  afterEach(async () => {
    await closePool();
    setPoolForTest(null);
    if (!db.closed) await db.close();
  });

  it("처음엔 fn 적용·펜스·마커 기록, 같은 id 다시 오면 already_applied", async () => {
    expect(runner.store).toBe("pg");
    expect(await runner.run({ id: "i1", gen: 1, hash: H1 }, write("t1"))).toEqual({ applied: true, value: "t1" });
    expect(await runner.run({ id: "i1", gen: 2, hash: H1 }, write("t2"))).toEqual({ applied: false, reason: "already_applied" });
    expect(await count("SELECT gen AS n FROM ds.replay_fence WHERE key = 'i1'")).toBe(2);
    expect(await count("SELECT count(*) AS n FROM ds.replay_applied")).toBe(1);
    expect(await count("SELECT count(*) AS n FROM t_target")).toBe(1);
  });

  it("gen2 가 먼저 커밋한 뒤 gen1 이 오면 ReplayFencedError, 변경 0·펜스 gen 2 유지", async () => {
    await runner.run({ id: "i2", gen: 2, hash: H1 }, async () => "ok");
    await expect(runner.run({ id: "i2", gen: 1, hash: H1 }, write("late"))).rejects.toBeInstanceOf(ReplayFencedError);
    expect(await count("SELECT gen AS n FROM ds.replay_fence WHERE key = 'i2'")).toBe(2);
    expect(await count("SELECT count(*) AS n FROM t_target")).toBe(0);
  });

  it("같은 id 다른 hash 는 ReplayMarkerMismatchError, fn 안 불림", async () => {
    await runner.run({ id: "i3", gen: 1, hash: H1 }, async () => "ok");
    let called = false;
    await expect(runner.run({ id: "i3", gen: 1, hash: H2 }, async () => { called = true; })).rejects.toBeInstanceOf(ReplayMarkerMismatchError);
    expect(called).toBe(false);
  });

  it("fn 이 대상에 쓴 뒤 던지면 대상·마커·펜스 모두 롤백", async () => {
    await expect(runner.run({ id: "i4", gen: 1, hash: H1 }, async (tx) => {
      await write("t4")(tx);
      throw new Error("handler boom");
    })).rejects.toThrow("handler boom");
    expect(await count("SELECT count(*) AS n FROM t_target")).toBe(0);
    expect(await count("SELECT count(*) AS n FROM ds.replay_fence")).toBe(0);
    expect(await count("SELECT count(*) AS n FROM ds.replay_applied")).toBe(0);
  });

  it("signal abort — 진입 전은 쓰기 0, fn 끝난 직후는 롤백", async () => {
    const pre = new AbortController();
    pre.abort();
    let called = false;
    await expect(runner.run({ id: "i5", gen: 1, hash: H1, signal: pre.signal }, async () => { called = true; })).rejects.toBeInstanceOf(ReplayAbortedError);
    expect(called).toBe(false);
    const mid = new AbortController();
    await expect(runner.run({ id: "i6", gen: 1, hash: H1, signal: mid.signal }, async (tx) => {
      await write("t6")(tx);
      mid.abort();
    })).rejects.toBeInstanceOf(ReplayAbortedError);
    expect(await count("SELECT count(*) AS n FROM t_target")).toBe(0);
    expect(await count("SELECT count(*) AS n FROM ds.replay_applied")).toBe(0);
  });

  it("실 withTx 위에서 primary=firestore 면 전역 제어가 막아 fn·펜스·마커 호출 0", async () => {
    await setPrimary("firestore");
    let called = false;
    await expect(runner.run({ id: "i7", gen: 1, hash: H1 }, async () => { called = true; })).rejects.toMatchObject({ code: DB_ERR_UNAVAILABLE });
    expect(called).toBe(false);
    expect(await count("SELECT count(*) AS n FROM ds.replay_fence")).toBe(0);
    expect(await count("SELECT count(*) AS n FROM ds.replay_applied")).toBe(0);
  });

  it("gen·hash 모양 불량이면 쿼리 전에 throws", async () => {
    const queries: string[] = [];
    const client: PgFenceClient = { async query(text) { queries.push(text); return { rows: [] as never[] }; } };
    for (const gen of [0, -1, 1.5, Number.NaN, "1" as unknown as number, 2 ** 53]) {
      await expect(withPgReplayFence(client, { id: "x", gen, hash: H1 }, async () => 1)).rejects.toThrow();
    }
    for (const hash of ["", H1.toUpperCase(), "a".repeat(63)]) {
      await expect(withPgReplayFence(client, { id: "x", gen: 1, hash }, async () => 1)).rejects.toThrow();
    }
    expect(queries).toEqual([]);
  });

  it("fencePg 소스는 트랜잭션을 열지 않고 _core/db 를 import 하지 않는다", () => {
    expect(SRC).not.toMatch(/BEGIN|COMMIT|ROLLBACK/);
    expect(SRC).not.toContain("_core/db");
    expect(SRC).not.toContain("withTx");
  });
});

import { describe, it, expect, beforeAll, afterAll, afterEach } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";
import { laneEnv } from "../lane/client.mjs";
import { createPgInboxReplayPort } from "../../../server/ds/replay/inboxReplayPg.js";
import { runInboxTx } from "../../../server/ds/replay/inboxTx.js";
import { createPgFencedRunner } from "../../../server/ds/replay/fencePg.js";
import { insertEffectsPg } from "../../../server/ds/replay/effectsPg.js";
import { insertComparePg } from "../../../server/ds/inboxPg.js";
import { assertWritable } from "../../../server/_core/db/epoch.js";
import { ReplayFencedError, ReplayMarkerMismatchError, ReplayNotBlockingError, ReplayAbortedError } from "../../../server/ds/replay/types.js";

const ds = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../server/ds");
const H1 = "a".repeat(64);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const T0 = "timestamptz '2020-01-01'";

describe("ds.replay.pg", () => {
  let pool, port, runner, saved = null;

  const seed = (id, o = {}) => pool.query(
    `INSERT INTO ds.inbox (id, kind, payload_hash, payload_enc, target_id, status, claims, lease_gen, lease_owner, received_at, lease_until)
     VALUES ($1, 'lanerp', 'h', 'e', $2, $3, $4, $5, $6, ${o.recv ?? "now()"}, ${o.lease ?? "NULL"})`,
    [id, o.target ?? null, o.status ?? "pending", o.claims ?? 0, o.gen ?? 0, o.owner ?? null]);
  const status = async (id) => (await pool.query("SELECT status FROM ds.inbox WHERE id = $1", [id])).rows[0]?.status;
  const count = async (sql, v = []) => Number((await pool.query(sql, v)).rows[0].n);
  const claim = (id, target = id, owner = "w") => port.claim({ id, owner, leaseMs: 30_000, targetId: target });
  const setControl = (primary, open = true) => {
    const now = Date.now() * 1000;
    const rehearsal = { token: "REH-20261022T0600KST", roundTripId: "rt1", startedAtUs: now - 60_000_000, deadlineUs: now + 300_000_000, phase: "to_s" };
    const value = JSON.stringify({ n: 1, primary, open, frozenAtUs: null, protocol: 1, switching: false, rehearsal });
    return pool.query("INSERT INTO fs.meta (key, value) VALUES ('control', $1::jsonb) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value", [value]);
  };
  async function holdLock(target) {
    const c = await pool.connect();
    await c.query("BEGIN");
    await c.query("SELECT pg_advisory_xact_lock(hashtext('inbox:' || $1::text))", [target]);
    return { release: async () => { await c.query("COMMIT"); c.release(); } };
  }
  // 장벽: 대상 advisory lock 을 기다리는(granted=false) 연결이 n 개 생길 때까지 — 수면 시간에 기대지 않는다.
  async function waitForLockWaiters(n, timeoutMs = 5000) {
    const until = Date.now() + timeoutMs;
    for (;;) {
      const w = await count("SELECT count(*) AS n FROM pg_locks WHERE locktype = 'advisory' AND NOT granted");
      if (w >= n) return w;
      if (Date.now() > until) throw new Error(`lock waiters ${w} < ${n}`);
      await sleep(20);
    }
  }
  const fenced = (id, gen, fn = async () => "ok", extra = {}) => runner.run({ id, gen, hash: H1, ...extra }, fn);
  const writeTarget = (id, wait = 0) => async (tx) => {
    await tx.query("INSERT INTO lane_rp_target (id) VALUES ($1)", [id]);
    await sleep(wait);
  };
  beforeAll(async () => {
    const { pgDirectUrl } = laneEnv();
    const u = new URL(pgDirectUrl);
    if (u.hostname !== "127.0.0.1" && u.hostname !== "localhost") throw new Error("pgDirectUrl must be localhost or 127.0.0.1");
    pool = new pg.Pool({ connectionString: pgDirectUrl, max: 10 });
    await pool.query(fs.readFileSync(path.join(ds, "inbox.sql"), "utf8"));
    await pool.query(fs.readFileSync(path.join(ds, "replay.sql"), "utf8"));
    await pool.query("CREATE TABLE IF NOT EXISTS lane_rp_target (id text PRIMARY KEY); CREATE TABLE IF NOT EXISTS lane_rp_fx (id text PRIMARY KEY, kind text, payload jsonb)");
    saved = (await pool.query("SELECT value FROM fs.meta WHERE key = 'control'")).rows[0]?.value ?? null;
    port = createPgInboxReplayPort(pool);
    runner = createPgFencedRunner({ runInTx: (fn) => runInboxTx(pool, async (c) => { await assertWritable(c); return fn(c); }) });
  });
  afterEach(async () => {
    await pool.query("DELETE FROM ds.inbox WHERE kind = 'lanerp'; DELETE FROM ds.replay_fence WHERE key LIKE 'lrp-%'; DELETE FROM ds.replay_applied WHERE inbox_id LIKE 'lrp-%'; TRUNCATE lane_rp_target, lane_rp_fx");
  });
  afterAll(async () => {
    if (saved) await pool.query("UPDATE fs.meta SET value = $1::jsonb WHERE key = 'control'", [JSON.stringify(saved)]);
    else await pool.query("DELETE FROM fs.meta WHERE key = 'control'");
    await pool.query("DROP TABLE IF EXISTS lane_rp_target, lane_rp_fx");
    await pool.end();
  });
  it("ds.replay.pg.inboxOutsideFence", async () => {
    await setControl("firestore");
    await runInboxTx(pool, async (c) => { await expect(assertWritable(c)).rejects.toThrow(/UNAVAILABLE/); });
    await setControl("firestore", false);
    await seed("lrp-of0");
    const c = await claim("lrp-of0");
    expect(c.kind).toBe("claimed");
    expect(await port.complete({ id: "lrp-of0", owner: "w", gen: c.gen, outcome: { status: "done" } })).toBe(true);
    await pool.query("DELETE FROM fs.meta WHERE key = 'control'");
    await seed("lrp-of9");
    expect((await claim("lrp-of9")).kind).toBe("claimed");
  });
  it("ds.replay.pg.claimRace", async () => {
    for (let i = 0; i < 20; i++) {
      await seed(`lrp-cr${i}`);
      const r = await Promise.all([claim(`lrp-cr${i}`, `lrp-cr${i}`, "A"), claim(`lrp-cr${i}`, `lrp-cr${i}`, "B")]);
      expect(r.filter((x) => x.kind === "claimed")).toHaveLength(1);
      expect(r.filter((x) => x.kind === "lost")).toHaveLength(1);
      const row = (await pool.query("SELECT lease_gen::int AS g, claims FROM ds.inbox WHERE id = $1", [`lrp-cr${i}`])).rows[0];
      expect([row.g, row.claims]).toEqual([1, 1]);
    }
    await Promise.all([seed("lrp-d1"), seed("lrp-d2")]);
    expect((await Promise.all([claim("lrp-d1"), claim("lrp-d2")])).map((x) => x.kind)).toEqual(["claimed", "claimed"]);
  });
  it("ds.replay.pg.perTargetOrder", async () => {
    await Promise.all([seed("lrp-z", { target: "lrp-S", recv: T0 }), seed("lrp-a", { target: "lrp-S", recv: T0 })]);
    expect((await claim("lrp-z", "lrp-S")).kind).toBe("prior_open");
    expect((await claim("lrp-a", "lrp-S")).kind).toBe("claimed");
    for (let i = 0; i < 20; i++) {
      await Promise.all([seed(`lrp-z${i}`, { target: `lrp-R${i}`, recv: T0 }), seed(`lrp-a${i}`, { target: `lrp-R${i}`, recv: T0 })]);
      const [rz] = await Promise.all([claim(`lrp-z${i}`, `lrp-R${i}`), claim(`lrp-a${i}`, `lrp-R${i}`)]);
      expect(rz.kind).toBe("prior_open");
    }
    const h = await holdLock("lrp-L");
    await Promise.all([seed("lrp-l1", { target: "lrp-L" }), seed("lrp-o1", { target: "lrp-O" })]);
    const t0 = Date.now();
    const blocked = claim("lrp-l1", "lrp-L");
    expect((await claim("lrp-o1", "lrp-O")).kind).toBe("claimed");
    expect(Date.now() - t0).toBeLessThan(1000);
    await sleep(1500);
    await h.release();
    expect((await blocked).kind).toBe("claimed");
    expect(Date.now() - t0).toBeGreaterThanOrEqual(1400);
    for (const [i, st] of ["failed", "conflict", "rejected", "poison"].entries()) {
      await Promise.all([seed(`lrp-b${i}`, { target: `lrp-B${i}`, status: st, recv: T0 }), seed(`lrp-n${i}`, { target: `lrp-B${i}` })]);
      expect((await claim(`lrp-n${i}`, `lrp-B${i}`)).kind).toBe("prior_blocking");
      expect(await status(`lrp-n${i}`)).toBe("blocked_by_prior");
    }
    await Promise.all([seed("lrp-pr", { target: "lrp-P", status: "processing", lease: "clock_timestamp() + interval '1 minute'", recv: T0 }), seed("lrp-pn", { target: "lrp-P" })]);
    expect((await claim("lrp-pn", "lrp-P")).kind).toBe("prior_open");
    await Promise.all([seed("lrp-us2", { target: "lrp-U", recv: "timestamptz 'epoch' + interval '1 microsecond' * 1700000000000002" }), seed("lrp-us1", { target: "lrp-U", recv: "timestamptz 'epoch' + interval '1 microsecond' * 1700000000000001" })]);
    expect((await claim("lrp-us2", "lrp-U")).kind).toBe("prior_open");
    const rows = (await port.listReplayable({ limit: 100 })).filter((r) => r.id.startsWith("lrp-us"));
    expect(rows.map((r) => [r.id, r.receivedAtUs])).toEqual([["lrp-us1", 1700000000000001], ["lrp-us2", 1700000000000002]]);
  });
  it("ds.replay.pg.perTargetOrder.insertAndRaces", async () => {
    for (let i = 0; i < 3; i++) {
      await seed(`lrp-late${i}`, { target: `lrp-I${i}`, recv: "now() + interval '1 hour'" });
      const c1 = await pool.connect();
      await c1.query("BEGIN");
      await insertComparePg(c1, { id: `lrp-early${i}`, kind: "lanerp", payloadHash: "h", payloadEnc: "e", targetId: `lrp-I${i}` });
      const pending = claim(`lrp-late${i}`, `lrp-I${i}`);
      await waitForLockWaiters(1); // claim 이 삽입 트랜잭션의 대상 락 앞에서 실제로 기다리는 중
      await c1.query("COMMIT");
      c1.release();
      expect((await pending).kind).toBe("prior_open");
    }
    // 대상 열이 비어 있는 늦은 행(대상 = 자기 id)도 같은 대상의 더 이른 건 뒤로 선다.
    await Promise.all([seed("lrp-nt-a", { target: "lrp-NT", recv: T0 }), seed("lrp-NT", { recv: "now() + interval '1 hour'" })]);
    expect((await claim("lrp-NT", "lrp-NT")).kind).toBe("prior_open");
    await seed("lrp-sp", { target: "lrp-Real" });
    expect((await claim("lrp-sp", "lrp-Other")).kind).toBe("lost");
    let connects = 0;
    const counting = createPgInboxReplayPort({ connect: () => { connects += 1; return pool.connect(); } });
    for (const bad of ["", "  ", undefined]) await expect(counting.claim({ id: "lrp-sp", owner: "w", leaseMs: 1000, targetId: bad })).rejects.toThrow("DS_REPLAY_CLAIM_TARGET_REQUIRED");
    expect(connects).toBe(0);
    for (let i = 0; i < 5; i++) {
      await seed(`lrp-cc${i}`, { target: `lrp-C${i}`, status: "processing", lease: "clock_timestamp() - interval '1 second'", gen: 1, owner: "old" });
      // 대상 락을 쥔 채 complete·claim 둘 다 대기시킨 뒤(장벽) 풀어, 락으로 직렬화되는지 본다.
      const hc = await holdLock(`lrp-C${i}`);
      const pDone = port.complete({ id: `lrp-cc${i}`, owner: "old", gen: 1, outcome: { status: "done" } });
      const pGot = claim(`lrp-cc${i}`, `lrp-C${i}`, "new");
      await waitForLockWaiters(2);
      await hc.release();
      const [done, got] = await Promise.all([pDone, pGot]);
      expect(Number(done) + Number(got.kind === "claimed")).toBe(1);
      expect((await claim(`lrp-cc${i}`, `lrp-C${i}`, "third")).kind).toBe("lost");
      await Promise.all([seed(`lrp-rk${i}`, { target: `lrp-V${i}`, status: "conflict", recv: T0 }), seed(`lrp-rn${i}`, { target: `lrp-V${i}` })]);
      const hr = await holdLock(`lrp-V${i}`);
      const pRes = port.resolve({ id: `lrp-rk${i}`, resolution: "resolved", actor: "boss" });
      const pCl = claim(`lrp-rn${i}`, `lrp-V${i}`);
      await waitForLockWaiters(2);
      await hr.release();
      await Promise.all([pRes, pCl]);
      expect(["pending", "processing"]).toContain(await status(`lrp-rn${i}`)); // 먼저 막혔어도 resolve 가 다시 연다
      expect(await status(`lrp-rk${i}`)).toBe("resolved");
    }
  });
  it("ds.replay.pg.fenceRace", async () => {
    await setControl("supabase");
    const r = await Promise.allSettled([fenced("lrp-f1", 1, writeTarget("t", 200)), fenced("lrp-f1", 2, writeTarget("t", 200))]);
    for (const x of r) if (x.status === "rejected") expect(x.reason).toBeInstanceOf(ReplayFencedError);
    expect(r.filter((x) => x.status === "fulfilled" && x.value.applied)).toHaveLength(1);
    expect(await count("SELECT gen AS n FROM ds.replay_fence WHERE key = 'lrp-f1'")).toBe(2);
    expect(await count("SELECT count(*) AS n FROM ds.replay_applied WHERE inbox_id = 'lrp-f1'")).toBe(1);
    expect(await count("SELECT count(*) AS n FROM lane_rp_target")).toBe(1);
    await fenced("lrp-f2", 2, writeTarget("u"));
    await expect(fenced("lrp-f2", 1, writeTarget("late"))).rejects.toBeInstanceOf(ReplayFencedError);
    expect(await count("SELECT count(*) AS n FROM lane_rp_target WHERE id IN ('u', 'late')")).toBe(1);
    await expect(runner.run({ id: "lrp-f2", gen: 2, hash: "b".repeat(64) }, writeTarget("m"))).rejects.toBeInstanceOf(ReplayMarkerMismatchError);
    await expect(fenced("lrp-f3", 1, async (tx) => { await writeTarget("v")(tx); throw new Error("boom"); })).rejects.toThrow("boom");
    expect(await count("SELECT count(*) AS n FROM ds.replay_fence WHERE key = 'lrp-f3'") + (await count("SELECT count(*) AS n FROM lane_rp_target WHERE id = 'v'"))).toBe(0);
    const ac = new AbortController();
    await expect(fenced("lrp-f4", 1, async () => { ac.abort(); }, { signal: ac.signal })).rejects.toBeInstanceOf(ReplayAbortedError);
    expect(await count("SELECT count(*) AS n FROM ds.replay_applied WHERE inbox_id = 'lrp-f4'")).toBe(0);
  });
  it("ds.replay.pg.leaseSteal", async () => {
    await setControl("supabase");
    await seed("lrp-ls");
    const a = await port.claim({ id: "lrp-ls", owner: "A", leaseMs: 300, targetId: "lrp-ls" });
    await sleep(450);
    expect((await port.listReplayable({ limit: 10 })).map((x) => x.id)).toContain("lrp-ls");
    const b = await port.claim({ id: "lrp-ls", owner: "B", leaseMs: 30_000, targetId: "lrp-ls" });
    expect([a.kind, b.kind, b.gen]).toEqual(["claimed", "claimed", 2]);
    expect(await port.heartbeat({ id: "lrp-ls", owner: "A", gen: a.gen, leaseMs: 1000 })).toBe(false);
    expect(await port.complete({ id: "lrp-ls", owner: "A", gen: a.gen, outcome: { status: "done" } })).toBe(false);
    await fenced("lrp-ls", b.gen, writeTarget("b"));
    await expect(fenced("lrp-ls", a.gen, writeTarget("a"))).rejects.toBeInstanceOf(ReplayFencedError);
    expect(await port.complete({ id: "lrp-ls", owner: "B", gen: b.gen, outcome: { status: "done" } })).toBe(true);
  });
  it("ds.replay.pg.resolveAudit", async () => {
    await Promise.all([seed("lrp-rk", { target: "lrp-RA", status: "conflict", recv: T0 }), seed("lrp-rw", { target: "lrp-RA", status: "blocked_by_prior" })]);
    const r = await Promise.allSettled([1, 2].map((n) => port.resolve({ id: "lrp-rk", resolution: "resolved", actor: `boss${n}` })));
    expect(r.filter((x) => x.status === "fulfilled")).toHaveLength(1);
    expect(r.find((x) => x.status === "rejected")?.reason).toBeInstanceOf(ReplayNotBlockingError);
    expect(await count("SELECT count(*) AS n FROM ds.inbox_audit WHERE inbox_id = 'lrp-rk'")).toBe(1);
    expect(await status("lrp-rw")).toBe("pending");
  });
  it("ds.replay.pg.effectsOnce", async () => {
    const fx = [{ id: "e1", kind: "sms", payload: { a: 1 } }];
    const r = await Promise.all([insertEffectsPg(pool, "lane_rp_fx", fx), insertEffectsPg(pool, "lane_rp_fx", fx)]);
    expect(r.flat()).toEqual(["e1"]);
    expect(await count("SELECT count(*) AS n FROM lane_rp_fx")).toBe(1);
  });
});

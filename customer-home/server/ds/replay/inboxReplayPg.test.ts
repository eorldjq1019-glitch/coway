import { describe, it, expect, beforeEach, afterEach } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { createPgInboxReplayPort } from "./inboxReplayPg.js";
import type { PgReplayPool } from "./inboxTx.js";
import { setPoolForTest, closePool } from "../../_core/db/pool.js";
import { withTx } from "../../_core/db/withTx.js";
import { DB_ERR_UNAVAILABLE } from "../../_core/db/errors.js";
import { ReplayNotBlockingError, ReplayResolveTooLargeError } from "./types.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const ds = path.resolve(here, "..");
const SRC = fs.readFileSync(path.join(here, "inboxReplayPg.ts"), "utf8");
const CONTROL = (v: string) => `INSERT INTO fs.meta (key, value) VALUES ('control', '${v}'::jsonb) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`;
const FS_PRIMARY = '{"n":1,"primary":"firestore","open":true,"frozenAtUs":null,"protocol":1,"rehearsal":null,"switching":false}';

interface Seed { id: string; target?: string | null; status?: string; recv?: number; leaseRel?: number | null; claims?: number; gen?: string; owner?: string }

describe("ds.replay.pg.inboxReplayPg (단위)", () => {
  let db: PGlite;
  let log: string[];
  let port: ReturnType<typeof createPgInboxReplayPort>;

  async function seed(s: Seed) {
    await db.query(
      `INSERT INTO ds.inbox (id, kind, payload_hash, payload_enc, target_id, status, claims, lease_gen, lease_owner, received_at, lease_until)
       VALUES ($1, 'lead', 'h', 'e', $2, $3, $4, $5::bigint, $6, timestamptz 'epoch' + ($7::bigint * interval '1 microsecond'),
         CASE WHEN $8::bigint IS NULL THEN NULL ELSE clock_timestamp() + ($8::bigint * interval '1 microsecond') END)`,
      [s.id, s.target ?? null, s.status ?? "pending", s.claims ?? 0, s.gen ?? "0", s.owner ?? null, String(s.recv ?? 1_000_000), s.leaseRel === undefined || s.leaseRel === null ? null : String(s.leaseRel)]
    );
  }
  const statusOf = async (id: string) => (await db.query<{ status: string }>("SELECT status FROM ds.inbox WHERE id = $1", [id])).rows[0]?.status;
  const claim = (id: string, target: string) => port.claim({ id, owner: "w", leaseMs: 30_000, targetId: target });

  beforeEach(async () => {
    db = new PGlite();
    await db.exec(fs.readFileSync(path.join(ds, "inbox.sql"), "utf8"));
    await db.exec(fs.readFileSync(path.join(ds, "replay.sql"), "utf8"));
    await db.exec("CREATE SCHEMA IF NOT EXISTS fs; CREATE TABLE IF NOT EXISTS fs.meta (key text PRIMARY KEY, value jsonb NOT NULL)");
    log = [];
    let chain: Promise<void> = Promise.resolve();
    const pool: PgReplayPool = {
      async connect() {
        const prev = chain;
        let unlock = () => {};
        chain = new Promise<void>((r) => { unlock = r; });
        await prev;
        return {
          async query(text: string, values?: unknown[]) {
            log.push(text);
            const r = await db.query(text, values);
            return { rows: r.rows as never[], rowCount: r.affectedRows };
          },
          release: () => unlock(),
        };
      },
    };
    port = createPgInboxReplayPort(pool);
  });

  afterEach(async () => {
    await closePool();
    setPoolForTest(null);
    if (!db.closed) await db.close();
  });

  it("ds.replay.pg.inboxOutsideFence — 주 저장소가 firestore·닫힘·제어 행 없음·불량이어도 접수함 전이는 통과, 대조군 withTx 는 거부", async () => {
    setPoolForTest(db);
    await db.exec(CONTROL(FS_PRIMARY));
    await expect(withTx(async (c) => c.query("INSERT INTO ds.inbox (id, kind, payload_hash, payload_enc) VALUES ('ctl', 'lead', 'h', 'e')"))).rejects.toMatchObject({ code: DB_ERR_UNAVAILABLE });
    const states = [FS_PRIMARY, FS_PRIMARY.replace('"open":true', '"open":false'), '"invalid_plain_string"', null];
    let n = 0;
    for (const control of states) {
      await db.exec("DELETE FROM fs.meta");
      if (control) await db.exec(CONTROL(control));
      const t = `T${n}`;
      await seed({ id: `blk${n}`, target: t, status: "conflict", recv: 1000 });
      await seed({ id: `wait${n}`, target: t, status: "blocked_by_prior", recv: 2000 });
      await seed({ id: `row${n}`, recv: 3000 });
      const c = await claim(`row${n}`, `row${n}`);
      expect(c.kind).toBe("claimed");
      if (c.kind !== "claimed") return;
      expect(await port.heartbeat({ id: `row${n}`, owner: "w", gen: c.gen, leaseMs: 1000 })).toBe(true);
      expect(await port.complete({ id: `row${n}`, owner: "w", gen: c.gen, outcome: { status: "done" } })).toBe(true);
      expect((await port.resolve({ id: `blk${n}`, resolution: "resolved", actor: "a" })).released).toEqual([`wait${n}`]);
      n += 1;
    }
    for (const banned of ["withTx", "assertWritable", "fs.meta", "_core/db", "epoch.js"]) expect(SRC).not.toContain(banned);
  });

  it("ds.replay.pg.claimRace — 잠금 아래 판정 순서: 대상 락 → 행 FOR UPDATE → 앞 건 조회 → UPDATE", async () => {
    await seed({ id: "x1", target: "T", recv: 1000 });
    expect((await claim("x1", "T")).kind).toBe("claimed");
    const idx = (needle: string) => log.findIndex((q) => q.includes(needle));
    const order = [idx("pg_advisory_xact_lock"), idx("FOR UPDATE"), idx("SELECT DISTINCT status"), idx("SET lease_gen = lease_gen + 1")];
    expect(order.every((i) => i >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(idx("SELECT coalesce(target_id, id)")).toBeGreaterThanOrEqual(0);
    expect(idx("SELECT coalesce(target_id, id)")).toBeLessThan(order[0] ?? -1);
  });

  it("ds.replay.pg.perTargetOrder — a/z 동률·1µs 차이·차단·진행 중·대상 없음", async () => {
    await seed({ id: "z", target: "S", recv: 5_000_000 });
    await seed({ id: "a", target: "S", recv: 5_000_000 });
    expect((await claim("z", "S")).kind).toBe("prior_open");
    expect((await claim("a", "S")).kind).toBe("claimed");
    await seed({ id: "m1", target: "U", recv: 7_000_001 });
    await seed({ id: "m0", target: "U", recv: 7_000_000 });
    expect((await claim("m1", "U")).kind).toBe("prior_open");
    expect((await port.listReplayable({ limit: 10 })).map((r) => r.id).filter((i) => i.startsWith("m"))).toEqual(["m0", "m1"]);
    expect((await port.listReplayable({ limit: 10 })).find((r) => r.id === "m1")?.receivedAtUs).toBe(7_000_001);
    for (const [i, st] of ["failed", "conflict", "rejected", "poison"].entries()) {
      await seed({ id: `b${i}`, target: `B${i}`, status: st, recv: 1000 });
      await seed({ id: `n${i}`, target: `B${i}`, recv: 2000 });
      expect((await claim(`n${i}`, `B${i}`)).kind).toBe("prior_blocking");
      expect(await statusOf(`n${i}`)).toBe("blocked_by_prior");
      expect((await port.listReplayable({ limit: 50 })).some((r) => r.id === `n${i}`)).toBe(false);
    }
    await seed({ id: "lone", recv: 100 });
    await seed({ id: "later", recv: 200 });
    expect((await claim("later", "later")).kind).toBe("claimed");
  });

  it("ds.replay.pg.perTargetOrder — 스푸핑·빈·없음·없는 행은 쓰기 0", async () => {
    await seed({ id: "p", target: "T1" });
    for (const bad of ["T2", "", "   ", undefined]) {
      log.length = 0;
      const call = port.claim({ id: "p", owner: "w", leaseMs: 1000, targetId: bad as string });
      if (bad === "T2") expect((await call).kind).toBe("lost");
      else await expect(call).rejects.toThrow("DS_REPLAY_CLAIM_TARGET_REQUIRED");
      expect(log.some((q) => q.includes("UPDATE"))).toBe(false);
      if (bad !== "T2") expect(log).toEqual([]);
    }
    expect((await claim("ghost", "ghost")).kind).toBe("lost");
    expect(await statusOf("p")).toBe("pending");
  });

  it("ds.replay.pg.leaseSteal — 만료 경계·독약·outcome 기록 시 claims 0", async () => {
    await seed({ id: "e1", status: "processing", leaseRel: -1, recv: 1000 });
    await seed({ id: "e2", status: "processing", leaseRel: 60_000_000, recv: 2000 });
    expect((await port.listReplayable({ limit: 10 })).map((r) => r.id)).toEqual(["e1"]);
    await seed({ id: "po", claims: 0, recv: 3000 });
    for (let i = 1; i <= 5; i++) {
      const c = await claim("po", "po");
      expect(c.kind).toBe("claimed");
      if (c.kind === "claimed") expect(c.claims).toBe(i);
      await db.exec("UPDATE ds.inbox SET lease_until = clock_timestamp() - interval '1 second' WHERE id = 'po'");
    }
    expect((await claim("po", "po")).kind).toBe("poison");
    expect((await db.query<{ claims: number }>("SELECT claims FROM ds.inbox WHERE id = 'po'")).rows[0]?.claims).toBe(5);
    await seed({ id: "ok", claims: 3, recv: 4000 });
    const c = await claim("ok", "ok");
    if (c.kind !== "claimed") throw new Error("expected claimed");
    expect(await port.complete({ id: "ok", owner: "w", gen: c.gen, outcome: { status: "released" } })).toBe(true);
    expect((await db.query<{ claims: number }>("SELECT claims FROM ds.inbox WHERE id = 'ok'")).rows[0]?.claims).toBe(0);
  });

  it("SQL 안전·정밀도 — 특수문자 id 는 바인딩, lease_gen 2^53 은 throws, 소스에 Date·조건 없는 UPDATE 없음", async () => {
    const weird = "x'; DROP TABLE ds.inbox; --한글";
    await seed({ id: weird, recv: 1000 });
    expect((await claim(weird, weird)).kind).toBe("claimed");
    await seed({ id: "big", gen: "9007199254740992", recv: 2000 });
    await expect(claim("big", "big")).rejects.toThrow(/safe integer/);
    expect(SRC).not.toMatch(/new Date\(|Date\.now\(/);
    const updates = SRC.split(/UPDATE ds\.inbox/).slice(1).map((seg) => seg.split("`")[0] ?? "");
    expect(updates.length).toBeGreaterThan(0);
    for (const u of updates) expect(u).toContain("WHERE");
    expect(SRC).not.toMatch(/(UPDATE|DELETE)[^;`"]*inbox_audit/i);
  });

  it("ds.replay.pg.resolveAudit — 감사 1행·롤백·450 초과·부분 해제", async () => {
    await seed({ id: "k1", target: "R", status: "conflict", recv: 1000 });
    await seed({ id: "k2", target: "R", status: "poison", recv: 2000 });
    await seed({ id: "w", target: "R", status: "blocked_by_prior", recv: 3000 });
    expect((await port.resolve({ id: "k1", resolution: "resolved", actor: "boss", note: "n" })).released).toEqual([]);
    expect(await statusOf("w")).toBe("blocked_by_prior");
    await db.exec("CREATE FUNCTION boom() RETURNS trigger AS $$ BEGIN IF NEW.note = 'BOOM' THEN RAISE EXCEPTION 'x'; END IF; RETURN NEW; END $$ LANGUAGE plpgsql");
    await db.exec("CREATE TRIGGER t_boom BEFORE INSERT ON ds.inbox_audit FOR EACH ROW EXECUTE FUNCTION boom()");
    await expect(port.resolve({ id: "k2", resolution: "resolved", actor: "boss", note: "BOOM" })).rejects.toThrow();
    expect(await statusOf("k2")).toBe("poison");
    expect(await statusOf("w")).toBe("blocked_by_prior");
    expect((await port.resolve({ id: "k2", resolution: "superseded", actor: "boss" })).released).toEqual(["w"]);
    const audits = (await db.query<{ inbox_id: string; released_ids: string[] }>("SELECT inbox_id, released_ids FROM ds.inbox_audit ORDER BY id")).rows;
    expect(audits.map((a) => a.inbox_id)).toEqual(["k1", "k2"]);
    await expect(port.resolve({ id: "k2", resolution: "resolved", actor: "boss" })).rejects.toThrow(ReplayNotBlockingError);
    await seed({ id: "big", target: "G", status: "failed", recv: 10 });
    await db.exec("INSERT INTO ds.inbox (id, kind, payload_hash, payload_enc, target_id, status, received_at) SELECT 'g' || i, 'lead', 'h', 'e', 'G', 'blocked_by_prior', now() + i * interval '1 second' FROM generate_series(1, 451) i");
    await expect(port.resolve({ id: "big", resolution: "resolved", actor: "boss" })).rejects.toThrow(ReplayResolveTooLargeError);
    expect(await statusOf("big")).toBe("failed");
    expect((await db.query<{ n: number }>("SELECT count(*)::int AS n FROM ds.inbox_audit")).rows[0]?.n).toBe(2);
  });
});

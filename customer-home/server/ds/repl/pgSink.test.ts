import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { applyToPg, compareEcho, ReplControlError, ReplStateChangedError, type PgPool } from "./pgSink.js";
import { generateFsSchema } from "../../../scripts/db/gen-fs-schema.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPL_SQL = fs.readFileSync(path.join(__dirname, "repl.sql"), "utf8");

describe("ds.repl.pgSink (단위)", () => {
  let pg: PGlite;
  const queries: string[] = [];

  const wrapPg = (p: PGlite): PgPool => ({
    connect: async () => ({
      query: (t, v) => p.query(t, v as unknown[]),
      release: () => {},
    }),
  });

  const loggingPool: PgPool = {
    connect: async () => ({
      query: async <R = unknown>(text: string, values?: readonly unknown[]) => {
        queries.push(text);
        return (await pg.query(text, values as unknown[])) as { rows: R[]; rowCount?: number | null };
      },
      release: () => {},
    }),
  };

  const seedControl = async (ctrl: unknown) => {
    await pg.query("INSERT INTO fs.meta (key, value) VALUES ('control', $1::jsonb) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;", [JSON.stringify(ctrl)]);
  };

  beforeAll(async () => {
    pg = new PGlite();
    await pg.waitReady;
  });
  afterAll(async () => { await pg.close(); });
  beforeEach(async () => {
    queries.length = 0;
    try { await pg.exec("TRUNCATE fs.docs, ds.tombstones, ds.conflicts, ds.violations; DELETE FROM fs.meta;"); } catch (_e) { void _e; }
  });

  it("DDL 순서: fs.docs 없이 repl.sql 적용 시 예외, 정상 순서 적용 및 멱등성", async () => {
    await expect(pg.exec(REPL_SQL)).rejects.toThrow(/fs\.docs 없음/);
    await pg.exec(generateFsSchema());
    await pg.exec(REPL_SQL);
    await pg.exec(REPL_SQL);
  });

  it("제어 행 누락/오류 시 예외 및 롤백", async () => {
    const split = { collection: "users", parent_path: "", id: "u1" };
    const read = { exists: true, data: { a: 1 }, createUs: 1, updateUs: 1, readTimeUs: 1, hash: "h1" };
    await expect(applyToPg(wrapPg(pg), { path: "users/u1", split, readResult: read, controlBefore: { n: 1, primary: "firestore" } })).rejects.toThrow(ReplControlError);

    await seedControl({ n: 1, primary: "firestore", open: true, protocol: 2, switching: false, frozenAtUs: null, rehearsal: null });
    await expect(applyToPg(wrapPg(pg), { path: "users/u1", split, readResult: read, controlBefore: { n: 1, primary: "firestore" } })).rejects.toThrow(ReplControlError);

    await seedControl({ n: 1, primary: "firestore", open: false, protocol: 1, switching: true, frozenAtUs: 100, rehearsal: { token: "REH-20261022T0600KST", roundTripId: "rt1", startedAtUs: 1, deadlineUs: 10, phase: "to_s" } });
    const res = await applyToPg(wrapPg(pg), { path: "users/u1", split, readResult: read, controlBefore: { n: 1, primary: "firestore" } });
    expect(res.result).toBe("applied_live");
  });

  it("primary/n 고정 확인 및 lock/replicator 검증", async () => {
    await seedControl({ n: 1, primary: "firestore", open: true, protocol: 1, switching: false, frozenAtUs: null, rehearsal: null });
    const split = { collection: "users", parent_path: "", id: "u1" };
    const read = { exists: true, data: { a: 1 }, createUs: 1, updateUs: 1, readTimeUs: 1, hash: "h1" };

    await expect(applyToPg(wrapPg(pg), { path: "users/u1", split, readResult: read, controlBefore: { n: 2, primary: "firestore" } })).rejects.toThrow(ReplStateChangedError);

    await applyToPg(loggingPool, { path: "users/u1", split, readResult: read, controlBefore: { n: 1, primary: "firestore" } });
    const beginIdx = queries.findIndex((q) => q.includes("BEGIN"));
    expect(queries[beginIdx + 1]).toContain("pg_advisory_xact_lock(hashtext(");
    expect(queries.some((q) => q.includes("FOR SHARE"))).toBe(false);
    const repCheck = await pg.query<{ val: string | null }>("SELECT current_setting('ds.replicator', true) AS val;");
    expect(repCheck.rows[0]?.val).not.toBe("on");
  });

  it("apply 존재, 삭제(툼스톤), 재생성, stale, tie 동작 검증", async () => {
    await seedControl({ n: 1, primary: "firestore", open: true, protocol: 1, switching: false, frozenAtUs: null, rehearsal: null });
    const split = { collection: "users", parent_path: "", id: "u1" };
    const alerts: unknown[] = [];
    const alert = (e: unknown) => alerts.push(e);

    const r1 = { exists: true, data: { v: 1 }, createUs: 10, updateUs: 100, readTimeUs: 100, hash: "h1" };
    const a1 = await applyToPg(wrapPg(pg), { path: "users/u1", split, readResult: r1, controlBefore: { n: 1, primary: "firestore" }, alert });
    expect(a1.result).toBe("applied_live");

    const rDel = { exists: false, readTimeUs: 200, hash: "" };
    const aDel = await applyToPg(wrapPg(pg), { path: "users/u1", split, readResult: rDel, controlBefore: { n: 1, primary: "firestore" }, alert });
    expect(aDel.result).toBe("applied_delete");
    expect((await pg.query("SELECT * FROM fs.docs WHERE path = 'users/u1';")).rows.length).toBe(0);

    const rStale = { exists: true, data: { v: 0 }, createUs: 10, updateUs: 150, readTimeUs: 150, hash: "h0" };
    expect((await applyToPg(wrapPg(pg), { path: "users/u1", split, readResult: rStale, controlBefore: { n: 1, primary: "firestore" }, alert })).result).toBe("stale");

    const rReborn = { exists: true, data: { v: 2 }, createUs: 10, updateUs: 300, readTimeUs: 300, hash: "h2" };
    expect((await applyToPg(wrapPg(pg), { path: "users/u1", split, readResult: rReborn, controlBefore: { n: 1, primary: "firestore" }, alert })).result).toBe("applied_live");

    const rTie = { exists: true, data: { v: 99 }, createUs: 10, updateUs: 300, readTimeUs: 300, hash: "h_diff" };
    expect((await applyToPg(wrapPg(pg), { path: "users/u1", split, readResult: rTie, controlBefore: { n: 1, primary: "firestore" }, alert })).result).toBe("tie");
    expect((await pg.query("SELECT * FROM ds.conflicts WHERE path = 'users/u1';")).rows.length).toBe(1);
    expect(alerts.length).toBe(1);
  });

  it("보정 D: ds_src_v 가 NULL 인 기존 행 판정", async () => {
    await seedControl({ n: 1, primary: "firestore", open: true, protocol: 1, switching: false, frozenAtUs: null, rehearsal: null });
    await pg.query("INSERT INTO fs.docs (collection, parent_path, id, path, data, create_us, update_us) VALUES ('users', '', 'uNull', 'users/uNull', '{}'::jsonb, 0, 0);");
    const split = { collection: "users", parent_path: "", id: "uNull" };
    const r1 = { exists: true, data: { k: 1 }, createUs: 5, updateUs: 5, readTimeUs: 5, hash: "h5" };
    expect((await applyToPg(wrapPg(pg), { path: "users/uNull", split, readResult: r1, controlBefore: { n: 1, primary: "firestore" } })).result).toBe("applied_live");

    await pg.query("INSERT INTO fs.docs (collection, parent_path, id, path, data, create_us, update_us) VALUES ('users', '', 'uTomb', 'users/uTomb', '{}'::jsonb, 0, 0);");
    await pg.query("INSERT INTO ds.tombstones (path, fwd_v) VALUES ('users/uTomb', ROW(2, 9)::ds.ver);");
    expect((await applyToPg(wrapPg(pg), { path: "users/uTomb", split: { collection: "users", parent_path: "", id: "uTomb" }, readResult: r1, controlBefore: { n: 1, primary: "firestore" } })).result).toBe("stale");
  });

  it("한 연결에서 트랜잭션: 단일 client 실행 및 에러 시 롤백·release", async () => {
    const clients: Array<{ id: number; queries: string[]; released: number }> = [];
    let nextId = 1;
    const fakePool: PgPool = {
      connect: async () => {
        const clientObj = {
          id: nextId++, queries: [] as string[], released: 0,
          query: async <R = unknown>(t: string) => {
            clientObj.queries.push(t);
            if (t.includes("fs.meta")) return { rows: [{ value: { n: 1, primary: "firestore", open: true, protocol: 1, switching: false, frozenAtUs: null, rehearsal: null } }] } as { rows: R[] };
            return { rows: [] } as { rows: R[] };
          },
          release: () => { clientObj.released++; },
        };
        clients.push(clientObj);
        return clientObj;
      },
    };
    const split = { collection: "users", parent_path: "", id: "u1" };
    const read = { exists: true, data: { a: 1 }, createUs: 1, updateUs: 1, readTimeUs: 1, hash: "h1" };
    const res = await applyToPg(fakePool, { path: "users/u1", split, readResult: read, controlBefore: { n: 1, primary: "firestore" } });
    expect(res.result).toBe("applied_live");
    expect(clients.length).toBe(1);
    expect(clients[0]?.released).toBe(1);
    expect(clients[0]?.queries[0]).toContain("BEGIN");
    expect(clients[0]?.queries[clients[0]?.queries.length - 1]).toContain("COMMIT");

    let failReleased = 0;
    const failQueries: string[] = [];
    const failingPool: PgPool = {
      connect: async () => ({
        query: async (t: string) => {
          failQueries.push(t);
          if (t.includes("fs.meta")) throw new Error("DB_CRASH");
          return { rows: [] };
        },
        release: () => { failReleased++; },
      }),
    };
    await expect(applyToPg(failingPool, { path: "users/u1", split, readResult: read, controlBefore: { n: 1, primary: "firestore" } })).rejects.toThrow("DB_CRASH");
    expect(failQueries).toContain("BEGIN;");
    expect(failQueries).toContain("ROLLBACK;");
    expect(failReleased).toBe(1);
  });

  it("되울림 비교 및 PG data 에 {$ts:...} 있어도 canonicalJson 만 수행", async () => {
    await seedControl({ n: 1, primary: "supabase", open: true, protocol: 1, switching: false, frozenAtUs: null, rehearsal: null });
    const split = { collection: "users", parent_path: "", id: "uTs" };
    const { canonicalJson } = await import("../../_core/db/codec.js");
    const { createHash } = await import("node:crypto");

    const pgData = { createdAt: { $ts: 1700000000000000 } };
    await pg.query("INSERT INTO fs.docs (collection, parent_path, id, path, data, create_us, update_us, ds_src_v) VALUES ('users', '', 'uTs', 'users/uTs', $1::jsonb, 1, 1, ROW(1,1)::ds.ver);", [JSON.stringify(pgData)]);

    const matchHash = createHash("sha256").update(canonicalJson(pgData)).digest("hex");
    const readMatch = { exists: true, data: pgData, createUs: 1, updateUs: 1, readTimeUs: 1, hash: matchHash };
    expect((await compareEcho(pg, { path: "users/uTs", split, readResult: readMatch })).result).toBe("echo_match");
    expect((await pg.query("SELECT * FROM ds.violations WHERE path = 'users/uTs';")).rows.length).toBe(0);

    const diffHash = createHash("sha256").update(canonicalJson({ createdAt: { $ts: 1700000000999999 } })).digest("hex");
    const readDiff = { exists: true, data: { createdAt: { $ts: 1700000000999999 } }, createUs: 1, updateUs: 1, readTimeUs: 1, hash: diffHash };
    expect((await compareEcho(pg, { path: "users/uTs", split, readResult: readDiff })).result).toBe("echo_mismatch");
    expect(Number((await pg.query<{ count: string }>("SELECT count FROM ds.violations WHERE path = 'users/uTs';")).rows[0]?.count)).toBe(1);
  });
});

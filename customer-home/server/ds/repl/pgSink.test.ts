import { describe, it, expect, beforeEach, afterEach } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import {
  applyToPg, compareEcho, readControl,
  ReplControlError, ReplStateChangedError,
} from "./pgSink.js";
import { generateFsSchema } from "../../../scripts/db/gen-fs-schema.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPL_SQL = fs.readFileSync(path.join(__dirname, "repl.sql"), "utf8");

describe("ds.repl.pgSink (단위)", () => {
  let pg: PGlite;
  const queries: string[] = [];

  const loggingPg = {
    async query<R = unknown>(text: string, values?: readonly unknown[]) {
      queries.push(text);
      return (await pg.query(text, values as unknown[])) as { rows: R[]; rowCount?: number | null };
    },
  };

  const seedControl = async (ctrl: unknown) => {
    await pg.query("INSERT INTO fs.meta (key, value) VALUES ('control', $1::jsonb) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;", [JSON.stringify(ctrl)]);
  };

  beforeEach(async () => {
    queries.length = 0;
    pg = new PGlite();
  });

  afterEach(async () => {
    await pg.close();
  });

  it("DDL 순서: fs.docs 없이 repl.sql 적용 시 예외, 정상 순서 적용 및 멱등성", async () => {
    await expect(pg.exec(REPL_SQL)).rejects.toThrow(/fs\.docs 없음/);
    await pg.exec(generateFsSchema());
    await pg.exec(REPL_SQL);
    await pg.exec(REPL_SQL); // 멱등성
  });

  it("제어 행 누락/오류 시 예외 및 롤백", async () => {
    await pg.exec(generateFsSchema());
    await pg.exec(REPL_SQL);
    const split = { collection: "users", parent_path: "", id: "u1" };
    const read = { exists: true, data: { a: 1 }, createUs: 1, updateUs: 1, readTimeUs: 1, hash: "h1" };
    await expect(applyToPg(pg, { path: "users/u1", split, readResult: read, controlBefore: { n: 1, primary: "firestore" } })).rejects.toThrow(ReplControlError);

    await seedControl({ n: 1, primary: "firestore", open: true, protocol: 2, switching: false, frozenAtUs: null, rehearsal: null });
    await expect(applyToPg(pg, { path: "users/u1", split, readResult: read, controlBefore: { n: 1, primary: "firestore" } })).rejects.toThrow(ReplControlError);

    // open=false, switching=true, rehearsal 있음이어도 primary=firestore 면 진행
    await seedControl({ n: 1, primary: "firestore", open: false, protocol: 1, switching: true, frozenAtUs: 100, rehearsal: { token: "REH-20261022T0600KST", roundTripId: "rt1", startedAtUs: 1, deadlineUs: 10, phase: "to_s" } });
    const res = await applyToPg(pg, { path: "users/u1", split, readResult: read, controlBefore: { n: 1, primary: "firestore" } });
    expect(res.result).toBe("applied_live");
  });

  it("primary/n 고정 확인 및 lock/replicator 검증", async () => {
    await pg.exec(generateFsSchema());
    await pg.exec(REPL_SQL);
    await seedControl({ n: 1, primary: "firestore", open: true, protocol: 1, switching: false, frozenAtUs: null, rehearsal: null });
    const split = { collection: "users", parent_path: "", id: "u1" };
    const read = { exists: true, data: { a: 1 }, createUs: 1, updateUs: 1, readTimeUs: 1, hash: "h1" };

    // n 또는 primary 불일치 시 ReplStateChangedError
    await expect(applyToPg(pg, { path: "users/u1", split, readResult: read, controlBefore: { n: 2, primary: "firestore" } })).rejects.toThrow(ReplStateChangedError);

    // Advisory lock 및 ds.replicator 검증
    await applyToPg(loggingPg, { path: "users/u1", split, readResult: read, controlBefore: { n: 1, primary: "firestore" } });
    const beginIdx = queries.findIndex((q) => q.includes("BEGIN"));
    expect(queries[beginIdx + 1]).toContain("pg_advisory_xact_lock(hashtext(");
    expect(queries.some((q) => q.includes("FOR SHARE"))).toBe(false);
    const repCheck = await pg.query<{ val: string | null }>("SELECT current_setting('ds.replicator', true) AS val;");
    expect(repCheck.rows[0]?.val).not.toBe("on");
  });

  it("apply 존재, 삭제(툼스톤), 재생성, stale, tie 동작 검증", async () => {
    await pg.exec(generateFsSchema());
    await pg.exec(REPL_SQL);
    await seedControl({ n: 1, primary: "firestore", open: true, protocol: 1, switching: false, frozenAtUs: null, rehearsal: null });
    const split = { collection: "users", parent_path: "", id: "u1" };
    const alerts: unknown[] = [];
    const alert = (e: unknown) => alerts.push(e);

    // 1. apply 존재
    const r1 = { exists: true, data: { v: 1 }, createUs: 10, updateUs: 100, readTimeUs: 100, hash: "h1" };
    const a1 = await applyToPg(pg, { path: "users/u1", split, readResult: r1, controlBefore: { n: 1, primary: "firestore" }, alert });
    expect(a1.result).toBe("applied_live");
    const d1 = await pg.query<{ path: string; ds_src_v: string }>("SELECT path, ds_src_v FROM fs.docs WHERE path = 'users/u1';");
    expect(d1.rows[0]?.ds_src_v).toBe("(1,100)");

    // 2. apply 삭제 (행 삭제 + 툼스톤)
    const rDel = { exists: false, readTimeUs: 200, hash: "" };
    const aDel = await applyToPg(pg, { path: "users/u1", split, readResult: rDel, controlBefore: { n: 1, primary: "firestore" }, alert });
    expect(aDel.result).toBe("applied_delete");
    const dDel = await pg.query("SELECT * FROM fs.docs WHERE path = 'users/u1';");
    expect(dDel.rows.length).toBe(0);
    const tomb = await pg.query<{ fwd_v: string }>("SELECT fwd_v FROM ds.tombstones WHERE path = 'users/u1';");
    expect(tomb.rows[0]?.fwd_v).toBe("(1,200)");

    // 3. stale (삭제보다 작은 쓰기)
    const rStale = { exists: true, data: { v: 0 }, createUs: 10, updateUs: 150, readTimeUs: 150, hash: "h0" };
    const aStale = await applyToPg(pg, { path: "users/u1", split, readResult: rStale, controlBefore: { n: 1, primary: "firestore" }, alert });
    expect(aStale.result).toBe("stale");

    // 4. 재생성 (툼스톤보다 큰 쓰기)
    const rReborn = { exists: true, data: { v: 2 }, createUs: 10, updateUs: 300, readTimeUs: 300, hash: "h2" };
    const aReborn = await applyToPg(pg, { path: "users/u1", split, readResult: rReborn, controlBefore: { n: 1, primary: "firestore" }, alert });
    expect(aReborn.result).toBe("applied_live");

    // 5. tie (같은 버전 다른 해시)
    const rTie = { exists: true, data: { v: 99 }, createUs: 10, updateUs: 300, readTimeUs: 300, hash: "h_diff" };
    const aTie = await applyToPg(pg, { path: "users/u1", split, readResult: rTie, controlBefore: { n: 1, primary: "firestore" }, alert });
    expect(aTie.result).toBe("tie");
    const conf = await pg.query("SELECT * FROM ds.conflicts WHERE path = 'users/u1';");
    expect(conf.rows.length).toBe(1);
    expect(alerts.length).toBe(1);
  });

  it("보정 D: ds_src_v 가 NULL 인 기존 행 판정", async () => {
    await pg.exec(generateFsSchema());
    await pg.exec(REPL_SQL);
    await seedControl({ n: 1, primary: "firestore", open: true, protocol: 1, switching: false, frozenAtUs: null, rehearsal: null });
    await pg.query("INSERT INTO fs.docs (collection, parent_path, id, path, data, create_us, update_us) VALUES ('users', '', 'uNull', 'users/uNull', '{}'::jsonb, 0, 0);");
    const split = { collection: "users", parent_path: "", id: "uNull" };
    const r1 = { exists: true, data: { k: 1 }, createUs: 5, updateUs: 5, readTimeUs: 5, hash: "h5" };
    const a1 = await applyToPg(pg, { path: "users/uNull", split, readResult: r1, controlBefore: { n: 1, primary: "firestore" } });
    expect(a1.result).toBe("applied_live");

    // NULL 행 + 툼스톤 (2,9) + 이벤트 (1,5) -> 거부
    await pg.query("INSERT INTO fs.docs (collection, parent_path, id, path, data, create_us, update_us) VALUES ('users', '', 'uTomb', 'users/uTomb', '{}'::jsonb, 0, 0);");
    await pg.query("INSERT INTO ds.tombstones (path, fwd_v) VALUES ('users/uTomb', ROW(2, 9)::ds.ver);");
    const a2 = await applyToPg(pg, { path: "users/uTomb", split: { collection: "users", parent_path: "", id: "uTomb" }, readResult: r1, controlBefore: { n: 1, primary: "firestore" } });
    expect(a2.result).toBe("stale");
  });

  it("되울림 비교 (primary=supabase) 검증", async () => {
    await pg.exec(generateFsSchema());
    await pg.exec(REPL_SQL);
    await seedControl({ n: 1, primary: "supabase", open: true, protocol: 1, switching: false, frozenAtUs: null, rehearsal: null });
    const split = { collection: "users", parent_path: "", id: "u1" };
    const alerts: unknown[] = [];
    const alert = (e: unknown) => alerts.push(e);

    // PG 에 문서 삽입
    const { encodeDoc, canonicalJson } = await import("../../_core/db/codec.js");
    const { createHash } = await import("node:crypto");
    const dataObj = { name: "test" };
    const hash = createHash("sha256").update(canonicalJson(encodeDoc(dataObj))).digest("hex");
    await pg.query("INSERT INTO fs.docs (collection, parent_path, id, path, data, doc_hash, create_us, update_us, ds_src_v) VALUES ('users', '', 'u1', 'users/u1', $1::jsonb, 'wrong_hash', 1, 1, ROW(1,1)::ds.ver);", [JSON.stringify(dataObj)]);

    // 1. 해시 일치 -> echo_match
    const readMatch = { exists: true, data: dataObj, createUs: 1, updateUs: 1, readTimeUs: 1, hash };
    const m = await compareEcho(pg, { path: "users/u1", split, readResult: readMatch, alert });
    expect(m.result).toBe("echo_match");
    expect(alerts.length).toBe(0);

    // 2. 해시 불일치 -> echo_mismatch, 3회 호출 시 count=3, alert 3회
    const readDiff = { exists: true, data: { name: "diff" }, createUs: 1, updateUs: 1, readTimeUs: 1, hash: "hdiff" };
    await compareEcho(pg, { path: "users/u1", split, readResult: readDiff, alert });
    await compareEcho(pg, { path: "users/u1", split, readResult: readDiff, alert });
    const diffRes = await compareEcho(pg, { path: "users/u1", split, readResult: readDiff, alert });
    expect(diffRes.result).toBe("echo_mismatch");
    expect(alerts.length).toBe(3);
    const viol = await pg.query<{ count: string }>("SELECT count FROM ds.violations WHERE kind = 'ECHO_MISMATCH' AND path = 'users/u1';");
    expect(Number(viol.rows[0]?.count)).toBe(3);
  });
});

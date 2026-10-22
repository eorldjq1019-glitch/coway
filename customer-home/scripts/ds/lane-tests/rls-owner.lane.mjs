import { describe, it, expect, beforeAll, afterAll } from "vitest";
import pg from "pg";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { laneEnv } from "../lane/client.mjs";

// grants.sql 소유자 검사: 소유자의 내재 권한은 REVOKE 로 안 지워지므로 손님·내부 역할 소유 객체가 있으면 전체 취소.
// 적용 도중 시작해 적용 뒤 확정하는 동시 생성은 DS39(점검 시간 적용) 범위 — 여기서는 확정된 경우와 무정지만 본다.
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const appDir = path.resolve(__dirname, "../../..");
const read = (rel) => fs.readFileSync(path.join(appDir, rel), "utf8");

describe("ds.privacy.rlsOwner", () => {
  let client;
  const apply = () => client.query(read("server/ds/grants.sql"));
  const one = async (sql, params) => (await client.query(sql, params)).rows[0];

  beforeAll(async () => {
    const { pgDirectUrl } = laneEnv();
    const host = new URL(pgDirectUrl).hostname;
    if (host !== "127.0.0.1" && host !== "localhost") throw new Error("pgDirectUrl must be localhost");
    client = new pg.Client({ connectionString: pgDirectUrl });
    await client.connect();
    await client.query(read("docs/supabase_coway_schema.sql"));
    await client.query(read("server/ds/inbox.sql"));
    await client.query("SET ds.grants_target = 'lane'");
    await apply();
  });

  afterAll(async () => {
    if (!client) return;
    await client.query("DROP TABLE IF EXISTS ds.rg_escape").catch(() => {});
    await client.end().catch(() => {});
  });

  it("ds.privacy.rlsGuardOwner — 손님·내부 역할이 소유한 객체가 있으면 적용 실패(소유자 권한은 REVOKE 불가)", async () => {
    for (const [ddl, owner] of [["CREATE SEQUENCE ds.rg_own_s", "ds_replicator"], ["CREATE TABLE fs.rg_own_t (id int)", "ds_audit_ro"]]) {
      const [, kind, obj] = ddl.split(" ");
      await client.query(ddl);
      await client.query(`ALTER ${kind} ${obj} OWNER TO ${owner}`);
      try {
        await expect(apply()).rejects.toThrow(/소유함/);
      } finally {
        await client.query(`DROP ${kind} ${obj}`);
      }
    }
    await apply();
  });

  it("ds.privacy.rlsGuardRace — 적용 전에 손님 권한으로 만들어 확정한 객체는 적용을 전체 취소시킨다", async () => {
    await client.query("GRANT USAGE, CREATE ON SCHEMA ds TO authenticated"); // 적용 전 상태(손님 CREATE 열림)
    const c2 = new pg.Client({ connectionString: laneEnv().pgDirectUrl });
    await c2.connect();
    try {
      await c2.query("BEGIN");
      await c2.query("SET LOCAL ROLE authenticated");
      await c2.query("CREATE TABLE ds.rg_escape (id int)");
      await c2.query("COMMIT"); // 적용 전에 확정
    } finally {
      await c2.end();
    }
    await expect(apply()).rejects.toThrow(/소유함/); // 손님 소유 객체 → 전체 취소
    expect(await one("SELECT has_schema_privilege('authenticated', 'ds', 'CREATE') AS c")).toEqual({ c: true }); // 부분 적용 0
    await client.query("DROP TABLE ds.rg_escape");
    await apply();
    expect(await one("SELECT has_schema_privilege('authenticated', 'ds', 'CREATE') AS c")).toEqual({ c: false });
  });

  it("ds.privacy.rlsGuardOpenTx — 다른 세션이 트랜잭션을 열어 둬도 적용이 멈추지 않는다(회귀)", async () => {
    const c2 = new pg.Client({ connectionString: laneEnv().pgDirectUrl });
    await c2.connect();
    try {
      await c2.query("BEGIN");
      await c2.query("SELECT 1");
      await apply();
      await c2.query("ROLLBACK");
    } finally {
      await c2.end();
    }
  }, 30000);
});

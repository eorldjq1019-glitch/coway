import { describe, it, expect, beforeAll, afterAll } from "vitest";
import pg from "pg";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { laneEnv } from "../lane/client.mjs";

// grants.sql 3차: 운영 적용 차단·역할 상속 정리·임의 생성 역할의 기본 권한·내부 역할 최소 권한 행렬
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const appDir = path.resolve(__dirname, "../../..");
const read = (rel) => fs.readFileSync(path.join(appDir, rel), "utf8");
const SCHEMAS = ["public", "ds", "fs"];
const INTERNAL = ["ds_app", "ds_replicator", "ds_audit_ro"];

describe("ds.privacy.rlsGuard", () => {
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
    await apply(); // 손님·내부 역할을 만든다
  });

  afterAll(async () => {
    if (!client) return;
    await client.query("RESET ROLE").catch(() => {});
    await client.query("DROP TABLE IF EXISTS public.rg_probe").catch(() => {});
    await client.query("DROP OWNED BY rg_member, rg_deployer").catch(() => {});
    await client.query("DROP ROLE IF EXISTS rg_member, rg_deployer").catch(() => {});
    await client.end().catch(() => {});
  });

  it("ds.privacy.rlsGuardTarget — 레인 표식 없는 세션은 실패하고 아무것도 바꾸지 않는다", async () => {
    await client.query("CREATE TABLE IF NOT EXISTS public.rg_probe (id int)");
    await client.query("ALTER TABLE public.rg_probe DISABLE ROW LEVEL SECURITY");
    await client.query("GRANT SELECT ON public.rg_probe TO anon");
    await client.query("RESET ds.grants_target");
    try {
      await expect(apply()).rejects.toThrow(/레인 PG 전용/);
    } finally {
      await client.query("SET ds.grants_target = 'lane'");
    }
    const st = await one(
      "SELECT relrowsecurity AS rls, has_table_privilege('anon', 'public.rg_probe', 'SELECT') AS anon_sel FROM pg_class WHERE oid = 'public.rg_probe'::regclass"
    );
    expect(st).toEqual({ rls: false, anon_sel: true }); // 부분 적용 0
    // 표식을 위조해도 DB 이름이 ds_lane 이 아니면(운영 Supabase 는 postgres) 거부
    const other = new URL(laneEnv().pgDirectUrl);
    other.pathname = "/postgres";
    const c2 = new pg.Client({ connectionString: other.toString() });
    await c2.connect();
    try {
      await c2.query("SET ds.grants_target = 'lane'");
      await expect(c2.query(read("server/ds/grants.sql"))).rejects.toThrow(/레인 PG 전용/);
    } finally {
      await c2.end();
    }
    await apply();
    expect(await one("SELECT has_table_privilege('anon', 'public.rg_probe', 'SELECT') AS s")).toEqual({ s: false });
  });

  it("ds.privacy.rlsGuardOwner — 손님·내부 역할이 소유한 객체가 있으면 적용 실패(소유자 권한은 REVOKE 불가)", async () => {
    for (const [ddl, owner] of [["CREATE SEQUENCE ds.rg_own_s", "ds_replicator"], ["CREATE TABLE fs.rg_own_t (id int)", "ds_audit_ro"]]) {
      const obj = ddl.split(" ")[2];
      await client.query(ddl);
      await client.query(`ALTER ${ddl.split(" ")[1]} ${obj} OWNER TO ${owner}`);
      try {
        await expect(apply()).rejects.toThrow(/소유함/);
      } finally {
        await client.query(`DROP ${ddl.split(" ")[1]} ${obj}`);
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
      await c2.query("CREATE TABLE ds.rg_escape (id int)"); // 미확정으로 멈춤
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

  it("ds.privacy.rlsGuardMembership — 상속으로 들어온 쓰기(손님·감사 역할이 ds_app 구성원)를 회수한다", async () => {
    await client.query("GRANT ds_app TO authenticated");
    await client.query("GRANT ds_app TO ds_audit_ro");
    await client.query("GRANT ds_replicator TO anon");
    const pre = await one("SELECT has_table_privilege('authenticated', 'ds.inbox', 'INSERT') AS w");
    expect(pre.w).toBe(true); // 대조군
    await apply();
    const w = await one(
      `SELECT has_table_privilege('authenticated', 'ds.inbox', 'INSERT') AS auth_w,
              has_table_privilege('anon', 'public.public_snapshots', 'DELETE') AS anon_w,
              has_table_privilege('ds_audit_ro', 'ds.inbox', 'UPDATE') AS ro_w`
    );
    expect(w).toEqual({ auth_w: false, anon_w: false, ro_w: false });
    const left = await client.query(
      `SELECT r.rolname, u.rolname AS member FROM pg_auth_members am JOIN pg_roles r ON r.oid = am.roleid JOIN pg_roles u ON u.oid = am.member
       WHERE u.rolname = ANY($1) OR r.rolname = ANY($2)`,
      [["anon", "authenticated", ...INTERNAL], INTERNAL]
    );
    expect(left.rows).toEqual([]);
  });

  it("ds.privacy.rlsGuardCreators — 목록에 없는 생성 역할·그 상속 구성원이 세 스키마에 만든 표·시퀀스·함수도 손님 0", async () => {
    await client.query("DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='rg_deployer') THEN CREATE ROLE rg_deployer NOLOGIN; END IF;" +
      " IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='rg_member') THEN CREATE ROLE rg_member NOLOGIN; END IF; END $$;");
    await client.query("GRANT USAGE, CREATE ON SCHEMA public, ds, fs TO rg_deployer");
    await client.query("GRANT rg_deployer TO rg_member"); // INHERIT — rg_member 는 자기 이름으로 만든다
    await apply();
    for (const [who, tag] of [["rg_deployer", "d"], ["rg_member", "m"]]) {
      await client.query(`SET ROLE ${who}`);
      try {
        for (const s of SCHEMAS) {
          await client.query(`CREATE TABLE ${s}.rg_t_${tag} (id int)`);
          await client.query(`CREATE SEQUENCE ${s}.rg_s_${tag}`);
          await client.query(`CREATE FUNCTION ${s}.rg_f_${tag}() RETURNS int LANGUAGE sql AS 'SELECT 1'`);
        }
      } finally {
        await client.query("RESET ROLE");
      }
      for (const s of SCHEMAS) {
        const p = await one(
          `SELECT has_table_privilege('anon', $1, 'SELECT') OR has_table_privilege('authenticated', $1, 'INSERT') AS guest_t,
                  has_sequence_privilege('anon', $2, 'USAGE') OR has_sequence_privilege('authenticated', $2, 'SELECT') AS guest_s,
                  has_function_privilege('anon', $3, 'EXECUTE') AS guest_f,
                  EXISTS (SELECT 1 FROM pg_proc p, aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
                          WHERE p.oid = $3::regprocedure AND a.grantee = 0) AS public_f,
                  has_table_privilege('ds_app', $1, 'INSERT') AND has_table_privilege('ds_replicator', $1, 'DELETE') AS writers,
                  has_table_privilege('ds_audit_ro', $1, 'SELECT') AND NOT has_table_privilege('ds_audit_ro', $1, 'INSERT') AS audit_ro`,
          [`${s}.rg_t_${tag}`, `${s}.rg_s_${tag}`, `${s}.rg_f_${tag}()`]
        );
        expect({ who, s, ...p }).toEqual({ who, s, guest_t: false, guest_s: false, guest_f: false, public_f: false, writers: true, audit_ro: true });
      }
    }
  });

  it("ds.privacy.rlsGuardMatrix — 내부 역할 최소 권한·손님 ACL 전수(표·시퀀스·함수·스키마)", async () => {
    await client.query("GRANT USAGE ON SCHEMA ds TO authenticated");
    await client.query("GRANT EXECUTE ON FUNCTION public.rg_f_d() TO authenticated");
    await client.query("GRANT USAGE ON SEQUENCE fs.rg_s_d TO anon");
    await client.query("GRANT CREATE ON SCHEMA ds TO ds_replicator");
    await client.query("GRANT UPDATE ON SEQUENCE fs.rg_s_d TO ds_replicator");
    await client.query("GRANT TRIGGER, REFERENCES ON ds.inbox TO ds_app, ds_audit_ro");
    // 전역 기본 ACL 로 손님에게 주는 경로 — 스키마별 REVOKE 로는 안 닫힌다
    await client.query("ALTER DEFAULT PRIVILEGES FOR ROLE rg_deployer GRANT SELECT ON TABLES TO anon");
    await client.query("ALTER DEFAULT PRIVILEGES FOR ROLE rg_deployer GRANT USAGE ON SEQUENCES TO authenticated");
    await apply();
    await client.query("SET ROLE rg_deployer");
    try {
      await client.query("CREATE TABLE public.rg_t_g (id int)");
      await client.query("CREATE SEQUENCE ds.rg_s_g");
    } finally {
      await client.query("RESET ROLE");
    }
    expect(await one(
      "SELECT has_table_privilege('anon', 'public.rg_t_g', 'SELECT') AS t, has_sequence_privilege('authenticated', 'ds.rg_s_g', 'USAGE') AS s"
    )).toEqual({ t: false, s: false });
    expect(await one(
      `SELECT has_sequence_privilege('ds_replicator', 'fs.rg_s_d', 'UPDATE') AS seq_upd,
              has_sequence_privilege('ds_replicator', 'fs.rg_s_d', 'USAGE') AS seq_use,
              has_table_privilege('ds_app', 'ds.inbox', 'TRIGGER') OR has_table_privilege('ds_app', 'ds.inbox', 'REFERENCES') AS app_extra,
              has_table_privilege('ds_audit_ro', 'ds.inbox', 'TRIGGER') OR has_table_privilege('ds_audit_ro', 'ds.inbox', 'TRUNCATE') AS ro_extra,
              has_table_privilege('ds_replicator', 'ds.inbox', 'TRUNCATE') AS repl_trunc`
    )).toEqual({ seq_upd: false, seq_use: true, app_extra: false, ro_extra: false, repl_trunc: true });
    const guestAcl = await client.query(
      `SELECT cl.relname AS obj FROM pg_class cl JOIN pg_namespace n ON n.oid = cl.relnamespace, aclexplode(cl.relacl) a
         WHERE n.nspname = ANY($1) AND (a.grantee = 0 OR pg_get_userbyid(a.grantee) IN ('anon','authenticated'))
       UNION ALL SELECT p.proname FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace, aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
         WHERE n.nspname = ANY($1) AND (a.grantee = 0 OR pg_get_userbyid(a.grantee) IN ('anon','authenticated'))
       UNION ALL SELECT n.nspname FROM pg_namespace n, aclexplode(coalesce(n.nspacl, acldefault('n', n.nspowner))) a
         WHERE n.nspname = ANY($1) AND (a.grantee = 0 OR pg_get_userbyid(a.grantee) IN ('anon','authenticated'))`,
      [SCHEMAS]
    );
    expect(guestAcl.rows).toEqual([]);
    for (const r of INTERNAL) {
      for (const s of SCHEMAS) {
        expect({ r, s, create: (await one("SELECT has_schema_privilege($1, $2, 'CREATE') AS c", [r, s])).c }).toEqual({ r, s, create: false });
      }
      const attrs = await one("SELECT rolsuper, rolcreaterole, rolcreatedb, rolreplication, rolbypassrls FROM pg_roles WHERE rolname = $1", [r]);
      expect({ r, ...attrs }).toEqual({ r, rolsuper: false, rolcreaterole: false, rolcreatedb: false, rolreplication: false, rolbypassrls: true });
      const t = await one(
        `SELECT has_table_privilege($1, 'ds.inbox', 'SELECT') AS sel, has_table_privilege($1, 'ds.inbox', 'INSERT') AS ins,
                has_table_privilege($1, 'ds.inbox', 'UPDATE') AS upd, has_table_privilege($1, 'ds.inbox', 'DELETE') AS del`,
        [r]
      );
      const writer = r !== "ds_audit_ro";
      expect({ r, ...t }).toEqual({ r, sel: true, ins: writer, upd: writer, del: writer });
    }
  });
});

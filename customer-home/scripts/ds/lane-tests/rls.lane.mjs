import { describe, it, expect, beforeAll, afterAll } from "vitest";
import pg from "pg";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { laneEnv } from "../lane/client.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const appDir = path.resolve(__dirname, "../../..");
const read = (rel) => fs.readFileSync(path.join(appDir, rel), "utf8");
const SCHEMAS = "('public','ds','fs')";

// 손님 역할로 실행했을 때 권한 오류(42501)인지 — 행 0개로 넘어가는 것도 실패로 본다.
async function expectDenied(client, role, sql) {
  await client.query(`SET ROLE ${role}`);
  try {
    await expect(client.query(sql)).rejects.toMatchObject({ code: "42501" });
  } finally {
    await client.query("RESET ROLE");
  }
}

describe("ds.privacy.rls", () => {
  let client;
  let owner;

  beforeAll(async () => {
    const { pgDirectUrl } = laneEnv();
    const host = new URL(pgDirectUrl).hostname;
    if (host !== "127.0.0.1" && host !== "localhost") throw new Error("pgDirectUrl must be localhost");
    client = new pg.Client({ connectionString: pgDirectUrl });
    await client.connect();
    owner = (await client.query("SELECT current_user AS u")).rows[0].u;
    await client.query("SET ds.grants_target = 'lane'"); // grants.sql 안전장치 — 레인 세션에서만 연다
    await client.query(read("docs/supabase_coway_schema.sql"));
    await client.query(read("server/ds/inbox.sql"));
    if (fs.existsSync(path.join(appDir, "server/ds/replay.sql"))) await client.query(read("server/ds/replay.sql"));
    // 다른 소유자(마이그레이션 역할)가 적용 뒤에 객체를 만드는 경우를 재현하려고 미리 만든다.
    await client.query("DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='ds_migrator') THEN CREATE ROLE ds_migrator NOLOGIN; END IF; END $$;");
  });

  afterAll(async () => {
    if (!client) return;
    await client.query("RESET ROLE").catch(() => {});
    await client.query("DROP TABLE IF EXISTS public.rls_after").catch(() => {});
    await client.query("DROP FUNCTION IF EXISTS public.rls_ping()").catch(() => {});
    await client.query("DROP TABLE IF EXISTS public.rls_rogue").catch(() => {});
    await client.query("DROP FUNCTION IF EXISTS public.rls_rogue_fn()").catch(() => {});
    await client.query("DELETE FROM public.public_snapshots WHERE key LIKE 'rls-lane-%'").catch(() => {});
    await client.end().catch(() => {});
  });

  it("ds.privacy.rlsDenyAnon — Supabase 기본값처럼 열려 있던 손님·PUBLIC 권한을 grants.sql 이 닫는다", async () => {
    // Supabase 는 새 표에 anon·authenticated 권한을, PostgreSQL 은 PUBLIC 에 스키마·함수 권한을 기본으로 준다 — 그 상태를 재현.
    await client.query(
      "DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='anon') THEN CREATE ROLE anon NOLOGIN; END IF;" +
        " IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF; END $$;"
    );
    await client.query("GRANT USAGE, CREATE ON SCHEMA public, ds, fs TO PUBLIC, anon, authenticated");
    await client.query("GRANT ALL ON ALL TABLES IN SCHEMA public, ds, fs TO anon, authenticated");
    await client.query("GRANT ALL ON ALL TABLES IN SCHEMA public TO ds_migrator");
    // 다른 소유자(rogue_owner)가 자기 표에 제3 역할(rogue_writer)로 쓰기 권한을 준 상태 — 실행자와 무관한 ACL
    await client.query(
      "DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='rogue_owner') THEN CREATE ROLE rogue_owner NOLOGIN; END IF;" +
        " IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='rogue_writer') THEN CREATE ROLE rogue_writer NOLOGIN; END IF; END $$;"
    );
    await client.query("GRANT CREATE ON SCHEMA public TO rogue_owner");
    await client.query("SET ROLE rogue_owner");
    try {
      await client.query("CREATE TABLE IF NOT EXISTS public.rls_rogue (id int)");
      await client.query("GRANT INSERT, DELETE ON public.rls_rogue TO rogue_writer");
      await client.query("CREATE OR REPLACE FUNCTION public.rls_rogue_fn() RETURNS int LANGUAGE sql AS 'SELECT 1'");
    } finally {
      await client.query("RESET ROLE");
    }
    await client.query("REVOKE CREATE ON SCHEMA public FROM rogue_owner");
    await client.query("SET ROLE anon");
    const before = await client.query("SELECT count(*)::int AS n FROM public.public_snapshots");
    await client.query("RESET ROLE");
    expect(before.rows.length).toBe(1); // 대조군: 적용 전에는 손님 역할이 읽을 수 있다

    const grants = read("server/ds/grants.sql");
    await client.query(grants);
    await client.query(grants); // 멱등 — 두 번째 적용도 오류 0

    for (const role of ["anon", "authenticated"]) {
      await expectDenied(client, role, "SELECT 1 FROM public.consultation_leads LIMIT 1");
      await expectDenied(client, role, "SELECT 1 FROM public.public_snapshots LIMIT 1");
      await expectDenied(client, role, "SELECT 1 FROM ds.inbox LIMIT 1");
      await expectDenied(client, role, "SELECT 1 FROM fs.meta LIMIT 1");
    }
    const pub = await client.query(
      `SELECT n.nspname FROM pg_namespace n, aclexplode(coalesce(n.nspacl, acldefault('n', n.nspowner))) a
       WHERE n.nspname IN ${SCHEMAS} AND a.grantee = 0`
    );
    expect(pub.rows).toEqual([]); // PUBLIC 의 스키마 USAGE·CREATE 없음
    const migratorWrite = await client.query(
      "SELECT has_table_privilege('ds_migrator', 'public.public_snapshots', 'INSERT') AS w"
    );
    expect(migratorWrite.rows[0].w).toBe(false); // 허용 목록 밖 역할의 쓰기 회수
    const rogue = await client.query(
      `SELECT has_table_privilege('rogue_writer', 'public.rls_rogue', 'INSERT') AS ins,
              has_table_privilege('rogue_writer', 'public.rls_rogue', 'DELETE') AS del,
              has_function_privilege('anon', 'public.rls_rogue_fn()', 'EXECUTE') AS anon_exec`
    );
    expect(rogue.rows[0]).toEqual({ ins: false, del: false, anon_exec: false }); // 다른 소유자가 준 쓰기·PUBLIC 실행도 회수
  });

  it("ds.privacy.rlsDefaults — 적용 뒤 다른 소유자가 만든 표·함수도 손님은 못 쓰고 내부 역할은 쓴다", async () => {
    await client.query("GRANT CREATE ON SCHEMA public TO ds_migrator");
    await client.query("SET ROLE ds_migrator");
    try {
      await client.query("CREATE TABLE public.rls_after (id int)");
      await client.query("CREATE FUNCTION public.rls_ping() RETURNS int LANGUAGE sql AS 'SELECT 1'");
    } finally {
      await client.query("RESET ROLE");
    }
    const acl = await client.query(
      `SELECT has_table_privilege('anon', 'public.rls_after', 'SELECT') AS anon_sel,
              has_table_privilege('authenticated', 'public.rls_after', 'INSERT') AS auth_ins,
              has_function_privilege('anon', 'public.rls_ping()', 'EXECUTE') AS anon_exec,
              has_table_privilege('ds_app', 'public.rls_after', 'INSERT') AS app_ins,
              has_table_privilege('ds_audit_ro', 'public.rls_after', 'SELECT') AS ro_sel,
              has_table_privilege('ds_audit_ro', 'public.rls_after', 'INSERT') AS ro_ins`
    );
    expect(acl.rows[0]).toEqual({ anon_sel: false, auth_ins: false, anon_exec: false, app_ins: true, ro_sel: true, ro_ins: false });
    await client.query("REVOKE CREATE ON SCHEMA public FROM ds_migrator");
  });

  it("ds.privacy.rlsRoles — RLS 켜짐·정책 0 에서 ds_app 은 BYPASSRLS 로 쓰고 읽는다, ds_audit_ro 는 읽기만", async () => {
    await client.query("SET ROLE ds_app");
    await client.query("INSERT INTO public.public_snapshots (key, payload, payload_hash) VALUES ('rls-lane-1', '{}'::jsonb, 'h')");
    const seen = await client.query("SELECT key FROM public.public_snapshots WHERE key = 'rls-lane-1'");
    await client.query("RESET ROLE");
    expect(seen.rows.length).toBe(1);

    await client.query("SET ROLE ds_audit_ro");
    try {
      const r = await client.query("SELECT key FROM public.public_snapshots WHERE key = 'rls-lane-1'");
      expect(r.rows.length).toBe(1);
      for (const sql of [
        "INSERT INTO public.public_snapshots (key, payload, payload_hash) VALUES ('rls-lane-2', '{}'::jsonb, 'h')",
        "UPDATE public.public_snapshots SET payload_hash = 'x' WHERE key = 'rls-lane-1'",
        "DELETE FROM public.public_snapshots WHERE key = 'rls-lane-1'",
        "TRUNCATE public.public_snapshots",
      ]) {
        await expect(client.query(sql)).rejects.toMatchObject({ code: "42501" });
      }
    } finally {
      await client.query("RESET ROLE");
    }
  });

  it("ds.privacy.rlsGrantAudit — 쓰기 권한·RLS·정책·역할 속성을 허용 목록으로 전수 감사", async () => {
    // 적용 뒤 새 표(rls_after)는 RLS 가 꺼진 채 생긴다 — 운영 절차(마이그레이션 뒤 재적용)를 그대로 재현한다.
    const before = await client.query(
      "SELECT relrowsecurity FROM pg_class WHERE oid = 'public.rls_after'::regclass"
    );
    expect(before.rows[0].relrowsecurity).toBe(false);
    await client.query(read("server/ds/grants.sql"));
    // 실제 ACL 전수(aclexplode) — 쓰기는 소유자·ds_app·ds_replicator 만, PUBLIC(grantee 0)은 표·시퀀스·함수 어디에도 없음
    const stray = await client.query(
      `SELECT cl.relname, a.grantee::regrole::text AS who, a.privilege_type FROM pg_class cl
       JOIN pg_namespace n ON n.oid = cl.relnamespace, aclexplode(cl.relacl) a
       WHERE n.nspname IN ${SCHEMAS} AND a.privilege_type IN ('INSERT','UPDATE','DELETE','TRUNCATE')
         AND a.grantee <> cl.relowner AND (a.grantee = 0 OR pg_get_userbyid(a.grantee) NOT IN ('ds_app','ds_replicator'))`
    );
    expect(stray.rows).toEqual([]);
    const publicAcl = await client.query(
      `SELECT cl.relname AS obj FROM pg_class cl JOIN pg_namespace n ON n.oid = cl.relnamespace, aclexplode(cl.relacl) a
         WHERE n.nspname IN ${SCHEMAS} AND a.grantee = 0
       UNION ALL
       SELECT p.proname FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace,
              aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
         WHERE n.nspname IN ${SCHEMAS} AND a.grantee = 0`
    );
    expect(publicAcl.rows).toEqual([]);
    const noRls = await client.query(
      `SELECT n.nspname, c.relname FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
       WHERE n.nspname IN ${SCHEMAS} AND c.relkind IN ('r','p') AND NOT c.relrowsecurity`
    );
    expect(noRls.rows).toEqual([]);
    const policies = await client.query(`SELECT policyname FROM pg_policies WHERE schemaname IN ${SCHEMAS}`);
    expect(policies.rows).toEqual([]); // SPEC: RLS on·정책 0
    const powerful = await client.query("SELECT rolname FROM pg_roles WHERE rolsuper OR rolbypassrls ORDER BY rolname");
    const allowed = new Set([owner, "ds_app", "ds_replicator", "ds_audit_ro"]);
    expect(powerful.rows.map((r) => r.rolname).filter((n) => !allowed.has(n))).toEqual([]);
    const dsAttrs = await client.query(
      "SELECT rolname, rolsuper, rolcreaterole, rolcreatedb FROM pg_roles WHERE rolname IN ('ds_app','ds_replicator','ds_audit_ro')"
    );
    expect(dsAttrs.rows.every((r) => !r.rolsuper && !r.rolcreaterole && !r.rolcreatedb)).toBe(true);
  });
});

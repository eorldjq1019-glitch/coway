-- 운영 적용 금지 — DS39 (레인 PG 에서만 적용·검증). SPEC_v5 §2-2 76줄·§11 239줄.
-- 안전장치: 세션에 SET ds.grants_target = 'lane' 이 없으면 아무것도 바꾸지 않고 실패한다. 파일 전체가 DO 블록 하나라
--   psql -f 로 실행해도 앞부분만 적용되는 일이 없다.
-- 운영 선행조건: DS5B1·DS5B2 로 앱의 service_role 사용처 0 + 접속 역할 구조 확정(DS39) + 실행 역할이 CREATEROLE·BYPASSRLS 부여 가능.
-- 결과(여러 번 적용해도 같은 상태로 수렴):
--   · 관리 스키마(public·ds·fs)에서 손님 역할(anon·authenticated)과 PUBLIC 은 아무 권한도 없다(스키마 사용·표·시퀀스·함수).
--   · 쓰기(INSERT·UPDATE·DELETE·TRUNCATE)는 ds_app·ds_replicator 만, ds_audit_ro 는 SELECT 만, 그 밖 역할의 쓰기는 회수(소유자 제외).
--   · RLS 는 모든 표에서 켜고 정책은 0 — 내부 역할 셋은 BYPASSRLS 로 읽고 쓴다(Supabase service_role 과 같은 방식).
--   · 역할 구성원: 손님·내부 역할은 다른 역할의 구성원이 아니고, 내부 역할의 구성원도 0(PG16+ 의 관리 전용 부여[상속·SET 없음]만 남김)
--     — 상속으로 권한이 새지 않게. 로그인 구조(DS39)를 정할 때 이 규칙을 같이 고친다.
--   · 생성 역할: 관리 스키마에 CREATE 할 수 있는 모든 역할(소유자·superuser·직접 부여·상속 포함)을 실제 권한으로 찾아
--     그 역할들이 앞으로 만드는 객체에 같은 기본 권한을 건다. 하나라도 현재 역할이 설정할 수 없으면 실패한다.
-- 운영 절차: 새 표를 만드는 마이그레이션 뒤에는 이 파일을 다시 적용한다 — PostgreSQL 에는 'RLS 기본 켜짐' 이 없어서
--   새 표의 RLS 는 재적용으로만 켜진다(그 사이에도 손님 권한은 위 기본 권한으로 막혀 있다). 매일 감사는 DS36.

DO $$
DECLARE
  s text; t record; g record; c text; m record;
  schemas text[] := ARRAY['public', 'ds', 'fs'];
  guests text := 'PUBLIC, anon, authenticated';
  internal text[] := ARRAY['ds_app', 'ds_replicator', 'ds_audit_ro'];
  watched text[] := ARRAY['anon', 'authenticated', 'ds_app', 'ds_replicator', 'ds_audit_ro'];
  creators text[] := ARRAY[]::text[];
  member_sql text;
BEGIN
  -- 세션 표식은 접속자가 위조할 수 있으므로 서버가 정하는 값(DB 이름 ds_lane·루프백 주소)도 함께 본다.
  -- Supabase 운영 DB 는 이름이 postgres 이고 외부 주소로 접속하므로 표식을 위조해도 여기서 멈춘다.
  IF current_setting('ds.grants_target', true) IS DISTINCT FROM 'lane'
     OR current_database() <> 'ds_lane'
     OR NOT coalesce(host(inet_server_addr()) IN ('127.0.0.1', '::1'), false) THEN
    RAISE EXCEPTION 'grants.sql: 레인 PG 전용(SET ds.grants_target = ''lane'' + DB ds_lane + 루프백 접속 필요) — 운영 적용은 DS39';
  END IF;

  FOREACH c IN ARRAY watched LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = c) THEN
      EXECUTE format('CREATE ROLE %I NOLOGIN', c);
    END IF;
  END LOOP;
  -- LOGIN 여부는 DS39 접속 구조가 정한다(여기서 건드리지 않음). 위험 속성은 매번 끈다.
  FOREACH c IN ARRAY internal LOOP
    EXECUTE format('ALTER ROLE %I NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION BYPASSRLS', c);
  END LOOP;
  CREATE SCHEMA IF NOT EXISTS ds;
  CREATE SCHEMA IF NOT EXISTS fs;

  -- 역할 구성원 정리: 감시 역할이 구성원인 부여 전부 + 내부 역할을 상속·SET 할 수 있는 부여 전부.
  -- PG16 미만에는 상속·SET 열이 없어서 내부 역할의 구성원은 전부 회수한다.
  member_sql := 'SELECT r.rolname AS rname, u.rolname AS mname, g.rolname AS gname FROM pg_auth_members am
      JOIN pg_roles r ON r.oid = am.roleid JOIN pg_roles u ON u.oid = am.member JOIN pg_roles g ON g.oid = am.grantor
      WHERE u.rolname = ANY($1) OR (r.rolname = ANY($2)'
    || CASE WHEN EXISTS (SELECT 1 FROM pg_attribute WHERE attrelid = 'pg_catalog.pg_auth_members'::regclass AND attname = 'inherit_option')
            THEN ' AND (am.inherit_option OR am.set_option))' ELSE ')' END;
  FOR m IN EXECUTE member_sql USING watched, internal LOOP
    EXECUTE format('REVOKE %I FROM %I GRANTED BY %I', m.rname, m.mname, m.gname);
  END LOOP;

  FOREACH s IN ARRAY schemas LOOP
    EXECUTE format('REVOKE ALL ON SCHEMA %I FROM %s', s, guests);
    EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA %I FROM %s', s, guests);
    EXECUTE format('REVOKE ALL ON ALL SEQUENCES IN SCHEMA %I FROM %s', s, guests);
    EXECUTE format('REVOKE ALL ON ALL FUNCTIONS IN SCHEMA %I FROM %s', s, guests);
    EXECUTE format('REVOKE CREATE ON SCHEMA %I FROM %s', s, array_to_string(internal, ', '));
  END LOOP;

  -- 생성 역할 = 손님 회수 뒤 관리 스키마 하나에라도 CREATE 가 있는 모든 역할 ∪ 나중에 CREATE 를 받을 알려진 마이그레이션 역할.
  -- 적용 뒤에 CREATE 를 새로 받은 역할은 재적용 전까지 기본 권한이 없다 — 운영 절차(마이그레이션 뒤 재적용)가 닫는다.
  FOR c IN SELECT DISTINCT r.rolname FROM pg_roles r, unnest(schemas) sn
           WHERE has_schema_privilege(r.oid, sn, 'CREATE')
              OR r.rolname IN (current_user, 'postgres', 'supabase_admin', 'ds_migrator') ORDER BY 1 LOOP
    IF c = ANY(watched) THEN
      RAISE EXCEPTION 'grants.sql: 손님·내부 역할 % 이 관리 스키마에 CREATE 권한을 가짐(상속 포함)', c;
    END IF;
    IF NOT pg_has_role(current_user, c, 'MEMBER') THEN
      RAISE EXCEPTION 'grants.sql: 생성 역할 % 의 기본 권한을 설정할 수 없음(현재 역할 % 이 구성원 아님)', c, current_user;
    END IF;
    creators := creators || c;
  END LOOP;

  FOREACH s IN ARRAY schemas LOOP
    -- 허용 목록 밖 역할의 쓰기 권한 회수(표 소유자 제외) — 실제 ACL(relacl)을 펼쳐 전수로. information_schema 뷰는
    -- 현재 역할과 무관한 grantor·grantee 권한을 빠뜨린다.
    FOR g IN SELECT DISTINCT cl.relname, a.grantee
             FROM pg_class cl JOIN pg_namespace n ON n.oid = cl.relnamespace,
                  aclexplode(cl.relacl) a
             WHERE n.nspname = s AND cl.relkind IN ('r', 'p', 'v', 'm', 'f')
               AND a.privilege_type IN ('INSERT', 'UPDATE', 'DELETE', 'TRUNCATE')
               AND a.grantee <> cl.relowner
               AND (a.grantee = 0 OR pg_get_userbyid(a.grantee) NOT IN ('ds_app', 'ds_replicator')) LOOP
      EXECUTE format('REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON %I.%I FROM %s', s, g.relname,
        CASE WHEN g.grantee = 0 THEN 'PUBLIC' ELSE quote_ident(pg_get_userbyid(g.grantee)) END);
    END LOOP;

    -- 내부 역할은 먼저 표·시퀀스 권한을 모두 회수한 뒤 정확히 필요한 것만 다시 준다(남는 TRIGGER·REFERENCES·시퀀스 UPDATE 0)
    EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA %I FROM ds_app, ds_replicator, ds_audit_ro', s);
    EXECUTE format('REVOKE ALL ON ALL SEQUENCES IN SCHEMA %I FROM ds_app, ds_replicator, ds_audit_ro', s);
    EXECUTE format('GRANT USAGE ON SCHEMA %I TO ds_app, ds_replicator, ds_audit_ro', s);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE, TRUNCATE ON ALL TABLES IN SCHEMA %I TO ds_app, ds_replicator', s);
    EXECUTE format('GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA %I TO ds_app, ds_replicator', s);
    EXECUTE format('GRANT SELECT ON ALL TABLES IN SCHEMA %I TO ds_audit_ro', s);

    FOREACH c IN ARRAY creators LOOP
      EXECUTE format('ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA %I REVOKE ALL ON TABLES FROM %s', c, s, guests);
      EXECUTE format('ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA %I REVOKE ALL ON SEQUENCES FROM %s', c, s, guests);
      EXECUTE format('ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA %I REVOKE ALL ON FUNCTIONS FROM %s', c, s, guests);
      EXECUTE format('ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA %I GRANT SELECT, INSERT, UPDATE, DELETE, TRUNCATE ON TABLES TO ds_app, ds_replicator', c, s);
      EXECUTE format('ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA %I GRANT USAGE, SELECT ON SEQUENCES TO ds_app, ds_replicator', c, s);
      EXECUTE format('ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA %I GRANT SELECT ON TABLES TO ds_audit_ro', c, s);
    END LOOP;

    -- RLS 켜기 + 정책 0 으로 수렴
    FOR t IN SELECT cl.relname FROM pg_class cl JOIN pg_namespace n ON n.oid = cl.relnamespace
             WHERE n.nspname = s AND cl.relkind IN ('r', 'p') LOOP
      EXECUTE format('ALTER TABLE %I.%I ENABLE ROW LEVEL SECURITY', s, t.relname);
    END LOOP;
    FOR t IN SELECT tablename, policyname FROM pg_policies WHERE schemaname = s LOOP
      EXECUTE format('DROP POLICY %I ON %I.%I', t.policyname, s, t.tablename);
    END LOOP;
  END LOOP;

  -- 함수 실행 기본값(PUBLIC EXECUTE)은 스키마 단위 기본 권한만으로는 남으므로 전역 기본값도 닫는다.
  FOREACH c IN ARRAY creators LOOP
    EXECUTE format('ALTER DEFAULT PRIVILEGES FOR ROLE %I REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC', c);
  END LOOP;
  -- 전역(스키마 없음)·관리 스키마의 기본 ACL 이 손님에게 주는 권한 회수 — 스키마별 REVOKE 는 전역 GRANT 를 상쇄하지 못한다.
  -- 생성 역할 여부와 무관하게 모든 역할의 기본 ACL 을 본다(나중에 CREATE 를 받으면 바로 새기 때문).
  FOR g IN SELECT DISTINCT pg_get_userbyid(d.defaclrole) AS owner_role, d.defaclnamespace AS nsp, d.defaclobjtype AS objtype,
                  CASE WHEN a.grantee = 0 THEN 'PUBLIC' ELSE quote_ident(pg_get_userbyid(a.grantee)) END AS who
           FROM pg_default_acl d, aclexplode(d.defaclacl) a
           WHERE (d.defaclnamespace = 0 OR d.defaclnamespace IN (SELECT oid FROM pg_namespace WHERE nspname = ANY(schemas)))
             AND (a.grantee = 0 OR pg_get_userbyid(a.grantee) IN ('anon', 'authenticated')) LOOP
    IF NOT pg_has_role(current_user, g.owner_role, 'MEMBER') THEN
      RAISE EXCEPTION 'grants.sql: 역할 % 의 기본 ACL(손님 부여)을 회수할 수 없음(현재 역할 % 이 구성원 아님)', g.owner_role, current_user;
    END IF;
    EXECUTE format('ALTER DEFAULT PRIVILEGES FOR ROLE %I %s REVOKE ALL ON %s FROM %s', g.owner_role,
      CASE WHEN g.nsp = 0 THEN '' ELSE format('IN SCHEMA %I', (SELECT nspname FROM pg_namespace WHERE oid = g.nsp)) END,
      CASE g.objtype WHEN 'r' THEN 'TABLES' WHEN 'S' THEN 'SEQUENCES' WHEN 'f' THEN 'FUNCTIONS' WHEN 'T' THEN 'TYPES' ELSE 'SCHEMAS' END,
      g.who);
  END LOOP;

  -- 자체 검증: REVOKE 는 다른 grantor 가 준 권한을 조용히 남길 수 있다 — 남아 있으면 실패로 끝낸다(트랜잭션 전체 취소).
  IF EXISTS (
    SELECT 1 FROM pg_class cl JOIN pg_namespace n ON n.oid = cl.relnamespace, aclexplode(cl.relacl) a
    WHERE n.nspname = ANY(schemas) AND a.privilege_type IN ('INSERT', 'UPDATE', 'DELETE', 'TRUNCATE')
      AND a.grantee <> cl.relowner AND (a.grantee = 0 OR pg_get_userbyid(a.grantee) NOT IN ('ds_app', 'ds_replicator'))
  ) THEN
    RAISE EXCEPTION 'grants.sql: 허용 목록 밖 쓰기 권한이 회수되지 않고 남음(다른 grantor 의 권한일 수 있음)';
  END IF;
  IF EXISTS (
    SELECT 1 FROM pg_class cl JOIN pg_namespace n ON n.oid = cl.relnamespace, aclexplode(cl.relacl) a
      WHERE n.nspname = ANY(schemas) AND (a.grantee = 0 OR pg_get_userbyid(a.grantee) IN ('anon', 'authenticated'))
    UNION ALL
    SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace, aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
      WHERE n.nspname = ANY(schemas) AND (a.grantee = 0 OR pg_get_userbyid(a.grantee) IN ('anon', 'authenticated'))
    UNION ALL
    SELECT 1 FROM pg_namespace n, aclexplode(coalesce(n.nspacl, acldefault('n', n.nspowner))) a
      WHERE n.nspname = ANY(schemas) AND (a.grantee = 0 OR pg_get_userbyid(a.grantee) IN ('anon', 'authenticated'))
    UNION ALL
    SELECT 1 FROM pg_default_acl d, aclexplode(d.defaclacl) a
      WHERE (d.defaclnamespace = 0 OR d.defaclnamespace IN (SELECT oid FROM pg_namespace WHERE nspname = ANY(schemas)))
        AND (a.grantee = 0 OR pg_get_userbyid(a.grantee) IN ('anon', 'authenticated'))
  ) THEN
    RAISE EXCEPTION 'grants.sql: 손님·PUBLIC 권한이 표·시퀀스·함수·스키마·기본 ACL 에 남음';
  END IF;
  FOR m IN EXECUTE member_sql USING watched, internal LOOP
    RAISE EXCEPTION 'grants.sql: 역할 구성원 % → % 이 회수되지 않고 남음', m.mname, m.rname;
  END LOOP;
  -- 소유자의 내재 권한은 REVOKE 로 지워지지 않는다 — 손님·내부 역할이 관리 스키마의 객체(또는 스키마)를 소유하면 실패한다.
  -- CREATE·구성원 회수 뒤에 본다(그 전에 보면 검사와 회수 사이에 손님이 만든 객체를 놓친다). 확정 뒤 아래 2단계가 한 번 더 본다.
  FOR m IN SELECT n.nspname AS sname, x.obj, pg_get_userbyid(x.own) AS oname
           FROM (SELECT relnamespace AS nsp, relname::text AS obj, relowner AS own FROM pg_class
                 UNION ALL SELECT pronamespace, proname::text, proowner FROM pg_proc
                 UNION ALL SELECT typnamespace, typname::text, typowner FROM pg_type
                 UNION ALL SELECT oid, '(스키마)', nspowner FROM pg_namespace) x
           JOIN pg_namespace n ON n.oid = x.nsp
           WHERE n.nspname = ANY(schemas) AND pg_get_userbyid(x.own) = ANY(watched) LOOP
    RAISE EXCEPTION 'grants.sql: 손님·내부 역할 % 이 %.% 를 소유함(소유자 권한은 회수 불가) — 소유자를 바꾼 뒤 재적용', m.oname, m.sname, m.obj;
  END LOOP;
END $$;

-- 2단계(쓰기 없음): 1단계를 확정한 뒤 소유권을 다시 본다. 1단계 확정 전에 동시 세션이 만든 객체는 여기서 잡히고,
-- 확정 뒤에는 손님·내부 역할에 CREATE 도 구성원 경로도 없어 새로 만들 수 없다. 여기서 실패하면 소유자를 바꾸고 재적용한다.
COMMIT;
DO $$
DECLARE m record;
BEGIN
  FOR m IN SELECT n.nspname AS sname, x.obj, pg_get_userbyid(x.own) AS oname
           FROM (SELECT relnamespace AS nsp, relname::text AS obj, relowner AS own FROM pg_class
                 UNION ALL SELECT pronamespace, proname::text, proowner FROM pg_proc
                 UNION ALL SELECT typnamespace, typname::text, typowner FROM pg_type
                 UNION ALL SELECT oid, '(스키마)', nspowner FROM pg_namespace) x
           JOIN pg_namespace n ON n.oid = x.nsp
           WHERE n.nspname IN ('public', 'ds', 'fs')
             AND pg_get_userbyid(x.own) IN ('anon', 'authenticated', 'ds_app', 'ds_replicator', 'ds_audit_ro') LOOP
    RAISE EXCEPTION 'grants.sql 2단계: 손님·내부 역할 % 이 %.% 를 소유함(1단계 확정 전 동시 생성) — 소유자를 바꾼 뒤 재적용', m.oname, m.sname, m.obj;
  END LOOP;
END $$;

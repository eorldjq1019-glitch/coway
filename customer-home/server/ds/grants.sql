-- 운영 적용 금지 — DS39 (레인 PG 에서만 적용·검증). SPEC_v5 §2-2 76줄·§11 239줄.
-- 운영 선행조건: DS5B1·DS5B2 로 앱의 service_role 사용처 0 + 접속 역할 구조 확정(DS39) + 실행 역할이 CREATEROLE·BYPASSRLS 부여 가능.
-- 결과(여러 번 적용해도 같은 상태로 수렴):
--   · 관리 스키마(public·ds·fs)에서 손님 역할(anon·authenticated)과 PUBLIC 은 아무 권한도 없다(스키마 사용·표·시퀀스·함수).
--   · 쓰기(INSERT·UPDATE·DELETE·TRUNCATE)는 ds_app·ds_replicator 만, ds_audit_ro 는 SELECT 만, 그 밖 역할의 쓰기는 회수(소유자 제외).
--   · RLS 는 모든 표에서 켜고 정책은 0 — 내부 역할 셋은 BYPASSRLS 로 읽고 쓴다(Supabase service_role 과 같은 방식).
--   · 앞으로 아래 생성 역할이 만드는 객체에도 같은 기본 권한이 붙는다.
-- 운영 절차: 새 표를 만드는 마이그레이션 뒤에는 이 파일을 다시 적용한다 — PostgreSQL 에는 'RLS 기본 켜짐' 이 없어서
--   새 표의 RLS 는 재적용으로만 켜진다(그 사이에도 손님 권한은 위 기본 권한으로 막혀 있다). 매일 감사는 DS36.

DO $$
DECLARE r text;
BEGIN
  FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
      EXECUTE format('CREATE ROLE %I NOLOGIN', r);
    END IF;
  END LOOP;
  FOREACH r IN ARRAY ARRAY['ds_app', 'ds_replicator', 'ds_audit_ro'] LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
      EXECUTE format('CREATE ROLE %I NOLOGIN', r);
    END IF;
    -- LOGIN 여부는 DS39 접속 구조가 정한다(여기서 건드리지 않음). 위험 속성은 매번 끈다.
    EXECUTE format('ALTER ROLE %I NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION BYPASSRLS', r);
  END LOOP;
END $$;

CREATE SCHEMA IF NOT EXISTS ds;
CREATE SCHEMA IF NOT EXISTS fs;

DO $$
DECLARE
  s text; t record; g record; c text;
  guests text := 'PUBLIC, anon, authenticated';
  creators text[] := ARRAY[]::text[];
BEGIN
  -- 객체를 만들 수 있는 역할(실제로 있고 현재 역할이 대신 설정할 수 있는 것만) — 기본 권한은 생성 역할별로 걸린다.
  FOREACH c IN ARRAY ARRAY[current_user::text, 'postgres', 'supabase_admin', 'ds_migrator'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = c) AND pg_has_role(current_user, c, 'MEMBER')
       AND NOT c = ANY(creators) THEN
      creators := creators || c;
    END IF;
  END LOOP;

  FOREACH s IN ARRAY ARRAY['public', 'ds', 'fs'] LOOP
    EXECUTE format('REVOKE ALL ON SCHEMA %I FROM %s', s, guests);
    EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA %I FROM %s', s, guests);
    EXECUTE format('REVOKE ALL ON ALL SEQUENCES IN SCHEMA %I FROM %s', s, guests);
    EXECUTE format('REVOKE ALL ON ALL FUNCTIONS IN SCHEMA %I FROM %s', s, guests);

    -- 허용 목록 밖 역할의 쓰기 권한 회수(표 소유자는 제외)
    FOR g IN SELECT DISTINCT p.grantee FROM information_schema.role_table_grants p
             JOIN pg_namespace n ON n.nspname = p.table_schema
             JOIN pg_class cl ON cl.relnamespace = n.oid AND cl.relname = p.table_name
             WHERE p.table_schema = s AND p.privilege_type IN ('INSERT', 'UPDATE', 'DELETE', 'TRUNCATE')
               AND p.grantee NOT IN ('ds_app', 'ds_replicator', 'PUBLIC')
               AND p.grantee <> pg_get_userbyid(cl.relowner) LOOP
      EXECUTE format('REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON ALL TABLES IN SCHEMA %I FROM %I', s, g.grantee);
    END LOOP;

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
END $$;

-- DS8a 정방향 복제 엔진 스키마
-- SPEC_v5 §4 · 클로드 보정 (A·B·D)

DO $$
BEGIN
  IF to_regclass('fs.docs') IS NULL THEN
    RAISE EXCEPTION 'fs.docs 없음 — gen-fs-schema 먼저';
  END IF;
END $$;

CREATE SCHEMA IF NOT EXISTS ds;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'ds' AND t.typname = 'ver'
  ) THEN
    CREATE TYPE ds.ver AS (n bigint, us bigint);
  END IF;
END $$;

ALTER TABLE fs.docs ADD COLUMN IF NOT EXISTS path text;
ALTER TABLE fs.docs ADD COLUMN IF NOT EXISTS doc_hash text;
ALTER TABLE fs.docs ADD COLUMN IF NOT EXISTS updated_at timestamptz DEFAULT clock_timestamp();
ALTER TABLE fs.docs ADD COLUMN IF NOT EXISTS ds_src_v ds.ver;

CREATE UNIQUE INDEX IF NOT EXISTS idx_fs_docs_collection_path ON fs.docs (collection, path);

CREATE TABLE IF NOT EXISTS ds.tombstones (
  path text PRIMARY KEY,
  fwd_v ds.ver NOT NULL,
  deleted_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE IF NOT EXISTS ds.violations (
  id bigserial PRIMARY KEY,
  kind text NOT NULL,
  path text NOT NULL,
  detail jsonb,
  first_seen timestamptz NOT NULL DEFAULT clock_timestamp(),
  last_seen timestamptz NOT NULL DEFAULT clock_timestamp(),
  count bigint NOT NULL DEFAULT 1,
  UNIQUE (kind, path)
);

CREATE TABLE IF NOT EXISTS ds.conflicts (
  id bigserial PRIMARY KEY,
  path text NOT NULL,
  existing_n bigint NOT NULL,
  existing_us bigint NOT NULL,
  incoming_n bigint NOT NULL,
  incoming_us bigint NOT NULL,
  existing_hash text NOT NULL,
  incoming_hash text NOT NULL,
  seen_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  UNIQUE (path, existing_n, existing_us, incoming_n, incoming_us, existing_hash, incoming_hash)
);

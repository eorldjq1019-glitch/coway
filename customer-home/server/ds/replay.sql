-- 운영 적용 금지 — DS39
ALTER TABLE ds.inbox
  ADD COLUMN IF NOT EXISTS claims int NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS next_attempt_at timestamptz,
  ADD COLUMN IF NOT EXISTS last_error_code text;

ALTER TABLE ds.inbox DROP CONSTRAINT IF EXISTS ds_inbox_status_chk;
ALTER TABLE ds.inbox ADD CONSTRAINT ds_inbox_status_chk CHECK (
  status IN (
    'pending',
    'processing',
    'done',
    'conflict',
    'rejected',
    'superseded',
    'failed',
    'poison',
    'blocked_by_prior',
    'resolved'
  )
);

CREATE INDEX IF NOT EXISTS ds_inbox_target_status_received_idx
  ON ds.inbox (target_id, received_at, id)
  WHERE target_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS ds.replay_fence (
  key text PRIMARY KEY,
  gen bigint NOT NULL CHECK (gen >= 0),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE IF NOT EXISTS ds.replay_applied (
  inbox_id text PRIMARY KEY,
  payload_hash text NOT NULL,
  gen bigint NOT NULL CHECK (gen >= 0),
  applied_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE IF NOT EXISTS ds.inbox_audit (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  inbox_id text NOT NULL,
  actor text NOT NULL CHECK (btrim(actor) <> ''),
  note text,
  from_status text NOT NULL,
  to_status text NOT NULL,
  released_ids text[] NOT NULL DEFAULT '{}',
  at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE OR REPLACE FUNCTION ds.inbox_audit_prevent_modify()
RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'ds.inbox_audit is append-only (cannot update or delete)';
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION ds.inbox_audit_prevent_truncate()
RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'ds.inbox_audit cannot be truncated';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_inbox_audit_worm_row ON ds.inbox_audit;
CREATE TRIGGER trg_inbox_audit_worm_row
BEFORE UPDATE OR DELETE ON ds.inbox_audit
FOR EACH ROW EXECUTE FUNCTION ds.inbox_audit_prevent_modify();

DROP TRIGGER IF EXISTS trg_inbox_audit_worm_stmt ON ds.inbox_audit;
CREATE TRIGGER trg_inbox_audit_worm_stmt
BEFORE TRUNCATE ON ds.inbox_audit
FOR EACH STATEMENT EXECUTE FUNCTION ds.inbox_audit_prevent_truncate();

ALTER TABLE ds.replay_fence ENABLE ROW LEVEL SECURITY;
ALTER TABLE ds.replay_applied ENABLE ROW LEVEL SECURITY;
ALTER TABLE ds.inbox_audit ENABLE ROW LEVEL SECURITY;

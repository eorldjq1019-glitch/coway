-- 운영 적용 금지 — DS39
CREATE SCHEMA IF NOT EXISTS ds;

CREATE TABLE IF NOT EXISTS ds.inbox (
  id text PRIMARY KEY,
  kind text NOT NULL,
  payload_hash text NOT NULL,
  payload_enc text NOT NULL,
  ref_raw text,
  target_id text,
  status text NOT NULL DEFAULT 'pending',
  lease_owner text,
  lease_gen bigint NOT NULL DEFAULT 0,
  lease_until timestamptz,
  heartbeat_at timestamptz,
  attempts int NOT NULL DEFAULT 0,
  received_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  verified boolean NOT NULL DEFAULT false,
  CONSTRAINT ds_inbox_status_chk CHECK (status IN ('pending', 'processing', 'done', 'conflict', 'rejected', 'superseded'))
);

CREATE INDEX IF NOT EXISTS ds_inbox_status_received_at_idx ON ds.inbox (status, received_at);
CREATE INDEX IF NOT EXISTS ds_inbox_target_id_received_at_idx ON ds.inbox (target_id, received_at) WHERE target_id IS NOT NULL;

ALTER TABLE ds.inbox ENABLE ROW LEVEL SECURITY;

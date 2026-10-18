CREATE SCHEMA IF NOT EXISTS fs;

CREATE TABLE IF NOT EXISTS fs.meta (
  key text PRIMARY KEY,
  value jsonb NOT NULL
);

INSERT INTO fs.meta (key, value)
VALUES ('epoch', '{"n": 2, "open": true}'::jsonb)
ON CONFLICT (key) DO NOTHING;

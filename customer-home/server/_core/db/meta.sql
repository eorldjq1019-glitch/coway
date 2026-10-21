CREATE SCHEMA IF NOT EXISTS fs;

CREATE TABLE IF NOT EXISTS fs.meta (
  key text PRIMARY KEY,
  value jsonb NOT NULL
);

INSERT INTO fs.meta (key, value)
VALUES ('control', '{"n": 1, "primary": "firestore", "open": true, "frozenAtUs": null, "protocol": 1, "rehearsal": null, "switching": false}'::jsonb)
ON CONFLICT (key) DO NOTHING;

-- 하위 호환: 옛 epoch 행 유지 (삭제 문장 없음)
INSERT INTO fs.meta (key, value)
VALUES ('epoch', '{"n": 2, "open": true}'::jsonb)
ON CONFLICT (key) DO NOTHING;

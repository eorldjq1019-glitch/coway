import { describe, it, expect, beforeAll, afterAll } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

describe("ds.replay.sql (단위) — PGlite 스키마 및 마이그레이션", () => {
  let pglite: PGlite;
  const inboxSql = fs.readFileSync(path.join(__dirname, "inbox.sql"), "utf-8");
  const replaySql = fs.readFileSync(path.join(__dirname, "replay.sql"), "utf-8");

  beforeAll(async () => {
    pglite = new PGlite();
    await pglite.exec(inboxSql);
    await pglite.exec(replaySql);
  }, 20000);

  afterAll(async () => {
    await pglite.close();
  });

  it("멱등성: replay.sql 2회 연속 적용 시 오류 0건", async () => {
    await expect(pglite.exec(replaySql)).resolves.not.toThrow();
  });

  it("단독 적용 실패: inbox.sql 없이 replay.sql 단독 적용 시 명확히 실패", async () => {
    const freshPg = new PGlite();
    try {
      await expect(freshPg.exec(replaySql)).rejects.toThrow();
    } finally {
      await freshPg.close();
    }
  });

  it("열 추가 및 기본값: claims, next_attempt_at, last_error_code 존재 및 기존 기본값 보존", async () => {
    await pglite.query(
      "INSERT INTO ds.inbox (id, kind, payload_hash, payload_enc) VALUES ('row-1', 'lead', 'h1', 'e1');"
    );
    const res = await pglite.query<{ claims: number; next_attempt_at: string | null; last_error_code: string | null }>(
      "SELECT claims, next_attempt_at, last_error_code FROM ds.inbox WHERE id = 'row-1';"
    );
    expect(res.rows[0]?.claims).toBe(0);
    expect(res.rows[0]?.next_attempt_at).toBeNull();
    expect(res.rows[0]?.last_error_code).toBeNull();
  });

  it("상태 10값 INSERT 성공 및 범위 밖 값 거부 (ds_inbox_status_chk)", async () => {
    const statuses = [
      "pending",
      "processing",
      "done",
      "conflict",
      "rejected",
      "superseded",
      "failed",
      "poison",
      "blocked_by_prior",
      "resolved",
    ];
    for (let i = 0; i < statuses.length; i++) {
      const s = statuses[i];
      await expect(
        pglite.query(
          `INSERT INTO ds.inbox (id, kind, payload_hash, payload_enc, status) VALUES ('s-${i}', 'lead', 'h', 'e', '${s}');`
        )
      ).resolves.not.toThrow();
    }

    for (const bad of ["bogus", "POISON", ""]) {
      await expect(
        pglite.query(
          `INSERT INTO ds.inbox (id, kind, payload_hash, payload_enc, status) VALUES ('bad-${bad}', 'lead', 'h', 'e', '${bad}');`
        )
      ).rejects.toThrow(/ds_inbox_status_chk/);
    }
  });

  it("ds.replay_fence 및 ds.replay_applied 제약 (PK 중복 거부, gen 음수 거부)", async () => {
    await pglite.query("INSERT INTO ds.replay_fence (key, gen) VALUES ('f-1', 1);");
    await expect(pglite.query("INSERT INTO ds.replay_fence (key, gen) VALUES ('f-1', 2);")).rejects.toThrow();
    await expect(pglite.query("INSERT INTO ds.replay_fence (key, gen) VALUES ('f-neg', -1);")).rejects.toThrow();

    await pglite.query("INSERT INTO ds.replay_applied (inbox_id, payload_hash, gen) VALUES ('a-1', 'h1', 1);");
    await expect(
      pglite.query("INSERT INTO ds.replay_applied (inbox_id, payload_hash, gen) VALUES ('a-1', 'h2', 2);")
    ).rejects.toThrow();
    await expect(
      pglite.query("INSERT INTO ds.replay_applied (inbox_id, payload_hash, gen) VALUES ('a-neg', 'h', -1);")
    ).rejects.toThrow();
  });

  it("ds.inbox_audit WORM: INSERT 성공, UPDATE/DELETE/TRUNCATE 예외 거부, actor 빈문자열 거부", async () => {
    await pglite.query(
      "INSERT INTO ds.inbox_audit (inbox_id, actor, note, from_status, to_status, released_ids) " +
        "VALUES ('ib-1', 'admin-user', 'manual fix', 'blocked_by_prior', 'resolved', ARRAY['ib-2']);"
    );

    // actor 공백 검증
    await expect(
      pglite.query(
        "INSERT INTO ds.inbox_audit (inbox_id, actor, from_status, to_status) VALUES ('ib-2', '   ', 'pending', 'resolved');"
      )
    ).rejects.toThrow();

    // UPDATE 거부
    await expect(
      pglite.query("UPDATE ds.inbox_audit SET note = 'tampered' WHERE inbox_id = 'ib-1';")
    ).rejects.toThrow(/append-only/);

    // DELETE 거부
    await expect(
      pglite.query("DELETE FROM ds.inbox_audit WHERE inbox_id = 'ib-1';")
    ).rejects.toThrow(/append-only/);

    // TRUNCATE 거부
    await expect(pglite.query("TRUNCATE TABLE ds.inbox_audit;")).rejects.toThrow(/cannot be truncated/);
  });
});

import { describe, it, expect, beforeEach, afterEach } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { insertComparePg } from "./inboxPg.js";
import { DsUnavailableError } from "./inboxTypes.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

describe("ds.inbox.sameKeyDiffBody (단위) — PG", () => {
  let pglite: PGlite;
  const sqlPath = path.join(__dirname, "inbox.sql");
  const ddlSql = fs.readFileSync(sqlPath, "utf-8");

  beforeEach(async () => {
    pglite = new PGlite();
    await pglite.exec(ddlSql);
  });

  afterEach(async () => {
    await pglite.close();
  });

  it("DDL 스키마 및 무결성: 컬럼·PK·체크·인덱스·RLS·멱등성 검증", async () => {
    // 멱등성: 재실행 안전
    await expect(pglite.exec(ddlSql)).resolves.not.toThrow();

    // RLS 활성화 확인
    const rlsRes = await pglite.query<{ relrowsecurity: boolean }>(
      "SELECT relrowsecurity FROM pg_class WHERE relname = 'inbox';"
    );
    expect(rlsRes.rows[0]?.relrowsecurity).toBe(true);

    // status 허용값 외 insert 거부 check
    await expect(
      pglite.query(
        "INSERT INTO ds.inbox (id, kind, payload_hash, payload_enc, status) VALUES ('bad1', 'lead', 'h', 'e', 'invalid_status');"
      )
    ).rejects.toThrow();

    // 인덱스 존재 확인
    const idxRes = await pglite.query<{ indexname: string }>(
      "SELECT indexname FROM pg_indexes WHERE schemaname = 'ds' AND tablename = 'inbox';"
    );
    const indexNames = idxRes.rows.map((r) => r.indexname);
    expect(indexNames).toContain("ds_inbox_status_received_at_idx");
    expect(indexNames).toContain("ds_inbox_target_id_received_at_idx");
  });

  it("같은 키·같은 본문 두 번째: outcome 'same', ACK receivedAt 불변", async () => {
    const input = { id: "k-100", kind: "lead", payloadHash: "hash-a", payloadEnc: "enc-a" };
    const r1 = await insertComparePg(pglite, input);
    expect(r1.outcome).toBe("created");
    expect(typeof r1.receivedAt).toBe("string");

    const r2 = await insertComparePg(pglite, input);
    expect(r2.outcome).toBe("same");
    expect(r2.receivedAt).toBe(r1.receivedAt);

    const countRes = await pglite.query<{ c: string }>("SELECT count(*)::text as c FROM ds.inbox WHERE id = 'k-100';");
    expect(countRes.rows[0]?.c).toBe("1");
  });

  it("같은 키·다른 본문: outcome 'diff', 행 불변", async () => {
    const r1 = await insertComparePg(pglite, { id: "k-200", kind: "lead", payloadHash: "hash-a", payloadEnc: "enc-a" });
    expect(r1.outcome).toBe("created");

    const r2 = await insertComparePg(pglite, { id: "k-200", kind: "lead", payloadHash: "hash-b", payloadEnc: "enc-b" });
    expect(r2.outcome).toBe("diff");

    const rowRes = await pglite.query<{ payload_hash: string; payload_enc: string }>(
      "SELECT payload_hash, payload_enc FROM ds.inbox WHERE id = 'k-200';"
    );
    expect(rowRes.rows[0]?.payload_hash).toBe("hash-a");
    expect(rowRes.rows[0]?.payload_enc).toBe("enc-a");
  });

  it("동시 N=5 건(같은 키·같은 본문): 행 1개, 전건 성공 ACK", async () => {
    const input = { id: "k-300", kind: "lead", payloadHash: "hash-c", payloadEnc: "enc-c" };
    const results = await Promise.all([
      insertComparePg(pglite, input),
      insertComparePg(pglite, input),
      insertComparePg(pglite, input),
      insertComparePg(pglite, input),
      insertComparePg(pglite, input),
    ]);
    const createdCount = results.filter((r) => r.outcome === "created").length;
    const sameCount = results.filter((r) => r.outcome === "same").length;
    expect(createdCount).toBe(1);
    expect(sameCount).toBe(4);
    const firstReceivedAt = results[0]?.receivedAt;
    for (const r of results) {
      expect(r.receivedAt).toBe(firstReceivedAt);
    }
  });

  it("동시 2건(같은 키·다른 본문): 1건 created, 1건 diff", async () => {
    const p1 = insertComparePg(pglite, { id: "k-400", kind: "lead", payloadHash: "h1", payloadEnc: "e1" });
    const p2 = insertComparePg(pglite, { id: "k-400", kind: "lead", payloadHash: "h2", payloadEnc: "e2" });
    const [res1, res2] = await Promise.all([p1, p2]);
    const outcomes = [res1.outcome, res2.outcome].sort();
    expect(outcomes).toEqual(["created", "diff"]);
  });

  it("PG 행 삭제됨 틈: 재시도 후에도 없으면 DS_UNAVAILABLE 던짐", async () => {
    const mockClient = {
      query: async () => ({ rows: [], rowCount: 0 }),
    };
    await expect(
      insertComparePg(mockClient, { id: "gap-1", kind: "lead", payloadHash: "h", payloadEnc: "e" })
    ).rejects.toThrow(DsUnavailableError);
  });
});

describe("ds.inbox.targetLock (단위) — PG 삽입도 대상 직렬화 락을 잡는다", () => {
  it("트랜잭션 안에서 삽입하면 대상 advisory 락이 커밋까지 유지되고, 대상 없는 행은 자기 id 가 대상", async () => {
    const db = new PGlite();
    await db.exec(fs.readFileSync(path.join(__dirname, "inbox.sql"), "utf-8"));
    try {
      await db.exec("BEGIN");
      await insertComparePg(db, { id: "tl-1", kind: "lead", payloadHash: "h", payloadEnc: "e", targetId: "TGT" });
      await insertComparePg(db, { id: "tl-2", kind: "lead", payloadHash: "h", payloadEnc: "e" });
      const held = await db.query<{ n: number }>(
        "SELECT count(*)::int AS n FROM pg_locks WHERE locktype = 'advisory' AND granted"
      );
      expect(held.rows[0]?.n).toBe(2);
      const expected = await db.query<{ n: number }>(
        "SELECT count(*)::int AS n FROM pg_locks WHERE locktype = 'advisory' AND objid::bigint IN (hashtext('inbox:TGT')::bigint & 4294967295, hashtext('inbox:tl-2')::bigint & 4294967295)"
      );
      expect(expected.rows[0]?.n).toBe(2);
      await db.exec("COMMIT");
      const after = await db.query<{ n: number }>("SELECT count(*)::int AS n FROM pg_locks WHERE locktype = 'advisory'");
      expect(after.rows[0]?.n).toBe(0);
    } finally {
      await db.close();
    }
  });
});

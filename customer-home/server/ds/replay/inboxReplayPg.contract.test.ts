import { describe, afterEach } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { createPgInboxReplayPort } from "./inboxReplayPg.js";
import { runInboxReplayPortContract, type PortHarness } from "./portContract.js";
import type { PgReplayPool } from "./inboxTx.js";
import type { ReplayRow } from "./types.js";

const ds = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const US = "* interval '1 microsecond'";
const opt = (v: number | null | undefined) => (v === undefined || v === null ? null : String(v));

describe("ds.replay.pg.portContract (단위)", () => {
  const opened: PGlite[] = [];
  afterEach(async () => {
    while (opened.length > 0) await opened.pop()?.close();
  });

  async function makeHarness(): Promise<PortHarness> {
    const db = new PGlite();
    opened.push(db);
    await db.exec(fs.readFileSync(path.join(ds, "inbox.sql"), "utf8"));
    await db.exec(fs.readFileSync(path.join(ds, "replay.sql"), "utf8"));
    let chain: Promise<void> = Promise.resolve();
    const pool: PgReplayPool = {
      async connect() {
        const prev = chain;
        let unlock = () => {};
        chain = new Promise<void>((r) => { unlock = r; });
        await prev;
        return {
          async query(text: string, values?: unknown[]) {
            const r = await db.query(text, values);
            return { rows: r.rows as never[], rowCount: r.affectedRows };
          },
          release: () => unlock(),
        };
      },
    };
    return {
      port: createPgInboxReplayPort(pool),
      async seedRow(row: Partial<ReplayRow> & { id: string }) {
        await db.query(
          `INSERT INTO ds.inbox (id, kind, payload_hash, payload_enc, target_id, status, attempts, claims, lease_gen, lease_owner,
             received_at, lease_until, next_attempt_at)
           VALUES ($1, $2, 'h', 'e', $3, $4, $5, $6, $7::bigint, $8, timestamptz 'epoch' + ($9::bigint ${US}),
             CASE WHEN $10::bigint IS NULL THEN NULL ELSE timestamptz 'epoch' + ($10::bigint ${US}) END,
             CASE WHEN $11::bigint IS NULL THEN NULL ELSE timestamptz 'epoch' + ($11::bigint ${US}) END)`,
          [row.id, row.kind ?? "lead", row.targetId ?? null, row.status ?? "pending", row.attempts ?? 0, row.claims ?? 0,
            String(row.leaseGen ?? 0), row.leaseOwner ?? null, String(row.receivedAtUs ?? 1_000_000), opt(row.leaseUntilUs), opt(row.nextAttemptAtUs)]
        );
      },
      advanceTimeUs(us: number) {
        void db.query(`UPDATE ds.inbox SET lease_until = lease_until - ($1::bigint ${US}), next_attempt_at = next_attempt_at - ($1::bigint ${US}) WHERE true`, [String(us)]);
      },
      async getAuditCount() {
        return (await db.query<{ n: number }>("SELECT count(*)::int AS n FROM ds.inbox_audit")).rows[0]?.n ?? 0;
      },
      async getLastAudit() {
        const r = (await db.query<Record<string, string>>("SELECT * FROM ds.inbox_audit ORDER BY id DESC LIMIT 1")).rows[0];
        return { inboxId: r?.inbox_id, actor: r?.actor, fromStatus: r?.from_status, toStatus: r?.to_status };
      },
    };
  }

  runInboxReplayPortContract("pg", makeHarness);
});

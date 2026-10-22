import {
  type InboxReplayPort, type ReplayRow, type ReplayStatus, type ClaimResult, type ReplayOutcome,
  BLOCKING_STATUSES, OPEN_STATUSES, ReplayNotBlockingError, ReplayResolveTooLargeError,
} from "./types.js";
import { decideClaim, releasableAfterResolve } from "./select.js";
import { validateResolveInput } from "./resolve.js";
import { runInboxTx, type InboxTxOptions, type PgReplayClient, type PgReplayPool } from "./inboxTx.js";

const MAX_RESOLVE_BLOCKED = 450;
const sqlList = (set: ReadonlySet<ReplayStatus>) => Array.from(set, (s) => `'${s}'`).join(", ");
const BLOCKING_SQL = sqlList(BLOCKING_STATUSES);
const PRIOR_SQL = `${sqlList(OPEN_STATUSES)}, ${BLOCKING_SQL}`;
const TARGET_OF = "coalesce(target_id, id)";
const US = (expr: string) => `(extract(epoch from ${expr})*1000000)::bigint::text`;
const ROW_COLS = `id, kind, target_id, status, attempts, claims, lease_gen::text AS lease_gen, lease_owner,
  payload_enc, payload_hash, ref_raw, verified, ${US("received_at")} AS received_us,
  ${US("lease_until")} AS lease_until_us, ${US("next_attempt_at")} AS next_attempt_us,
  ${US("clock_timestamp()")} AS now_us`;
const LOCK_SQL = "SELECT pg_advisory_xact_lock(hashtext('inbox:' || $1::text))";

type RawRow = Record<string, string | number | boolean | null>;

function safeInt(v: unknown, name: string): number {
  const n = Number(v);
  if (!Number.isSafeInteger(n)) throw new Error(`${name} is not a safe integer`);
  return n;
}

const usOrNull = (v: unknown, name: string) => (v === null || v === undefined ? null : safeInt(v, name));

function toRow(r: RawRow): ReplayRow {
  return {
    id: String(r.id),
    kind: String(r.kind),
    targetId: r.target_id === null ? null : String(r.target_id),
    receivedAtUs: safeInt(r.received_us, "received_at"),
    status: r.status as ReplayStatus,
    attempts: safeInt(r.attempts, "attempts"),
    claims: safeInt(r.claims, "claims"),
    leaseGen: safeInt(r.lease_gen, "lease_gen"),
    leaseOwner: r.lease_owner === null ? null : String(r.lease_owner),
    leaseUntilUs: usOrNull(r.lease_until_us, "lease_until"),
    nextAttemptAtUs: usOrNull(r.next_attempt_us, "next_attempt_at"),
    payloadEnc: String(r.payload_enc),
    payloadHash: String(r.payload_hash),
    refRaw: r.ref_raw === null ? null : String(r.ref_raw),
    verified: Boolean(r.verified),
  };
}

function requireText(v: unknown, name: string): string {
  if (typeof v !== "string" || v.trim() === "") throw new Error(`${name} must be a non-empty string`);
  return v;
}

function requirePositive(v: unknown, name: string): number {
  if (typeof v !== "number" || !Number.isSafeInteger(v) || v <= 0) throw new Error(`${name} must be a positive integer`);
  return v;
}

function outcomeParams(o: ReplayOutcome): { status: string; attempts: number; code: string | null; nextUs: number | null } {
  if (o.status === "done" || o.status === "superseded") return { status: o.status, attempts: 0, code: null, nextUs: null };
  if (o.status === "released") return { status: "pending", attempts: 0, code: null, nextUs: null };
  const code = requireText(o.code, "outcome.code");
  if (o.status === "retry") return { status: "pending", attempts: 1, code, nextUs: safeInt(o.nextAttemptAtUs, "nextAttemptAtUs") };
  if (o.status === "failed") return { status: "failed", attempts: 1, code, nextUs: null };
  return { status: o.status, attempts: 0, code, nextUs: null };
}

export function createPgInboxReplayPort(pool: PgReplayPool, opts: InboxTxOptions = {}): InboxReplayPort {
  const tx = <T>(fn: (c: PgReplayClient) => Promise<T>) => runInboxTx(pool, fn, opts);

  // 행의 실제 대상 → 대상 락(첫 문장) → 행 FOR UPDATE 재읽기·대상 재검증 순서. 어긋나면 쓰기 없이 onMissing.
  async function locked<T>(
    id: string,
    expectTarget: string | undefined,
    body: (c: PgReplayClient, row: ReplayRow, nowUs: number) => Promise<T>,
    onMissing: () => T
  ): Promise<T> {
    const pre = await tx((c) => c.query<{ t: string }>(`SELECT ${TARGET_OF} AS t FROM ds.inbox WHERE id = $1`, [id]));
    const target = pre.rows[0]?.t;
    if (target === undefined || (expectTarget !== undefined && expectTarget !== target)) return onMissing();
    return tx(async (c) => {
      await c.query(LOCK_SQL, [target]);
      const res = await c.query<RawRow>(`SELECT ${ROW_COLS} FROM ds.inbox WHERE id = $1 FOR UPDATE`, [id]);
      const raw = res.rows[0];
      if (!raw || String(raw.target_id ?? raw.id) !== target) return onMissing();
      return body(c, toRow(raw), safeInt(raw.now_us, "now_us"));
    });
  }

  return {
    side: "pg",

    async nowUs() {
      const res = await tx((c) => c.query<{ n: string }>(`SELECT ${US("clock_timestamp()")} AS n`));
      return safeInt(res.rows[0]?.n, "now_us");
    },
    async listReplayable({ limit }) {
      requirePositive(limit, "limit");
      const res = await tx((c) =>
        c.query<RawRow>(
          `SELECT ${ROW_COLS} FROM ds.inbox
           WHERE (status = 'pending' AND (next_attempt_at IS NULL OR next_attempt_at <= clock_timestamp()))
              OR (status = 'processing' AND lease_until < clock_timestamp())
           ORDER BY received_at, id LIMIT $1`,
          [limit]
        )
      );
      return res.rows.map(toRow);
    },
    async claim({ id, owner, leaseMs, targetId }): Promise<ClaimResult> {
      if (typeof targetId !== "string" || targetId.trim() === "") throw new Error("DS_REPLAY_CLAIM_TARGET_REQUIRED");
      requireText(owner, "owner");
      requirePositive(leaseMs, "leaseMs");
      return locked<ClaimResult>(id, targetId, async (c, row, nowUs) => {
        let priors: ReplayRow[] = [];
        if (row.targetId !== null) {
          const p = await c.query<{ status: ReplayStatus }>(
            `SELECT DISTINCT status FROM ds.inbox
             WHERE ${TARGET_OF} = $1 AND id <> $2 AND status IN (${PRIOR_SQL})
               AND (received_at, id) < (SELECT received_at, id FROM ds.inbox WHERE id = $2)`,
            [targetId, id]
          );
          priors = p.rows.map((r) => ({ ...row, id: `prior:${r.status}`, status: r.status, receivedAtUs: row.receivedAtUs - 1 }));
        }
        const d = decideClaim(row, priors, nowUs);
        if (d.kind === "prior_blocking" && row.status === "pending") {
          await c.query("UPDATE ds.inbox SET status = 'blocked_by_prior' WHERE id = $1 AND status = 'pending'", [id]);
        }
        if (d.kind === "poison") {
          await c.query("UPDATE ds.inbox SET status = 'poison' WHERE id = $1 AND status IN ('pending', 'processing')", [id]);
        }
        if (d.kind !== "claimed") return d;
        const up = await c.query<RawRow>(
          `UPDATE ds.inbox SET lease_gen = lease_gen + 1, claims = claims + 1, lease_owner = $2,
             lease_until = clock_timestamp() + ($3::bigint * interval '1 microsecond'),
             heartbeat_at = clock_timestamp(), status = 'processing'
           WHERE id = $1 AND status IN ('pending', 'processing')
           RETURNING lease_gen::text AS lease_gen, claims, ${US("lease_until")} AS lease_until_us`,
          [id, owner, String(leaseMs * 1000)]
        );
        const r = up.rows[0];
        if (!r) return { kind: "lost" };
        return { kind: "claimed", gen: safeInt(r.lease_gen, "lease_gen"), leaseUntilUs: safeInt(r.lease_until_us, "lease_until"), claims: safeInt(r.claims, "claims") };
      }, () => ({ kind: "lost" }));
    },
    async heartbeat({ id, owner, gen, leaseMs }) {
      requirePositive(leaseMs, "leaseMs");
      if (!Number.isSafeInteger(gen) || gen < 0) throw new Error("gen must be a safe integer");
      return locked(id, undefined, async (c) => {
        const r = await c.query(
          `UPDATE ds.inbox SET lease_until = clock_timestamp() + ($4::bigint * interval '1 microsecond'), heartbeat_at = clock_timestamp()
           WHERE id = $1 AND lease_owner = $2 AND lease_gen = $3::bigint AND status = 'processing' RETURNING id`,
          [id, owner, String(gen), String(leaseMs * 1000)]
        );
        return r.rows.length === 1;
      }, () => false);
    },
    async complete({ id, owner, gen, outcome }) {
      if (!Number.isSafeInteger(gen) || gen < 0) throw new Error("gen must be a safe integer");
      const o = outcomeParams(outcome);
      return locked(id, undefined, async (c) => {
        const r = await c.query(
          `UPDATE ds.inbox SET status = $4, claims = 0, lease_owner = NULL, lease_until = NULL,
             attempts = attempts + $5::int, last_error_code = coalesce($6::text, last_error_code),
             next_attempt_at = CASE WHEN $7::bigint IS NULL THEN next_attempt_at ELSE timestamptz 'epoch' + ($7::bigint * interval '1 microsecond') END
           WHERE id = $1 AND lease_owner = $2 AND lease_gen = $3::bigint AND status = 'processing' RETURNING id`,
          [id, owner, String(gen), o.status, o.attempts, o.code, o.nextUs === null ? null : String(o.nextUs)]
        );
        return r.rows.length === 1;
      }, () => false);
    },
    async resolve(args) {
      const v = validateResolveInput(args);
      return locked(v.id, undefined, async (c, row) => {
        if (!BLOCKING_STATUSES.has(row.status)) throw new ReplayNotBlockingError(`Row is not blocking: ${row.status}`);
        const target = row.targetId ?? row.id;
        const cnt = await c.query<{ n: number }>(`SELECT count(*)::int AS n FROM ds.inbox WHERE ${TARGET_OF} = $1 AND status = 'blocked_by_prior'`, [target]);
        if ((cnt.rows[0]?.n ?? 0) > MAX_RESOLVE_BLOCKED) throw new ReplayResolveTooLargeError();
        const all = await c.query<RawRow>(
          `SELECT ${ROW_COLS} FROM ds.inbox WHERE ${TARGET_OF} = $1 AND status IN ('blocked_by_prior', ${BLOCKING_SQL}) ORDER BY received_at, id`,
          [target]
        );
        const released = releasableAfterResolve(row, all.rows.map(toRow));
        await c.query(`UPDATE ds.inbox SET status = $2, claims = 0 WHERE id = $1 AND status IN (${BLOCKING_SQL})`, [v.id, v.resolution]);
        if (released.length > 0) {
          await c.query("UPDATE ds.inbox SET status = 'pending' WHERE id = ANY($1::text[]) AND status = 'blocked_by_prior'", [released]);
        }
        await c.query(
          "INSERT INTO ds.inbox_audit (inbox_id, actor, note, from_status, to_status, released_ids) VALUES ($1, $2, $3, $4, $5, $6::text[])",
          [v.id, v.actor, v.note ?? null, row.status, v.resolution, released]
        );
        return { released };
      }, () => {
        throw new Error(`Row not found: ${v.id}`);
      });
    },
  };
}

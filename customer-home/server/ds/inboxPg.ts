// DS 복사본 쌍: customer-home/server/ds ↔ partners-recruiting/server/ds — 바이트 동일 유지(partners copyParity.test.ts)
import { DsUnavailableError } from "./inboxTypes.js";

export interface PgInboxQueryResult<T = Record<string, unknown>> {
  rows: T[];
  rowCount?: number | null;
}

export interface PgInboxClient {
  query<T = Record<string, unknown>>(text: string, values?: unknown[]): Promise<PgInboxQueryResult<T>>;
}

export interface PgInboxInsertInput {
  id: string;
  kind: string;
  payloadHash: string;
  payloadEnc: string;
  refRaw?: string | null;
  targetId?: string | null;
  verified?: boolean;
}

export type InboxInsertOutcome = "created" | "same" | "diff";

export interface InboxInsertResult {
  outcome: InboxInsertOutcome;
  receivedAt: string;
}

function toIsoUtc(val: unknown): string {
  if (val instanceof Date) {
    return val.toISOString();
  }
  if (typeof val === "string") {
    const d = new Date(val);
    if (!Number.isNaN(d.getTime())) {
      return d.toISOString();
    }
    return val;
  }
  return new Date().toISOString();
}

const INSERT_SQL = `
INSERT INTO ds.inbox (
  id, kind, payload_hash, payload_enc, ref_raw, target_id,
  status, lease_owner, lease_gen, lease_until, heartbeat_at, attempts, verified
) VALUES ($1, $2, $3, $4, $5, $6, 'pending', NULL, 0, NULL, NULL, 0, $7)
ON CONFLICT (id) DO NOTHING
RETURNING received_at;
`.trim();

const SELECT_SQL = "SELECT payload_hash, received_at FROM ds.inbox WHERE id = $1;".trim();

export async function insertComparePg(
  client: PgInboxClient,
  row: PgInboxInsertInput
): Promise<InboxInsertResult> {
  const values = [
    row.id,
    row.kind,
    row.payloadHash,
    row.payloadEnc,
    row.refRaw ?? null,
    row.targetId ?? null,
    row.verified ?? false,
  ];

  for (let attempt = 0; attempt < 2; attempt++) {
    const insRes = await client.query<{ received_at: unknown }>(INSERT_SQL, values);
    const firstRow = insRes.rows[0];
    if (firstRow) {
      return {
        outcome: "created",
        receivedAt: toIsoUtc(firstRow.received_at),
      };
    }

    const selRes = await client.query<{ payload_hash: string; received_at: unknown }>(SELECT_SQL, [row.id]);
    const existing = selRes.rows[0];
    if (existing) {
      const outcome: InboxInsertOutcome = existing.payload_hash === row.payloadHash ? "same" : "diff";
      return {
        outcome,
        receivedAt: toIsoUtc(existing.received_at),
      };
    }
  }

  throw new DsUnavailableError("DS_UNAVAILABLE", "Concurrent gap in PG inbox insertion");
}

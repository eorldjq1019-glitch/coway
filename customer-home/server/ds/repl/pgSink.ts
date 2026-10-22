import { createHash } from "node:crypto";
import { DS_PROTOCOL } from "../protocol.js";
import { parseControl, type ControlRecord } from "../control.js";
import { canonicalJson } from "../../_core/db/codec.js";
import { decideApply, compareVersions, type DsVersion, type ReplResultCode, type VersionDocRef } from "./version.js";
import type { ReadDocResult } from "./readDoc.js";
import type { SplitPathResult } from "./mapper.js";

export interface PgQueryable {
  query<R = unknown>(text: string, values?: readonly unknown[]): Promise<{ rows: R[]; rowCount?: number | null }>;
}

export interface PgClient extends PgQueryable {
  release(): void;
}

export interface PgPool {
  connect(): Promise<PgClient>;
}

export interface AlertEvent {
  severity: "ERROR" | "WARN";
  ds: "conflict" | "violation";
  kind?: string;
  path: string;
  detail?: unknown;
}

export class ReplControlError extends Error {
  constructor(message: string) { super(`ReplControlError: ${message}`); this.name = "ReplControlError"; }
}
export class ReplStateChangedError extends Error {
  constructor(message: string) { super(`ReplStateChangedError: ${message}`); this.name = "ReplStateChangedError"; }
}

export async function readControl(pg: PgPool): Promise<ControlRecord | null> {
  const client = await pg.connect();
  try {
    const res = await client.query<{ value: unknown }>("SELECT value FROM fs.meta WHERE key = 'control';");
    return res.rows[0] ? parseControl(res.rows[0].value) : null;
  } finally {
    client.release();
  }
}

export async function recordViolation(pg: PgQueryable, kind: string, path: string, detail: unknown, alert?: (e: AlertEvent) => void): Promise<void> {
  const sql = "INSERT INTO ds.violations (kind, path, detail, count, first_seen, last_seen) VALUES ($1, $2, $3::jsonb, 1, clock_timestamp(), clock_timestamp()) ON CONFLICT (kind, path) DO UPDATE SET count = ds.violations.count + 1, detail = EXCLUDED.detail, last_seen = clock_timestamp();";
  await pg.query(sql, [kind, path, JSON.stringify(detail ?? {})]);
  alert?.({ severity: "ERROR", ds: "violation", kind, path, detail });
}

export async function recordConflict(pg: PgQueryable, path: string, exV: DsVersion, incV: DsVersion, exHash: string, incHash: string, alert?: (e: AlertEvent) => void): Promise<boolean> {
  const sql = "INSERT INTO ds.conflicts (path, existing_n, existing_us, incoming_n, incoming_us, existing_hash, incoming_hash) VALUES ($1, $2, $3, $4, $5, $6, $7) ON CONFLICT (path, existing_n, existing_us, incoming_n, incoming_us, existing_hash, incoming_hash) DO NOTHING RETURNING id;";
  const res = await pg.query(sql, [path, exV.n, exV.us, incV.n, incV.us, exHash, incHash]);
  const inserted = (res.rowCount ?? res.rows.length) > 0;
  if (inserted && alert) alert({ severity: "ERROR", ds: "conflict", path, detail: { exV, incV, exHash, incHash } });
  return inserted;
}

export async function compareEcho(pg: PgQueryable, args: { path: string; split: Pick<SplitPathResult, "collection" | "parent_path" | "id">; readResult: ReadDocResult; alert?: (e: AlertEvent) => void }): Promise<{ result: "echo_match" | "echo_mismatch" }> {
  const { path, split, readResult, alert } = args;
  const docRes = await pg.query<{ data: unknown }>("SELECT data FROM fs.docs WHERE collection = $1 AND parent_path = $2 AND id = $3;", [split.collection, split.parent_path, split.id]);
  const pgExists = docRes.rows.length > 0;
  const pgHash = pgExists ? createHash("sha256").update(canonicalJson(docRes.rows[0]?.data)).digest("hex") : "";
  const fsExists = readResult.exists;
  const fsHash = fsExists ? readResult.hash : "";
  if (pgExists === fsExists && pgHash === fsHash) return { result: "echo_match" };
  await recordViolation(pg, "ECHO_MISMATCH", path, { pgExists, fsExists, pgHash, fsHash }, alert);
  return { result: "echo_mismatch" };
}

export async function applyToPg(pg: PgPool, args: { path: string; split: Pick<SplitPathResult, "collection" | "parent_path" | "id">; readResult: ReadDocResult; controlBefore: { n: number; primary: string }; alert?: (e: AlertEvent) => void }): Promise<{ result: ReplResultCode }> {
  const { path, split, readResult, controlBefore, alert } = args;
  const client = await pg.connect();
  try {
    await client.query("BEGIN;");
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1));", [path]);
    const ctrlRes = await client.query<{ value: unknown }>("SELECT value FROM fs.meta WHERE key = 'control';");
    if (!ctrlRes.rows[0]) throw new ReplControlError("RECORD_MISSING");
    const control = parseControl(ctrlRes.rows[0].value);
    if (!control) throw new ReplControlError("RECORD_INVALID");
    if (control.protocol !== DS_PROTOCOL) throw new ReplControlError("PROTOCOL");
    if (control.primary !== controlBefore.primary || control.n !== controlBefore.n) throw new ReplStateChangedError("PRIMARY_OR_N_CHANGED");

    if (control.primary === "supabase") {
      const echoRes = await compareEcho(client, { path, split, readResult, alert });
      await client.query("COMMIT;");
      return { result: echoRes.result };
    }

    const docRow = await client.query<{ src_n: string | number | null; src_us: string | number | null; doc_hash: string }>("SELECT (ds_src_v).n AS src_n, (ds_src_v).us AS src_us, doc_hash FROM fs.docs WHERE collection = $1 AND parent_path = $2 AND id = $3;", [split.collection, split.parent_path, split.id]);
    const tombRow = await client.query<{ tomb_n: string | number; tomb_us: string | number }>("SELECT (fwd_v).n AS tomb_n, (fwd_v).us AS tomb_us FROM ds.tombstones WHERE path = $1;", [path]);

    let existing: VersionDocRef | null = null;
    const hasLive = docRow.rows.length > 0;
    const hasTomb = tombRow.rows.length > 0;
    if (hasLive && hasTomb) {
      const liveV: DsVersion = { n: Number(docRow.rows[0]?.src_n ?? 0), us: Number(docRow.rows[0]?.src_us ?? 0) };
      const tombV: DsVersion = { n: Number(tombRow.rows[0]?.tomb_n), us: Number(tombRow.rows[0]?.tomb_us) };
      existing = compareVersions(liveV, tombV) >= 0 ? { version: liveV, exists: true, hash: docRow.rows[0]?.doc_hash ?? "" } : { version: tombV, exists: false, hash: "" };
    } else if (hasLive) {
      existing = { version: { n: Number(docRow.rows[0]?.src_n ?? 0), us: Number(docRow.rows[0]?.src_us ?? 0) }, exists: true, hash: docRow.rows[0]?.doc_hash ?? "" };
    } else if (hasTomb) {
      existing = { version: { n: Number(tombRow.rows[0]?.tomb_n), us: Number(tombRow.rows[0]?.tomb_us) }, exists: false, hash: "" };
    }

    const incV: DsVersion = { n: control.n, us: readResult.exists ? (readResult.updateUs ?? 0) : readResult.readTimeUs };
    const action = decideApply({ existing, incoming: { version: incV, exists: readResult.exists, hash: readResult.hash } });
    if (action === "stale" || action === "duplicate") {
      await client.query("COMMIT;");
      return { result: action };
    }
    if (action === "tie") {
      await recordConflict(client, path, existing?.version ?? { n: 0, us: 0 }, incV, existing?.hash ?? "", readResult.hash, alert);
      await client.query("COMMIT;");
      return { result: "tie" };
    }

    await client.query("SET LOCAL ds.replicator = 'on';");
    if (readResult.exists) {
      const insDoc = "INSERT INTO fs.docs (collection, parent_path, id, path, data, doc_hash, create_us, update_us, ds_src_v, updated_at) VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7, $8, ROW($9, $10)::ds.ver, clock_timestamp()) ON CONFLICT (collection, parent_path, id) DO UPDATE SET path = EXCLUDED.path, data = EXCLUDED.data, doc_hash = EXCLUDED.doc_hash, update_us = EXCLUDED.update_us, ds_src_v = EXCLUDED.ds_src_v, updated_at = clock_timestamp();";
      await client.query(insDoc, [split.collection, split.parent_path, split.id, path, JSON.stringify(readResult.data), readResult.hash, readResult.createUs ?? 0, readResult.updateUs ?? 0, incV.n, incV.us]);
      await client.query("COMMIT;");
      return { result: "applied_live" };
    }

    await client.query("DELETE FROM fs.docs WHERE collection = $1 AND parent_path = $2 AND id = $3;", [split.collection, split.parent_path, split.id]);
    const insTomb = "INSERT INTO ds.tombstones (path, fwd_v, deleted_at) VALUES ($1, ROW($2, $3)::ds.ver, clock_timestamp()) ON CONFLICT (path) DO UPDATE SET fwd_v = EXCLUDED.fwd_v, deleted_at = clock_timestamp() WHERE EXCLUDED.fwd_v > ds.tombstones.fwd_v;";
    await client.query(insTomb, [path, incV.n, incV.us]);
    await client.query("COMMIT;");
    return { result: "applied_delete" };
  } catch (err) {
    try { await client.query("ROLLBACK;"); } catch (_e) { void _e; }
    throw err;
  } finally {
    client.release();
  }
}

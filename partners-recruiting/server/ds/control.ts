// DS 복사본 쌍: customer-home/server/ds ↔ partners-recruiting/server/ds — 바이트 동일 유지(partners copyParity.test.ts)

import { DS_PROTOCOL, SUPABASE_PRIMARY_READY, REHEARSAL_MAX_STAY_US } from "./protocol.js";

export type DsStore = "firestore" | "supabase";
export type RehearsalPhase = "to_s" | "on_s" | "back_f";

export interface RehearsalInfo {
  token: string;
  roundTripId: string;
  startedAtUs: number;
  deadlineUs: number;
  phase: RehearsalPhase;
}

export interface ControlRecord {
  n: number;
  primary: DsStore;
  open: boolean;
  frozenAtUs: number | null;
  protocol: number;
  rehearsal: RehearsalInfo | null;
  switching: boolean;
  rehearsalUsed?: string[];
}

export type DsFenceReason =
  | "RECORD_MISSING"
  | "RECORD_INVALID"
  | "PROTOCOL"
  | "NOT_PRIMARY"
  | "CLOSED"
  | "NOT_READY"
  | "REHEARSAL_WINDOW";

export class DsFenceError extends Error {
  readonly reason: DsFenceReason;

  constructor(reason: DsFenceReason) {
    super(`write blocked by ds fence: ${reason}`);
    this.name = "DsFenceError";
    this.reason = reason;
  }
}

const TOKEN_FORMAT = /^REH-\d{8}T\d{4}KST$/;
const ALLOWED_RECORD_KEYS = new Set([
  "n", "primary", "open", "frozenAtUs", "protocol", "rehearsal", "switching", "rehearsalUsed",
]);
const ALLOWED_REHEARSAL_KEYS = new Set([
  "token", "roundTripId", "startedAtUs", "deadlineUs", "phase",
]);

export function parseControl(raw: unknown): ControlRecord | null {
  let obj = raw;
  if (typeof obj === "string") {
    try {
      obj = JSON.parse(obj);
    } catch {
      return null;
    }
  }
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) {
    return null;
  }
  const r = obj as Record<string, unknown>;
  for (const k of Object.keys(r)) {
    if (!ALLOWED_RECORD_KEYS.has(k)) return null;
  }

  if (typeof r.n !== "number" || !Number.isInteger(r.n) || r.n < 0) return null;
  if (r.primary !== "firestore" && r.primary !== "supabase") return null;
  if (typeof r.open !== "boolean") return null;
  if (typeof r.protocol !== "number" || !Number.isInteger(r.protocol)) return null;
  if (typeof r.switching !== "boolean") return null;

  if (r.frozenAtUs !== null) {
    if (typeof r.frozenAtUs !== "number" || !Number.isInteger(r.frozenAtUs) || r.frozenAtUs < 0) {
      return null;
    }
  }

  if (r.rehearsalUsed !== undefined) {
    if (!Array.isArray(r.rehearsalUsed) || !r.rehearsalUsed.every((x) => typeof x === "string")) {
      return null;
    }
  }

  let rehearsal: RehearsalInfo | null = null;
  if (r.rehearsal !== null && r.rehearsal !== undefined) {
    if (typeof r.rehearsal !== "object" || Array.isArray(r.rehearsal)) return null;
    const rh = r.rehearsal as Record<string, unknown>;
    for (const k of Object.keys(rh)) {
      if (!ALLOWED_REHEARSAL_KEYS.has(k)) return null;
    }

    if (typeof rh.token !== "string" || !TOKEN_FORMAT.test(rh.token)) return null;
    if (typeof rh.roundTripId !== "string" || rh.roundTripId.length === 0) return null;

    if (typeof rh.startedAtUs !== "number" || !Number.isInteger(rh.startedAtUs) || rh.startedAtUs < 0 || Number.isNaN(rh.startedAtUs)) {
      return null;
    }
    if (typeof rh.deadlineUs !== "number" || !Number.isInteger(rh.deadlineUs) || rh.deadlineUs < 0 || Number.isNaN(rh.deadlineUs)) {
      return null;
    }
    if (rh.startedAtUs >= rh.deadlineUs) return null;
    if (rh.deadlineUs - rh.startedAtUs > REHEARSAL_MAX_STAY_US) return null;

    if (rh.phase !== "to_s" && rh.phase !== "on_s" && rh.phase !== "back_f") return null;

    rehearsal = {
      token: rh.token,
      roundTripId: rh.roundTripId,
      startedAtUs: rh.startedAtUs,
      deadlineUs: rh.deadlineUs,
      phase: rh.phase,
    };
  } else if (r.rehearsal === undefined) {
    return null;
  }

  return {
    n: r.n,
    primary: r.primary,
    open: r.open,
    frozenAtUs: r.frozenAtUs,
    protocol: r.protocol,
    rehearsal,
    switching: r.switching,
    rehearsalUsed: r.rehearsalUsed as string[] | undefined,
  };
}

export interface DecideWriteOptions {
  record: unknown;
  self: DsStore;
  protocol?: number;
  ready?: boolean;
  nowUs: number | bigint;
}

export type DecideWriteResult =
  | { ok: true; record: ControlRecord }
  | { ok: false; reason: DsFenceReason };

export function decideWrite(opts: DecideWriteOptions): DecideWriteResult {
  const { record, self } = opts;
  if (record === null || record === undefined) {
    return { ok: false, reason: "RECORD_MISSING" };
  }

  const parsed = parseControl(record);
  if (!parsed) {
    return { ok: false, reason: "RECORD_INVALID" };
  }

  const expectedProtocol = opts.protocol ?? DS_PROTOCOL;
  if (parsed.protocol !== expectedProtocol) {
    return { ok: false, reason: "PROTOCOL" };
  }

  if (parsed.primary !== self) {
    return { ok: false, reason: "NOT_PRIMARY" };
  }

  if (!parsed.open) {
    return { ok: false, reason: "CLOSED" };
  }

  if (self === "supabase") {
    const isReady = opts.ready ?? SUPABASE_PRIMARY_READY;
    if (!isReady) {
      if (!parsed.rehearsal) {
        return { ok: false, reason: "NOT_READY" };
      }
      const now = Number(opts.nowUs);
      if (now < parsed.rehearsal.startedAtUs || now >= parsed.rehearsal.deadlineUs) {
        return { ok: false, reason: "REHEARSAL_WINDOW" };
      }
    }
  }

  return { ok: true, record: parsed };
}

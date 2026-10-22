// DS 복사본 쌍: customer-home/server/ds ↔ partners-recruiting/server/ds — 바이트 동일 유지(partners copyParity.test.ts)
import crypto from "node:crypto";

export const INBOX_PRIMARY_TIMEOUT_MS = 4000;
export const INBOX_WRITE_TIMEOUT_MS = 4000;
export const INBOX_MIN_REMAINING_FOR_PRIMARY_MS = 9000;
export const INBOX_FS_DOC_PREFIX = "dsInbox";

export const INBOX_KINDS = [
  "lead",
  "review",
  "portal_message",
  "reschedule",
  "reissue",
  "cancel_request",
  "deletion_request",
  "intake_packet",
  "sensitive",
  "satisfaction",
  "partner_application",
  "lead_survey",
  "agent_lead",
  "agent_confirm",
] as const;

export type InboxKind = (typeof INBOX_KINDS)[number];

export const INBOX_STATUSES = [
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
] as const;

export type InboxStatus = (typeof INBOX_STATUSES)[number];

export interface InboxRow {
  id: string;
  kind: InboxKind;
  payloadHash: string;
  payloadEnc: string;
  refRaw: string | null;
  targetId: string | null;
  status: InboxStatus;
  leaseOwner: string | null;
  leaseGen: number | bigint;
  leaseUntil: Date | string | null;
  heartbeatAt: Date | string | null;
  attempts: number;
  claims: number;
  nextAttemptAt: string | null;
  lastErrorCode: string | null;
  receivedAt: string;
  verified: boolean;
}

export interface InboxAck {
  ok: true;
  id: string;
  mode: "primary" | "inbox";
  receivedAt: string;
}

export class DsInboxInputError extends Error {
  readonly status = 400;
  readonly code = "DS_INBOX_INPUT_INVALID";
  constructor(message: string) {
    super(message);
    this.name = "DsInboxInputError";
  }
}

export class DsKeyReusedError extends Error {
  readonly status = 409;
  readonly code = "DS_KEY_REUSED";
  readonly id: string;
  readonly kind: string;
  constructor(id: string, kind: string, message = "Idempotency key reused with different payload") {
    super(message);
    this.name = "DsKeyReusedError";
    this.id = id;
    this.kind = kind;
  }
}

export class DsUnavailableError extends Error {
  readonly status = 503;
  readonly code: string;
  constructor(code = "DS_UNAVAILABLE", message = "Data store unavailable") {
    super(message);
    this.name = "DsUnavailableError";
    this.code = code;
  }
}

export const UUID_V4_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

export function validateAndNormalizeKey(key: unknown): string {
  if (typeof key !== "string") {
    throw new DsInboxInputError("Idempotency key must be a string");
  }
  const normalized = key.trim().toLowerCase();
  if (!UUID_V4_REGEX.test(normalized)) {
    throw new DsInboxInputError(`Idempotency key must be valid UUID v4: "${key}"`);
  }
  return normalized;
}

export function validateKind(kind: unknown): InboxKind {
  if (typeof kind !== "string" || !(INBOX_KINDS as readonly string[]).includes(kind)) {
    throw new DsInboxInputError(`Invalid inbox kind: "${kind}"`);
  }
  return kind as InboxKind;
}

function canonicalize(val: unknown): unknown {
  if (val === null || typeof val !== "object") {
    if (typeof val === "string") {
      return val.normalize("NFC");
    }
    return val;
  }
  if (Array.isArray(val)) {
    return val.map((item) => canonicalize(item));
  }
  if (Object.getPrototypeOf(val) !== Object.prototype) {
    throw new DsInboxInputError("Nested object must be plain object");
  }
  const obj = val as Record<string, unknown>;
  const sortedKeys = Object.keys(obj)
    .filter((k) => obj[k] !== undefined)
    .sort();
  const res: Record<string, unknown> = {};
  for (const k of sortedKeys) {
    res[k.normalize("NFC")] = canonicalize(obj[k]);
  }
  return res;
}

export function canonicalPayloadHash(body: unknown): string {
  if (!body || typeof body !== "object" || Array.isArray(body) || Object.getPrototypeOf(body) !== Object.prototype) {
    throw new DsInboxInputError("Body must be a non-null plain object");
  }
  const cleanObj = canonicalize(body) as Record<string, unknown>;
  if (Object.keys(cleanObj).length === 0) {
    throw new DsInboxInputError("Body must have at least one defined property");
  }
  const jsonStr = JSON.stringify(cleanObj);
  return crypto.createHash("sha256").update(jsonStr, "utf8").digest("hex");
}

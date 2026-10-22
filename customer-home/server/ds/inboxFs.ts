// DS 복사본 쌍: customer-home/server/ds ↔ partners-recruiting/server/ds — 바이트 동일 유지(partners copyParity.test.ts)
import { INBOX_FS_DOC_PREFIX } from "./inboxTypes.js";

export interface FsInboxDocSnapshot {
  exists: boolean;
  data(): Record<string, unknown> | undefined;
  createTime?: { toDate(): Date } | Date | string;
}

export interface FsInboxWriteResult {
  writeTime?: { toDate(): Date } | Date | string;
}

export interface FsInboxDocRef {
  create(data: Record<string, unknown>): Promise<FsInboxWriteResult>;
  get(): Promise<FsInboxDocSnapshot>;
}

export interface FsInboxDb {
  doc(path: string): FsInboxDocRef;
}

export interface FsInboxInsertInput {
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

function extractTime(val: unknown, fallback?: string): string {
  if (val && typeof val === "object" && "toDate" in val && typeof (val as any).toDate === "function") {
    return (val as { toDate(): Date }).toDate().toISOString();
  }
  if (val instanceof Date) {
    return val.toISOString();
  }
  if (typeof val === "string") {
    const d = new Date(val);
    if (!Number.isNaN(d.getTime())) return d.toISOString();
    return val;
  }
  return fallback ?? new Date().toISOString();
}

function isAlreadyExistsError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const e = err as { code?: unknown; message?: unknown };
  return (
    e.code === 6 ||
    e.code === "6" ||
    e.code === "ALREADY_EXISTS" ||
    e.code === "already-exists" ||
    (typeof e.message === "string" && e.message.includes("Already exists"))
  );
}

export async function insertCompareFs(
  db: FsInboxDb,
  row: FsInboxInsertInput,
  options?: { serverNow?: () => string }
): Promise<InboxInsertResult> {
  const docPath = `${INBOX_FS_DOC_PREFIX}/${row.id}`;
  const docRef = db.doc(docPath);
  const nowIso = options?.serverNow ? options.serverNow() : new Date().toISOString();

  const docData: Record<string, unknown> = {
    id: row.id,
    kind: row.kind,
    payloadHash: row.payloadHash,
    payloadEnc: row.payloadEnc,
    refRaw: row.refRaw ?? null,
    targetId: row.targetId ?? null,
    status: "pending",
    leaseOwner: null,
    leaseGen: 0,
    leaseUntil: null,
    heartbeatAt: null,
    attempts: 0,
    receivedAt: nowIso,
    verified: row.verified ?? false,
  };

  try {
    const res = await docRef.create(docData);
    const receivedAt = extractTime(res?.writeTime, nowIso);
    return { outcome: "created", receivedAt };
  } catch (err) {
    if (!isAlreadyExistsError(err)) {
      throw err;
    }
  }

  const snap = await docRef.get();
  const data = snap.data();
  const existingHash = typeof data?.payloadHash === "string" ? data.payloadHash : "";
  const existingReceivedAt = extractTime(
    snap.createTime,
    typeof data?.receivedAt === "string" ? data.receivedAt : nowIso
  );

  const outcome: InboxInsertOutcome = existingHash === row.payloadHash ? "same" : "diff";
  return { outcome, receivedAt: existingReceivedAt };
}

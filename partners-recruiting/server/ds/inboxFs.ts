// DS 복사본 쌍: customer-home/server/ds ↔ partners-recruiting/server/ds — 바이트 동일 유지(partners copyParity.test.ts)
import { Timestamp, FieldValue } from "firebase-admin/firestore";
import { INBOX_FS_DOC_PREFIX } from "./inboxTypes.js";

export interface FsInboxDocSnapshot {
  exists: boolean;
  data(): Record<string, unknown> | undefined;
  createTime?: Timestamp | Date | string;
  readTime?: Timestamp | Date | string;
}

export interface FsInboxWriteResult {
  writeTime?: Timestamp | Date | string;
}

export interface FsInboxDocRef {
  create(data: Record<string, unknown>): Promise<FsInboxWriteResult>;
  get(): Promise<FsInboxDocSnapshot>;
}

export interface FsInboxDb {
  doc(path: string): FsInboxDocRef;
  runTransaction?<T>(fn: (tx: any) => Promise<T>): Promise<T>;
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
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (val instanceof Date) {
    return val.toISOString();
  }
  if (typeof val === "string") {
    const d = new Date(val);
    if (!Number.isNaN(d.getTime())) return d.toISOString();
    return val;
  }
  return fallback ?? "";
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
    claims: 0,
    nextAttemptAt: null,
    lastErrorCode: null,
    receivedAt: FieldValue.serverTimestamp(),
    verified: row.verified ?? false,
  };

  if (db.runTransaction) {
    // 접수함 행 create 와 대상 머리 문서(dsInboxHead) 갱신을 한 트랜잭션으로 — 머리 문서가 첫 읽기
    const headRef = row.targetId ? db.doc(`dsInboxHead/${row.targetId}`) : null;
    const existing = await db.runTransaction(async (tx) => {
      const headSnap = headRef ? await tx.get(headRef) : null;
      const snap: FsInboxDocSnapshot = await tx.get(docRef);
      if (snap.exists) return snap;
      tx.create(docRef, docData);
      if (headRef) tx.set(headRef, nextHead(headSnap?.data(), row.id, toMs(snap.readTime)));
      return null;
    });
    if (existing) return compareExisting(existing, row.payloadHash);
    const saved = await docRef.get();
    return { outcome: "created", receivedAt: extractTime(saved.data()?.receivedAt, extractTime(saved.createTime)) };
  }

  try {
    const res = await docRef.create(docData);
    const receivedAt = extractTime(res?.writeTime);
    return { outcome: "created", receivedAt };
  } catch (err) {
    if (!isAlreadyExistsError(err)) {
      throw err;
    }
  }

  return compareExisting(await docRef.get(), row.payloadHash);
}

function compareExisting(snap: FsInboxDocSnapshot, payloadHash: string): InboxInsertResult {
  const data = snap.data();
  const existingHash = typeof data?.payloadHash === "string" ? data.payloadHash : "";
  const existingReceivedAt = extractTime(
    data?.receivedAt,
    extractTime(snap.createTime)
  );

  const outcome: InboxInsertOutcome = existingHash === payloadHash ? "same" : "diff";
  return { outcome, receivedAt: existingReceivedAt };
}

function toMs(v: unknown): number | null {
  const ms = new Date(extractTime(v)).getTime();
  return Number.isNaN(ms) ? null : ms;
}

// 새 행이 현재 머리보다 앞서면(receivedAt, id 순) 머리를 새 행으로 — 같은 트랜잭션의 서버 시각을 그대로 쓴다.
function nextHead(h: Record<string, unknown> | undefined, id: string, newMs: number | null) {
  const openCount = (Number(h?.openCount) || 0) + 1;
  const headMs = toMs(h?.headReceivedAt);
  const ahead = !h?.headId || headMs === null || (newMs !== null && (newMs < headMs || (newMs === headMs && id < String(h.headId))));
  if (!ahead) return { ...h, openCount };
  return { headId: id, headReceivedAt: FieldValue.serverTimestamp(), headStatus: "pending", openCount };
}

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
  runTransaction<T>(fn: (tx: any) => Promise<T>): Promise<T>;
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
    // 논리 대상 키 — 대상 열이 빈 행(id 가 곧 대상)도 같은 대상 조회에 잡히도록 모든 순서 조회는 이 필드로 한다
    targetKey: row.targetId ?? row.id,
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

  // 접수함 행 create 와 대상 머리 문서(dsInboxHead) 갱신을 한 트랜잭션으로 — 머리 문서가 첫 읽기
  // 대상 키 = 대상 id ?? 자기 id — 대상 열이 빈 행(예: 상담 생성)도 자기 id 를 대상으로 머리 문서에 참여한다(PG 의 coalesce 와 같은 의미)
  const headRef = db.doc(`dsInboxHead/${row.targetId ?? row.id}`);
  const existing = await db.runTransaction(async (tx) => {
    const headSnap = await tx.get(headRef);
    const snap: FsInboxDocSnapshot = await tx.get(docRef);
    if (snap.exists) return snap;
    tx.create(docRef, docData);
    tx.set(headRef, nextHead(headSnap?.data(), row.id, snap.readTime));
    return null;
  });
  if (existing) return compareExisting(existing, row.payloadHash);
  const saved = await docRef.get();
  return { outcome: "created", receivedAt: extractTime(saved.data()?.receivedAt, extractTime(saved.createTime)) };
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

export interface ReceivedKey {
  seconds: number;
  nanoseconds: number;
  id: string;
}

// 접수 시각 → 초·나노초. Timestamp 는 전체 정밀도, Date·ISO 문자열은 밀리초까지만 있다.
export function receivedParts(v: unknown): { seconds: number; nanoseconds: number } | null {
  const t = v as { seconds?: unknown; nanoseconds?: unknown } | null;
  if (t && typeof t.seconds === "number" && typeof t.nanoseconds === "number") {
    return { seconds: t.seconds, nanoseconds: t.nanoseconds };
  }
  const ms = new Date(extractTime(v)).getTime();
  if (Number.isNaN(ms)) return null;
  return { seconds: Math.floor(ms / 1000), nanoseconds: (((ms % 1000) + 1000) % 1000) * 1_000_000 };
}

// 접수 순서: seconds → nanoseconds → 문서 id. 접수함 머리·재생 후보 정렬이 모두 이 함수를 쓴다.
export function compareReceived(a: ReceivedKey, b: ReceivedKey): number {
  if (a.seconds !== b.seconds) return a.seconds - b.seconds;
  if (a.nanoseconds !== b.nanoseconds) return a.nanoseconds - b.nanoseconds;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

// 새 행이 현재 머리보다 앞서면(receivedAt, id 순) 머리를 새 행으로 — 같은 트랜잭션의 서버 시각을 그대로 쓴다.
function nextHead(h: Record<string, unknown> | undefined, id: string, newAt: unknown) {
  const openCount = (Number(h?.openCount) || 0) + 1;
  const head = receivedParts(h?.headReceivedAt);
  const now = receivedParts(newAt);
  const ahead = !h?.headId || head === null || (now !== null && compareReceived({ ...now, id }, { ...head, id: String(h.headId) }) < 0);
  if (!ahead) return { ...h, openCount };
  return { headId: id, headReceivedAt: FieldValue.serverTimestamp(), headStatus: "pending", openCount };
}

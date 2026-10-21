// DS 복사본 쌍: customer-home/server/ds ↔ partners-recruiting/server/ds — 바이트 동일 유지(partners copyParity.test.ts)

import { DS_CONTROL_PATH, FS_TX_MAX_WRITES } from "./protocol.js";
import { decideWrite, DsFenceError } from "./control.js";

export interface FsDocSnapshotLike {
  exists: boolean;
  data(): unknown;
  readTime?: {
    toMillis?(): number;
    seconds?: number;
    nanoseconds?: number;
  };
}

export interface FsDocRefLike {
  path?: string;
  id?: string;
}

export interface FsTransactionLike {
  get(ref: FsDocRefLike): Promise<FsDocSnapshotLike>;
  set(ref: FsDocRefLike, data: unknown, options?: unknown): FsTransactionLike;
  update(ref: FsDocRefLike, data: unknown, ...more: unknown[]): FsTransactionLike;
  delete(ref: FsDocRefLike): FsTransactionLike;
  create?(ref: FsDocRefLike, data: unknown): FsTransactionLike;
}

export interface FsDbLike {
  doc(path: string): FsDocRefLike;
  runTransaction<T>(updateFunction: (tx: FsTransactionLike) => Promise<T>): Promise<T>;
}

export type FsBatchOp =
  | { type: "set"; ref: FsDocRefLike; data: unknown; options?: unknown }
  | { type: "update"; ref: FsDocRefLike; data: unknown }
  | { type: "delete"; ref: FsDocRefLike }
  | { type: "create"; ref: FsDocRefLike; data: unknown };

export class DsBatchTooLargeError extends Error {
  readonly count: number;
  readonly max: number;

  constructor(count: number, max: number = FS_TX_MAX_WRITES) {
    super(`Batch size ${count} exceeds limit of ${max}`);
    this.name = "DsBatchTooLargeError";
    this.count = count;
    this.max = max;
  }
}

export function extractReadTimeUs(snap: FsDocSnapshotLike): number {
  if (snap.readTime) {
    if (typeof snap.readTime.seconds === "number") {
      const s = snap.readTime.seconds;
      const ns = typeof snap.readTime.nanoseconds === "number" ? snap.readTime.nanoseconds : 0;
      return s * 1_000_000 + Math.floor(ns / 1000);
    }
    if (typeof snap.readTime.toMillis === "function") {
      return snap.readTime.toMillis() * 1000;
    }
  }
  return Date.now() * 1000;
}

export interface FsGuardOptions {
  protocol?: number;
  ready?: boolean;
}

export async function fsGuardedTx<T>(
  db: FsDbLike,
  fn: (tx: FsTransactionLike) => Promise<T>,
  opts?: FsGuardOptions
): Promise<T> {
  const runTx = db["runTransaction"].bind(db);
  return runTx(async (tx) => {
    const controlRef = db.doc(DS_CONTROL_PATH);
    const snap = await tx.get(controlRef);
    const rawData = snap.exists ? snap.data() : null;
    const nowUs = extractReadTimeUs(snap);

    const decision = decideWrite({
      record: rawData,
      self: "firestore",
      protocol: opts?.protocol,
      ready: opts?.ready,
      nowUs,
    });

    if (!decision.ok) {
      throw new DsFenceError(decision.reason);
    }

    return fn(tx);
  });
}

export async function fsGuardedBatch(
  db: FsDbLike,
  ops: FsBatchOp[],
  opts?: FsGuardOptions
): Promise<void> {
  if (ops.length > FS_TX_MAX_WRITES) {
    throw new DsBatchTooLargeError(ops.length, FS_TX_MAX_WRITES);
  }

  await fsGuardedTx(
    db,
    async (tx) => {
      for (const op of ops) {
        if (op.type === "set") {
          tx.set(op.ref, op.data, op.options);
        } else if (op.type === "update") {
          tx.update(op.ref, op.data);
        } else if (op.type === "delete") {
          tx.delete(op.ref);
        } else if (op.type === "create") {
          if (typeof tx.create === "function") {
            tx.create(op.ref, op.data);
          } else {
            tx.set(op.ref, op.data);
          }
        }
      }
    },
    opts
  );
}

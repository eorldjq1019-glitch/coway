import { Query, DocumentReference, Firestore, Transaction } from "firebase-admin/firestore";
import type { Express, Request, Response } from "express";
import { getProcessEnv } from "./env.js";
import { recordReads, maybeFlush } from "./readMeter.js";


let totalReads = 0;
let collectionReads: Record<string, number> = {};
let installed = false;

let originalQueryGet: any = null;
let originalDocGet: any = null;
let originalFirestoreGetAll: any = null;
let originalTxGet: any = null;
let originalTxGetAll: any = null;

export function isReadCounterEnabled(): boolean {
  const env = getProcessEnv();
  return env["QA_READ_COUNTER"] === "1" && Boolean(env["FIRESTORE_EMULATOR_HOST"]);
}

export function isReadMeterEnabled(): boolean {
  const env = getProcessEnv();
  return (
    env["NODE_ENV"] === "production" &&
    env["READ_METER"] !== "0" &&
    !env["FIRESTORE_EMULATOR_HOST"]
  );
}

export function getReadCounts(): { total: number; byCollection: Record<string, number> } {
  return {
    total: totalReads,
    byCollection: { ...collectionReads },
  };
}

export function resetReadCounts(): void {
  totalReads = 0;
  collectionReads = {};
}

export function addReads(collection: string, count: number): void {
  if (count <= 0) {
    if (collection && collectionReads[collection] === undefined) {
      collectionReads[collection] = 0;
    }
    return;
  }
  totalReads += count;
  const col = collection || "unknown";
  collectionReads[col] = (collectionReads[col] || 0) + count;
  if (isReadMeterEnabled()) {
    recordReads(count);
  }
}

function extractCollectionFromDoc(ref: any): string {
  if (!ref) return "unknown";
  if (ref.parent && typeof ref.parent.id === "string") return ref.parent.id;
  if (typeof ref.path === "string") return ref.path.split("/")[0] || "unknown";
  return "unknown";
}

function extractCollectionFromQuery(query: any): string {
  if (!query) return "unknown";
  if (typeof query.id === "string" && query.id) return query.id;
  if (query._queryOptions?.collectionId) return String(query._queryOptions.collectionId);
  if (query._resourcePath?.segments?.length) return query._resourcePath.segments[0];
  if (typeof query.path === "string") return query.path.split("/")[0] || "unknown";
  return "unknown";
}

export function installReadCounter(_firestoreInstance?: any): void {
  if (!isReadCounterEnabled() && !isReadMeterEnabled()) return;
  if (installed) return;
  installed = true;

  originalQueryGet = Query.prototype.get;
  Query.prototype.get = async function (this: any, ...args: any[]) {
    const snapshot = await originalQueryGet.apply(this, args);
    const count = typeof snapshot?.size === "number" ? snapshot.size : 0;
    const col = extractCollectionFromQuery(this);
    addReads(col, count);
    if (isReadMeterEnabled()) {
      maybeFlush().catch(() => null);
    }
    return snapshot;
  };

  originalDocGet = DocumentReference.prototype.get;
  DocumentReference.prototype.get = async function (this: any, ...args: any[]) {
    const snapshot = await originalDocGet.apply(this, args);
    const col = extractCollectionFromDoc(this);
    addReads(col, 1);
    if (isReadMeterEnabled()) {
      maybeFlush().catch(() => null);
    }
    return snapshot;
  };

  originalFirestoreGetAll = Firestore.prototype.getAll;
  Firestore.prototype.getAll = async function (this: any, ...args: any[]) {
    const snapshots = await originalFirestoreGetAll.apply(this, args);
    if (Array.isArray(snapshots)) {
      for (const snap of snapshots) {
        const col = extractCollectionFromDoc(snap?.ref);
        addReads(col, 1);
      }
    }
    if (isReadMeterEnabled()) {
      maybeFlush().catch(() => null);
    }
    return snapshots;
  };

  originalTxGet = Transaction.prototype.get;
  Transaction.prototype.get = async function (this: any, refOrQuery: any, ...args: any[]) {
    const res = await originalTxGet.apply(this, [refOrQuery, ...args]);
    if (res && typeof res.size === "number") {
      const col = extractCollectionFromQuery(refOrQuery);
      addReads(col, res.size);
    } else {
      const col = extractCollectionFromDoc(res?.ref || refOrQuery);
      addReads(col, 1);
    }
    if (isReadMeterEnabled()) {
      maybeFlush().catch(() => null);
    }
    return res;
  };

  originalTxGetAll = Transaction.prototype.getAll;
  Transaction.prototype.getAll = async function (this: any, ...args: any[]) {
    const snapshots = await originalTxGetAll.apply(this, args);
    if (Array.isArray(snapshots)) {
      for (const snap of snapshots) {
        const col = extractCollectionFromDoc(snap?.ref);
        addReads(col, 1);
      }
    }
    if (isReadMeterEnabled()) {
      maybeFlush().catch(() => null);
    }
    return snapshots;
  };
}

export function uninstallReadCounter(): void {
  if (!installed) return;
  if (originalQueryGet) Query.prototype.get = originalQueryGet;
  if (originalDocGet) DocumentReference.prototype.get = originalDocGet;
  if (originalFirestoreGetAll) Firestore.prototype.getAll = originalFirestoreGetAll;
  if (originalTxGet) Transaction.prototype.get = originalTxGet;
  if (originalTxGetAll) Transaction.prototype.getAll = originalTxGetAll;
  installed = false;
}

export function readCounterRoutes(app: Express): void {
  if (!isReadCounterEnabled()) return;
  app.get("/api/__qa/reads", (_req: Request, res: Response) => {
    res.json(getReadCounts());
  });
  app.post("/api/__qa/reads/reset", async (_req: Request, res: Response) => {
    const { clearAllServerCaches } = await import("./qaCacheReset.js");
    clearAllServerCaches();
    resetReadCounts();
    res.json({ ok: true, total: 0, byCollection: {} });
  });
}

import crypto from "node:crypto";
import { Timestamp, FieldValue, FieldPath } from "firebase-admin/firestore";
import {
  type InboxReplayPort, type ReplayRow, type ClaimResult, type ReplayOutcome,
  BLOCKING_STATUSES, ReplayNotBlockingError,
} from "./types.js";
import { decideClaim, compareReplayRowOrder } from "./select.js";
import { validateResolveInput } from "./resolve.js";
import { extractReadTimeUs } from "../fsGuard.js";

export interface FsReplayDb {
  doc(path: string): any; collection(path: string): any;
  runTransaction<T>(updateFunction: (tx: any) => Promise<T>): Promise<T>;
}

const toUs = (v: any): number | null => {
  if (!v) return null;
  if (v instanceof Timestamp) return v.seconds * 1_000_000 + Math.floor(v.nanoseconds / 1000);
  const ms = v instanceof Date ? v.getTime() : new Date(v).getTime();
  return Number.isNaN(ms) ? null : ms * 1000;
};

export function parseDocToRow(data: any): ReplayRow {
  return {
    id: data.id, kind: data.kind, targetId: data.targetId ?? null,
    receivedAtUs: toUs(data.receivedAt) ?? 0, status: data.status,
    attempts: data.attempts ?? 0, claims: data.claims ?? 0, leaseGen: Number(data.leaseGen ?? 0),
    leaseOwner: data.leaseOwner ?? null, leaseUntilUs: toUs(data.leaseUntil),
    nextAttemptAtUs: toUs(data.nextAttemptAt), payloadEnc: data.payloadEnc ?? "",
    payloadHash: data.payloadHash ?? "", refRaw: data.refRaw ?? null, verified: data.verified ?? false,
  };
}

function buildOutcomeUpdates(outcome: ReplayOutcome, curAttempts: number): Record<string, any> {
  const base = { claims: 0, leaseOwner: null, leaseUntil: null };
  if (outcome.status === "done" || outcome.status === "superseded") return { ...base, status: outcome.status };
  if (outcome.status === "rejected" || outcome.status === "conflict") return { ...base, status: outcome.status, lastErrorCode: outcome.code };
  if (outcome.status === "retry") {
    return { ...base, status: "pending", attempts: curAttempts + 1, lastErrorCode: outcome.code, nextAttemptAt: Timestamp.fromMillis(Math.floor(outcome.nextAttemptAtUs / 1000)) };
  }
  if (outcome.status === "failed") return { ...base, status: "failed", attempts: curAttempts + 1, lastErrorCode: outcome.code };
  return { ...base, status: "pending" };
}

export function createInboxReplayFs(db: FsReplayDb): InboxReplayPort {
  return {
    side: "fs",
    async nowUs(): Promise<number> { return Date.now() * 1000; },

    async listReplayable({ limit }: { limit: number }): Promise<ReplayRow[]> {
      const nowTimestamp = Timestamp.now(), docId = FieldPath.documentId();
      const [qNull, qDue, qExpired] = await Promise.all([
        db.collection("dsInbox").where("status", "==", "pending").where("nextAttemptAt", "==", null).orderBy("receivedAt").orderBy(docId).limit(limit).get(),
        db.collection("dsInbox").where("status", "==", "pending").where("nextAttemptAt", "<=", nowTimestamp).orderBy("nextAttemptAt").orderBy("receivedAt").orderBy(docId).limit(limit).get(),
        db.collection("dsInbox").where("status", "==", "processing").where("leaseUntil", "<", nowTimestamp).orderBy("leaseUntil").orderBy("receivedAt").orderBy(docId).limit(limit).get(),
      ]);
      const seen = new Map<string, ReplayRow>();
      for (const snap of [qNull, qDue, qExpired]) {
        for (const doc of snap.docs) if (!seen.has(doc.id)) seen.set(doc.id, parseDocToRow(doc.data()));
      }
      const rows = Array.from(seen.values());
      rows.sort(compareReplayRowOrder);
      return rows.slice(0, limit);
    },

    async claim({ id, owner, leaseMs, targetId }: { id: string; owner: string; leaseMs: number; targetId?: string | null }): Promise<ClaimResult> {
      return db.runTransaction(async (tx: any) => {
        let headRef: any = null, headSnap: any = null;
        if (targetId) { headRef = db.doc(`dsInboxHead/${targetId}`); headSnap = await tx.get(headRef); }
        const rowRef = db.doc(`dsInbox/${id}`), snap = await tx.get(rowRef);
        if (!snap.exists) return { kind: "lost" };
        const row = parseDocToRow(snap.data());
        if (targetId !== undefined && (targetId ?? null) !== (row.targetId ?? null)) return { kind: "lost" };
        if (!targetId && row.targetId) { headRef = db.doc(`dsInboxHead/${row.targetId}`); headSnap = await tx.get(headRef); }
        const nowUs = extractReadTimeUs(snap);
        let priorRows: ReplayRow[] = [], head = headSnap?.exists ? headSnap.data() : null;
        if (headRef) {
          if (head?.headId && head.headId !== id) {
            priorRows = [{ id: head.headId, status: head.headStatus, receivedAtUs: toUs(head.headReceivedAt) ?? 0 } as any];
          } else if (!head) {
            const qE = await tx.get(db.collection("dsInbox").where("targetId", "==", row.targetId).where("status", "in", ["pending", "processing", "blocked_by_prior", "failed", "conflict", "rejected", "poison"]).orderBy("receivedAt").orderBy(FieldPath.documentId()).limit(1));
            if (qE.docs.length > 0 && qE.docs[0].id !== id) {
              const eDoc = qE.docs[0];
              head = { headId: eDoc.id, headReceivedAt: eDoc.data().receivedAt, headStatus: eDoc.data().status, openCount: 1 };
              tx.set(headRef, head);
              priorRows = [parseDocToRow(eDoc.data())];
            } else { head = { headId: id, headReceivedAt: snap.data().receivedAt, headStatus: "processing", openCount: 1 }; }
          }
        }
        const decision = decideClaim(row, priorRows, nowUs);
        if (decision.kind === "lost" || decision.kind === "prior_open") return decision;
        if (decision.kind === "prior_blocking") {
          if (row.status === "pending") tx.update(rowRef, { status: "blocked_by_prior" });
          return decision;
        }
        if (decision.kind === "poison") {
          tx.update(rowRef, { status: "poison" });
          if (headRef) tx.set(headRef, { headId: id, headReceivedAt: snap.data().receivedAt, headStatus: "poison", openCount: head?.openCount ?? 1 });
          return decision;
        }
        const newGen = row.leaseGen + 1, newClaims = row.claims + 1, leaseUntilUs = nowUs + leaseMs * 1000;
        tx.update(rowRef, {
          status: "processing", leaseOwner: owner, leaseGen: newGen,
          leaseUntil: Timestamp.fromMillis(Math.floor(leaseUntilUs / 1000)),
          heartbeatAt: FieldValue.serverTimestamp(), claims: newClaims,
        });
        if (headRef) tx.set(headRef, { headId: id, headReceivedAt: snap.data().receivedAt, headStatus: "processing", openCount: head?.openCount ?? 1, touchedAt: FieldValue.serverTimestamp() });
        return { kind: "claimed", gen: newGen, leaseUntilUs, claims: newClaims };
      });
    },

    async heartbeat({ id, owner, gen, leaseMs }): Promise<boolean> {
      return db.runTransaction(async (tx: any) => {
        const rowRef = db.doc(`dsInbox/${id}`), snap = await tx.get(rowRef);
        if (!snap.exists) return false;
        const data = snap.data();
        if (data.status !== "processing" || data.leaseOwner !== owner || Number(data.leaseGen) !== gen) return false;
        const nowUs = extractReadTimeUs(snap);
        tx.update(rowRef, { leaseUntil: Timestamp.fromMillis(Math.floor((nowUs + leaseMs * 1000) / 1000)), heartbeatAt: FieldValue.serverTimestamp() });
        return true;
      });
    },

    async complete({ id, owner, gen, outcome }): Promise<boolean> {
      return db.runTransaction(async (tx: any) => {
        const rowRef = db.doc(`dsInbox/${id}`), snap = await tx.get(rowRef);
        if (!snap.exists) return false;
        const data = snap.data();
        if (data.status !== "processing" || data.leaseOwner !== owner || Number(data.leaseGen) !== gen) return false;
        if (data.targetId) {
          const headRef = db.doc(`dsInboxHead/${data.targetId}`), headSnap = await tx.get(headRef);
          if (outcome.status === "done" || outcome.status === "superseded") {
            const nextSnap = await tx.get(db.collection("dsInbox").where("targetId", "==", data.targetId).where("status", "in", ["pending", "processing", "blocked_by_prior"]).orderBy("receivedAt").orderBy(FieldPath.documentId()).limit(2));
            const nextDocs = nextSnap.docs.filter((d: any) => d.id !== id);
            if (nextDocs.length > 0) {
              const nDoc = nextDocs[0];
              tx.set(headRef, { headId: nDoc.id, headReceivedAt: nDoc.data().receivedAt, headStatus: nDoc.data().status, openCount: (headSnap.data()?.openCount ?? 1) - 1 });
            } else { tx.set(headRef, { headId: null, headReceivedAt: null, headStatus: outcome.status, openCount: 0 }); }
          } else if ((BLOCKING_STATUSES as Set<string>).has(outcome.status)) {
            tx.set(headRef, { headId: id, headReceivedAt: data.receivedAt, headStatus: outcome.status, openCount: headSnap.data()?.openCount ?? 1 });
          } else {
            tx.set(headRef, { headId: id, headReceivedAt: data.receivedAt, headStatus: "pending", openCount: headSnap.data()?.openCount ?? 1 });
          }
        }
        tx.update(rowRef, buildOutcomeUpdates(outcome, data.attempts ?? 0));
        return true;
      });
    },

    async resolve({ id, resolution, actor, note }): Promise<{ released: string[] }> {
      const valid = validateResolveInput({ id, resolution, actor, note });
      const allReleased: string[] = [], BATCH_SIZE = 400;
      let isFirst = true, targetId: string | null = null, hasMore = true;
      while (hasMore) {
        const batch = await db.runTransaction(async (tx: any) => {
          let headRef: any = null;
          if (targetId) { headRef = db.doc(`dsInboxHead/${targetId}`); await tx.get(headRef); }
          const rowRef = db.doc(`dsInbox/${valid.id}`), snap = await tx.get(rowRef);
          if (!snap.exists) throw new Error(`Row not found: ${valid.id}`);
          const row = parseDocToRow(snap.data());
          if (isFirst) {
            if (!BLOCKING_STATUSES.has(row.status)) throw new ReplayNotBlockingError(`Row is not blocking: ${row.status}`);
            targetId = row.targetId;
            if (targetId && !headRef) { headRef = db.doc(`dsInboxHead/${targetId}`); await tx.get(headRef); }
          }
          let batchRel: string[] = [], firstRelDoc: any = null;
          if (targetId) {
            const q = await tx.get(db.collection("dsInbox").where("targetId", "==", targetId).where("status", "==", "blocked_by_prior").orderBy("receivedAt").orderBy(FieldPath.documentId()).limit(BATCH_SIZE));
            batchRel = q.docs.map((d: any) => d.id);
            if (q.docs.length > 0) firstRelDoc = q.docs[0];
          }
          if (isFirst) {
            tx.update(rowRef, { status: valid.resolution, claims: 0 });
            if (headRef) {
              if (firstRelDoc) tx.set(headRef, { headId: firstRelDoc.id, headReceivedAt: firstRelDoc.data().receivedAt, headStatus: "pending", openCount: 1 });
              else tx.set(headRef, { headId: null, headReceivedAt: null, headStatus: valid.resolution, openCount: 0 });
            }
          }
          for (const relId of batchRel) tx.update(db.doc(`dsInbox/${relId}`), { status: "pending" });
          const auditUuid = crypto.randomUUID();
          tx.create(db.doc(`dsInboxAudit/${auditUuid}`), {
            inboxId: valid.id, actor: valid.actor, note: valid.note ?? null,
            fromStatus: isFirst ? row.status : "blocked_by_prior", toStatus: isFirst ? valid.resolution : "pending",
            releasedIds: batchRel, at: FieldValue.serverTimestamp(),
          });
          return batchRel;
        });
        allReleased.push(...batch);
        isFirst = false;
        if (!targetId || batch.length < BATCH_SIZE) hasMore = false;
      }
      return { released: allReleased };
    },
  };
}

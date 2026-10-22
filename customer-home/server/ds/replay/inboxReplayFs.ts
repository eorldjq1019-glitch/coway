import crypto from "node:crypto";
import { Timestamp, FieldValue } from "firebase-admin/firestore";
import {
  type InboxReplayPort,
  type ReplayRow,
  type ClaimResult,
  type ReplayOutcome,
  BLOCKING_STATUSES,
  ReplayNotBlockingError,
  ReplayResolveTooLargeError,
} from "./types.js";
import { decideClaim, releasableAfterResolve, compareReplayRowOrder } from "./select.js";
import { validateResolveInput } from "./resolve.js";
import { extractReadTimeUs } from "../fsGuard.js";

export interface FsReplayDb {
  doc(path: string): any;
  collection(path: string): any;
  runTransaction<T>(updateFunction: (tx: any) => Promise<T>): Promise<T>;
}

export function parseDocToRow(data: any): ReplayRow {
  const toUs = (v: any): number | null => {
    if (!v) return null;
    if (v instanceof Timestamp) return v.seconds * 1_000_000 + Math.floor(v.nanoseconds / 1000);
    const ms = v instanceof Date ? v.getTime() : new Date(v).getTime();
    return Number.isNaN(ms) ? null : ms * 1000;
  };
  return {
    id: data.id, kind: data.kind, targetId: data.targetId ?? null,
    receivedAtUs: toUs(data.receivedAt) ?? 0, status: data.status,
    attempts: data.attempts ?? 0, claims: data.claims ?? 0,
    leaseGen: Number(data.leaseGen ?? 0), leaseOwner: data.leaseOwner ?? null,
    leaseUntilUs: toUs(data.leaseUntil), nextAttemptAtUs: toUs(data.nextAttemptAt),
    payloadEnc: data.payloadEnc ?? "", payloadHash: data.payloadHash ?? "", refRaw: data.refRaw ?? null, verified: data.verified ?? false,
  };
}

function buildOutcomeUpdates(outcome: ReplayOutcome, curAttempts: number): Record<string, any> {
  const base = { claims: 0, leaseOwner: null, leaseUntil: null };
  if (outcome.status === "done" || outcome.status === "superseded") return { ...base, status: outcome.status };
  if (outcome.status === "rejected" || outcome.status === "conflict") return { ...base, status: outcome.status, lastErrorCode: outcome.code };
  if (outcome.status === "retry") {
    return {
      ...base, status: "pending", attempts: curAttempts + 1, lastErrorCode: outcome.code,
      nextAttemptAt: Timestamp.fromMillis(Math.floor(outcome.nextAttemptAtUs / 1000)),
    };
  }
  if (outcome.status === "failed") return { ...base, status: "failed", attempts: curAttempts + 1, lastErrorCode: outcome.code };
  return { ...base, status: "pending" };
}

export function createInboxReplayFs(db: FsReplayDb): InboxReplayPort {
  return {
    side: "fs",
    async nowUs(): Promise<number> { return Date.now() * 1000; },

    async listReplayable({ limit }: { limit: number }): Promise<ReplayRow[]> {
      const nowTimestamp = Timestamp.now();
      const [qNull, qDue, qExpired] = await Promise.all([
        db.collection("dsInbox").where("status", "==", "pending").where("nextAttemptAt", "==", null).limit(limit).get(),
        db.collection("dsInbox").where("status", "==", "pending").where("nextAttemptAt", "<=", nowTimestamp).limit(limit).get(),
        db.collection("dsInbox").where("status", "==", "processing").where("leaseUntil", "<", nowTimestamp).limit(limit).get(),
      ]);
      const seen = new Map<string, ReplayRow>();
      for (const snap of [qNull, qDue, qExpired]) {
        for (const doc of snap.docs) if (!seen.has(doc.id)) seen.set(doc.id, parseDocToRow(doc.data()));
      }
      const rows = Array.from(seen.values());
      rows.sort(compareReplayRowOrder);
      return rows.slice(0, limit);
    },

    async claim({ id, owner, leaseMs }: { id: string; owner: string; leaseMs: number }): Promise<ClaimResult> {
      return db.runTransaction(async (tx: any) => {
        const rowRef = db.doc(`dsInbox/${id}`);
        const snap = await tx.get(rowRef);
        if (!snap.exists) return { kind: "lost" };
        const row = parseDocToRow(snap.data());
        let headRef: any = null;
        let priorRows: ReplayRow[] = [];
        if (row.targetId) {
          headRef = db.doc(`dsInboxHead/${row.targetId}`);
          await tx.get(headRef);
          const qSnap = await tx.get(db.collection("dsInbox").where("targetId", "==", row.targetId).limit(500));
          priorRows = qSnap.docs.map((d: any) => parseDocToRow(d.data()));
        }
        const nowUs = extractReadTimeUs(snap);
        const decision = decideClaim(row, priorRows, nowUs);
        if (decision.kind === "lost" || decision.kind === "prior_open") return decision;
        if (decision.kind === "prior_blocking") {
          if (row.status === "pending") tx.update(rowRef, { status: "blocked_by_prior" });
          return decision;
        }
        if (decision.kind === "poison") {
          tx.update(rowRef, { status: "poison" });
          return decision;
        }
        const newGen = row.leaseGen + 1;
        const newClaims = row.claims + 1;
        const leaseUntilUs = nowUs + leaseMs * 1000;
        tx.update(rowRef, {
          status: "processing", leaseOwner: owner, leaseGen: newGen,
          leaseUntil: Timestamp.fromMillis(Math.floor(leaseUntilUs / 1000)),
          heartbeatAt: FieldValue.serverTimestamp(), claims: newClaims,
        });
        if (headRef) tx.set(headRef, { touchedAt: FieldValue.serverTimestamp() });
        return { kind: "claimed", gen: newGen, leaseUntilUs, claims: newClaims };
      });
    },

    async heartbeat({ id, owner, gen, leaseMs }): Promise<boolean> {
      return db.runTransaction(async (tx: any) => {
        const rowRef = db.doc(`dsInbox/${id}`);
        const snap = await tx.get(rowRef);
        if (!snap.exists) return false;
        const data = snap.data();
        if (data.status !== "processing" || data.leaseOwner !== owner || Number(data.leaseGen) !== gen) return false;
        const nowUs = extractReadTimeUs(snap);
        tx.update(rowRef, {
          leaseUntil: Timestamp.fromMillis(Math.floor((nowUs + leaseMs * 1000) / 1000)),
          heartbeatAt: FieldValue.serverTimestamp(),
        });
        return true;
      });
    },

    async complete({ id, owner, gen, outcome }): Promise<boolean> {
      return db.runTransaction(async (tx: any) => {
        const rowRef = db.doc(`dsInbox/${id}`);
        const snap = await tx.get(rowRef);
        if (!snap.exists) return false;
        const data = snap.data();
        if (data.status !== "processing" || data.leaseOwner !== owner || Number(data.leaseGen) !== gen) return false;
        tx.update(rowRef, buildOutcomeUpdates(outcome, data.attempts ?? 0));
        return true;
      });
    },

    async resolve({ id, resolution, actor, note }): Promise<{ released: string[] }> {
      const valid = validateResolveInput({ id, resolution, actor, note });
      const auditUuid = crypto.randomUUID();
      return db.runTransaction(async (tx: any) => {
        const rowRef = db.doc(`dsInbox/${valid.id}`);
        const snap = await tx.get(rowRef);
        if (!snap.exists) throw new Error(`Row not found: ${valid.id}`);
        const row = parseDocToRow(snap.data());
        if (!BLOCKING_STATUSES.has(row.status)) throw new ReplayNotBlockingError(`Row is not blocking: ${row.status}`);
        let releasable: string[] = [];
        if (row.targetId) {
          const qSnap = await tx.get(db.collection("dsInbox").where("targetId", "==", row.targetId).limit(500));
          const targetRows = qSnap.docs.map((d: any) => parseDocToRow(d.data()));
          if (targetRows.filter((r: any) => r.status === "blocked_by_prior").length > 450) {
            throw new ReplayResolveTooLargeError();
          }
          releasable = releasableAfterResolve(row, targetRows);
        }
        tx.update(rowRef, { status: valid.resolution, claims: 0 });
        for (const relId of releasable) tx.update(db.doc(`dsInbox/${relId}`), { status: "pending" });
        // 감사 기록: 생성 전용 (create only) — 저장소 강제 아님, 강제는 DS36
        tx.create(db.doc(`dsInboxAudit/${auditUuid}`), {
          inboxId: valid.id, actor: valid.actor, note: valid.note ?? null,
          fromStatus: row.status, toStatus: valid.resolution, releasedIds: releasable,
          at: FieldValue.serverTimestamp(),
        });
        return { released: releasable };
      });
    },
  };
}

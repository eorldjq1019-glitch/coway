import crypto from "node:crypto";
import { Timestamp, FieldValue, FieldPath } from "firebase-admin/firestore";
import {
  type InboxReplayPort, type ReplayRow, type ClaimResult, type ReplayOutcome,
  BLOCKING_STATUSES, ReplayNotBlockingError,
} from "./types.js";
import { decideClaim, compareReplayRowOrder, pageRows } from "./select.js";
import { validateResolveInput, planResolveBatch } from "./resolve.js";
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
    id: data.id, kind: data.kind, targetId: data.targetId ?? null, targetKey: typeof data.targetKey === "string" && data.targetKey.trim() !== "" ? data.targetKey : null,
    receivedAtUs: toUs(data.receivedAt) ?? 0, receivedAtNs: data.receivedAt instanceof Timestamp ? data.receivedAt.nanoseconds % 1000 : 0, status: data.status,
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
      const nowUs = toUs(Timestamp.now()) ?? 0;
      const streams = [
        pageRows(db.collection("dsInbox"), "pending", parseDocToRow, (r) => r.targetKey !== null && (r.nextAttemptAtUs === null || r.nextAttemptAtUs <= nowUs)),
        pageRows(db.collection("dsInbox"), "processing", parseDocToRow, (r) => r.targetKey !== null && r.leaseUntilUs !== null && r.leaseUntilUs < nowUs),
      ];
      const pull = async (s: AsyncGenerator<ReplayRow>) => { const r = await s.next(); return r.done ? null : r.value; };
      const heads: (ReplayRow | null)[] = await Promise.all(streams.map(pull));
      const out: ReplayRow[] = [];
      while (out.length < limit) {
        const best = heads.reduce((b, h, i) => (h && (b < 0 || compareReplayRowOrder(h, heads[b] as ReplayRow) < 0) ? i : b), -1);
        const picked = best < 0 ? null : heads[best];
        if (!picked) break;
        out.push(picked);
        heads[best] = await pull(streams[best]);
      }
      return out;
    },
    async claim({ id, owner, leaseMs, targetId }: { id: string; owner: string; leaseMs: number; targetId: string }): Promise<ClaimResult> {
      if (typeof targetId !== "string" || targetId.trim() === "") throw new Error("DS_REPLAY_CLAIM_TARGET_REQUIRED");
      return db.runTransaction(async (tx: any) => {
        const headSnap = await tx.get(db.doc(`dsInboxHead/${targetId}`));
        const rowRef = db.doc(`dsInbox/${id}`), snap = await tx.get(rowRef);
        if (!snap.exists) return { kind: "lost" };
        const row = parseDocToRow(snap.data());
        // 대상 키 = 저장된 targetKey(대상 id ?? 자기 id, PG coalesce 와 같음). 없는 옛 형식 행은 조회·claim·complete·resolve 모두 거부 — 운영 쓰기 미연결이라 0건, 들여오면 백필부터
        if (row.targetKey === null || targetId !== row.targetKey) return { kind: "lost" };
        const headRef = db.doc(`dsInboxHead/${targetId}`);
        const nowUs = extractReadTimeUs(snap);
        let priorRows: ReplayRow[] = [], head = headSnap?.exists ? headSnap.data() : null;
        if (headRef) {
          if (head?.headId && head.headId !== id) {
            priorRows = [{ id: head.headId, status: head.headStatus, receivedAtUs: toUs(head.headReceivedAt) ?? 0 } as any];
          } else if (!head) {
            const qE = await tx.get(db.collection("dsInbox").where("targetKey", "==", targetId).where("status", "in", ["pending", "processing", "blocked_by_prior", "failed", "conflict", "rejected", "poison"]).orderBy("receivedAt").orderBy(FieldPath.documentId()).limit(1));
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
      // 트랜잭션 밖에서 targetId 를 얻고, 트랜잭션 안에서는 head → 행 순으로 읽어 행 targetId 를 재검증한다
      const pre = await db.doc(`dsInbox/${id}`).get();
      if (!pre.exists) return false;
      const targetKey = pre.data().targetKey; if (typeof targetKey !== "string" || targetKey.trim() === "") return false; // 저장된 대상 키(옛 형식 행 거부)
      return db.runTransaction(async (tx: any) => {
        const headRef = db.doc(`dsInboxHead/${targetKey}`);
        const headSnap = await tx.get(headRef);
        const rowRef = db.doc(`dsInbox/${id}`), snap = await tx.get(rowRef);
        if (!snap.exists) return false;
        const data = snap.data();
        if (data.targetKey !== targetKey) return false;
        if (data.status !== "processing" || data.leaseOwner !== owner || Number(data.leaseGen) !== gen) return false;
        if (headRef) {
          if (outcome.status === "done" || outcome.status === "superseded") {
            const nextSnap = await tx.get(db.collection("dsInbox").where("targetKey", "==", targetKey).where("status", "in", ["pending", "processing", "blocked_by_prior"]).orderBy("receivedAt").orderBy(FieldPath.documentId()).limit(2));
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
      const first = await db.doc(`dsInbox/${valid.id}`).get();
      if (!first.exists) throw new Error(`Row not found: ${valid.id}`);
      const firstRow = parseDocToRow(first.data());
      if (!BLOCKING_STATUSES.has(firstRow.status)) throw new ReplayNotBlockingError(`Row is not blocking: ${firstRow.status}`);
      if (firstRow.targetKey === null) throw new Error(`DS_REPLAY_LEGACY_ROW: ${valid.id}`); // 저장된 대상 키로 뒤 건들을 다시 연다
      const targetKey = firstRow.targetKey as string, cursor = [first.data().receivedAt, valid.id], allReleased: string[] = [];
      for (let isFirst = true, more = true; more; isFirst = false) {
        // 분할 트랜잭션마다 head → 행 순으로 읽고 행 대상 키를 재검증한다
        const step = await db.runTransaction(async (tx: any) => {
          const headRef = db.doc(`dsInboxHead/${targetKey}`);
          const headSnap = await tx.get(headRef);
          const rowRef = db.doc(`dsInbox/${valid.id}`), snap = await tx.get(rowRef);
          if (!snap.exists) throw new Error(`Row not found: ${valid.id}`);
          const row = parseDocToRow(snap.data());
          if (row.targetKey !== targetKey) throw new Error("Row targetKey changed");
          if (isFirst && !BLOCKING_STATUSES.has(row.status)) throw new ReplayNotBlockingError(`Row is not blocking: ${row.status}`);
          const plan: any = await planResolveBatch(tx, db.collection("dsInbox"), { targetId: targetKey, id: valid.id, row, cursor, parse: parseDocToRow });
          if (isFirst) tx.update(rowRef, { status: valid.resolution, claims: 0 });
          if (headRef) {
            const nx = plan.nextOpen, prev = Number(headSnap?.data()?.openCount ?? 1);
            const relIds = new Set<string>(plan.rel.map((d: any) => d.id));
            tx.set(headRef, nx
              ? { headId: nx.id, headReceivedAt: nx.data().receivedAt, headStatus: relIds.has(nx.id) ? "pending" : nx.data().status, openCount: Math.max(prev - (isFirst ? 1 : 0), 1) }
              : { headId: null, headReceivedAt: null, headStatus: valid.resolution, openCount: 0 });
          }
          for (const d of plan.rel) tx.update(db.doc(`dsInbox/${d.id}`), { status: "pending" });
          tx.create(db.doc(`dsInboxAudit/${crypto.randomUUID()}`), {
            inboxId: valid.id, actor: valid.actor, note: valid.note ?? null,
            fromStatus: isFirst ? row.status : "blocked_by_prior", toStatus: isFirst ? valid.resolution : "pending",
            releasedIds: plan.rel.map((d: any) => d.id), at: FieldValue.serverTimestamp(),
          });
          return plan;
        });
        allReleased.push(...step.rel.map((d: any) => d.id));
        more = step.more;
      }
      return { released: allReleased };
    },
  };
}

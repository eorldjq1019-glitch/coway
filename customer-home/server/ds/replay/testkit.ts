import crypto from "node:crypto";
import {
  type InboxReplayPort, type ReplayRow, type ClaimResult, type ReplayOutcome,
  BLOCKING_STATUSES, ReplayNotBlockingError,
} from "./types.js";
import { selectReplayable, decideClaim, releasableAfterResolve } from "./select.js";
import { validateResolveInput } from "./resolve.js";

export function createMemoryInboxReplayPort(initialTimeUs = 1000) {
  let currentTimeUs = initialTimeUs;
  const store = new Map<string, ReplayRow>();
  const audits: any[] = [];
  let injectAuditFailure = false;

  const port: InboxReplayPort = {
    side: "fs",
    async nowUs() { return currentTimeUs; },
    async listReplayable({ limit }) {
      return selectReplayable(Array.from(store.values()), currentTimeUs, limit);
    },
    async claim({ id, owner, leaseMs, targetId }): Promise<ClaimResult> {
      if (typeof targetId !== "string" || targetId.trim() === "") throw new Error("DS_REPLAY_CLAIM_TARGET_REQUIRED");
      const row = store.get(id);
      if (!row || targetId !== (row.targetId ?? row.id)) return { kind: "lost" };
      const prior = Array.from(store.values()).filter((r) => (r.targetId ?? r.id) === targetId); // 대상 키 = 대상 id ?? 자기 id(FS targetKey·PG coalesce 와 같음)
      const dec = decideClaim(row, prior, currentTimeUs);
      if (dec.kind === "lost" || dec.kind === "prior_open") return dec;
      if (dec.kind === "prior_blocking") { if (row.status === "pending") row.status = "blocked_by_prior"; return dec; }
      if (dec.kind === "poison") { row.status = "poison"; return dec; }
      row.leaseGen += 1; row.claims += 1; row.leaseOwner = owner;
      row.leaseUntilUs = currentTimeUs + leaseMs * 1000; row.status = "processing";
      return { kind: "claimed", gen: row.leaseGen, leaseUntilUs: row.leaseUntilUs, claims: row.claims };
    },
    async heartbeat({ id, owner, gen, leaseMs }) {
      const r = store.get(id);
      if (!r || r.status !== "processing" || r.leaseOwner !== owner || r.leaseGen !== gen) return false;
      r.leaseUntilUs = currentTimeUs + leaseMs * 1000; return true;
    },
    async complete({ id, owner, gen, outcome }: { id: string; owner: string; gen: number; outcome: ReplayOutcome }) {
      const r = store.get(id);
      if (!r || r.status !== "processing" || r.leaseOwner !== owner || r.leaseGen !== gen) return false;
      r.claims = 0; r.leaseOwner = null; r.leaseUntilUs = null;
      if (outcome.status === "retry") { r.status = "pending"; r.attempts++; r.nextAttemptAtUs = outcome.nextAttemptAtUs; }
      else if (outcome.status === "failed") { r.status = "failed"; r.attempts++; }
      else if (outcome.status === "released") { r.status = "pending"; }
      else { r.status = outcome.status; }
      return true;
    },
    async resolve({ id, resolution, actor, note }) {
      const valid = validateResolveInput({ id, resolution, actor, note });
      const row = store.get(valid.id);
      if (!row) throw new Error("Not found");
      if (!BLOCKING_STATUSES.has(row.status)) throw new ReplayNotBlockingError(`Not blocking: ${row.status}`);
      const key = row.targetId ?? row.id, tRows = Array.from(store.values()).filter((r) => (r.targetId ?? r.id) === key);
      const releasable = releasableAfterResolve(row, tRows);
      if (injectAuditFailure) throw new Error("INJECTED_AUDIT_FAILURE");
      const fromStatus = row.status;
      row.status = valid.resolution; row.claims = 0;
      for (const relId of releasable) { const b = store.get(relId); if (b) b.status = "pending"; }
      const BATCH = 400;
      for (let i = 0; i === 0 || i < releasable.length; i += BATCH) {
        const rel = releasable.slice(i, i + BATCH);
        audits.push({ id: crypto.randomUUID(), inboxId: valid.id, actor: valid.actor, note: valid.note ?? null, fromStatus: i === 0 ? fromStatus : "blocked_by_prior", toStatus: i === 0 ? valid.resolution : "pending", releasedIds: rel, at: currentTimeUs });
      }
      return { released: releasable };
    },
  };
  return {
    port, store, audits, get nowUs() { return currentTimeUs; },
    advance(us: number) { currentTimeUs += us; },
    get injectAuditFailure() { return injectAuditFailure; },
    set injectAuditFailure(v: boolean) { injectAuditFailure = v; },
  };
}

function normalizeTimeVal(v: any): any {
  if (v === null || v === undefined) return null;
  if (typeof v.toMillis === "function") return v.toMillis();
  if (v instanceof Date) return v.getTime();
  if (typeof v === "string") { const ms = new Date(v).getTime(); return Number.isNaN(ms) ? v : ms; }
  return v;
}

export function createFakeOptimisticFsDb(initialTimeUs = 1000) {
  let currentTimeUs = initialTimeUs;
  const store = new Map<string, { data: any; version: number }>();
  const firstGets: string[] = [];
  let failAuditCreate = false, strictHeadFirst = false;
  const isDocId = (o: any) => o.field === "__name__" || typeof o.field !== "string";
  const valOf = (o: any, id: string, data: any) => (isDocId(o) ? id : normalizeTimeVal(data[o.field]));
  const cmpV = (a: any, b: any) => (a === b ? 0 : a == null ? -1 : b == null ? 1 : a < b ? -1 : 1);
  const db = {
    doc: (p: string) => ({
      path: p, id: p.split("/").pop(),
      async get() { const it = store.get(p); return { exists: !!it, data: () => (it ? { ...it.data } : undefined) }; },
    }),
    collection(col: string) {
      const createQuery = (filters: any[] = [], limitCount?: number, orders: any[] = [], cursor?: any[]): any => ({
        isQuery: true,
        where(field: string, op: string, val: any) { return createQuery([...filters, { field, op, val }], limitCount, orders, cursor); },
        orderBy(field: any, dir: string = "asc") { return createQuery(filters, limitCount, [...orders, { field, dir }], cursor); },
        limit(n: number) { return createQuery(filters, n, orders, cursor); },
        startAfter(...vals: any[]) { return createQuery(filters, limitCount, orders, vals); },
        async get() {
          let docs: any[] = [];
          for (const [k, v] of Array.from(store.entries())) {
            if (!k.startsWith(`${col}/`)) continue;
            const ok = filters.every((f) => {
              const dVal = normalizeTimeVal(v.data[f.field]), fVal = normalizeTimeVal(f.val);
              if (f.op === "==") return dVal === fVal;
              if (f.op === "<=") return dVal !== null && dVal !== undefined && dVal <= fVal;
              if (f.op === "<") return dVal !== null && dVal !== undefined && dVal < fVal;
              if (f.op === "in") return Array.isArray(f.val) && f.val.includes(v.data[f.field]);
              return true;
            });
            if (ok) docs.push({ id: k.split("/").pop(), data: () => ({ ...v.data }) });
          }
          docs.sort((a, b) => {
            for (const o of orders) {
              const c = cmpV(valOf(o, a.id, a.data()), valOf(o, b.id, b.data()));
              if (c !== 0) return o.dir === "desc" ? -c : c;
            }
            return 0;
          });
          if (cursor) {
            docs = docs.filter((d) => {
              for (let i = 0; i < orders.length; i++) {
                const c = cmpV(valOf(orders[i], d.id, d.data()), isDocId(orders[i]) ? cursor[i] : normalizeTimeVal(cursor[i]));
                if (c !== 0) return c > 0;
              }
              return false;
            });
          }
          return { docs: limitCount !== undefined ? docs.slice(0, limitCount) : docs };
        },
      });
      return createQuery();
    },
    async runTransaction<T>(updateFunction: (tx: any) => Promise<T>): Promise<T> {
      for (let attempt = 0; attempt < 10; attempt++) {
        const readVersions = new Map<string, number>(), writes: (() => void)[] = [];
        let first = true;
        const tx = {
          async get(refOrQ: any) {
            if (first) {
              first = false; firstGets.push(refOrQ.path ?? "query");
              if (strictHeadFirst && !String(refOrQ.path).startsWith("dsInboxHead/")) throw new Error("FIRST_GET_NOT_HEAD");
            }
            if (refOrQ.isQuery) return refOrQ.get();
            const it = store.get(refOrQ.path);
            readVersions.set(refOrQ.path, it ? it.version : 0);
            return {
              exists: !!it, data: () => (it ? { ...it.data } : undefined),
              readTime: {
                seconds: Math.floor(currentTimeUs / 1_000_000), nanoseconds: (currentTimeUs % 1_000_000) * 1000,
                toMillis: () => Math.floor(currentTimeUs / 1000),
              },
            };
          },
          create(ref: any, data: any) {
            if (failAuditCreate && ref.path.startsWith("dsInboxAudit/")) throw new Error("INJECTED_AUDIT_CREATE_FAILURE");
            writes.push(() => {
              if (store.has(ref.path)) throw new Error("Already exists: " + ref.path);
              store.set(ref.path, { data: { ...data }, version: 1 });
            });
          },
          set(ref: any, data: any) {
            writes.push(() => store.set(ref.path, { data: { ...data }, version: (store.get(ref.path)?.version ?? 0) + 1 }));
          },
          update(ref: any, data: any) {
            writes.push(() => {
              const cur = store.get(ref.path);
              if (!cur) throw new Error("Not found for update: " + ref.path);
              store.set(ref.path, { data: { ...cur.data, ...data }, version: cur.version + 1 });
            });
          },
        };
        try {
          const res = await updateFunction(tx);
          for (const [p, v] of Array.from(readVersions.entries())) {
            if ((store.get(p)?.version ?? 0) !== v) throw new Error(`Optimistic conflict on ${p}`);
          }
          for (const w of writes) w();
          return res;
        } catch (err: any) {
          if (err.message?.includes("Optimistic conflict") && attempt < 9) continue;
          throw err;
        }
      }
      throw new Error("Transaction contention max attempts reached");
    },
  };
  return {
    db, store, firstGets, get nowUs() { return currentTimeUs; },
    advance(us: number) { currentTimeUs += us; },
    set failAuditCreate(v: boolean) { failAuditCreate = v; },
    get failAuditCreate() { return failAuditCreate; },
    set strictHeadFirst(v: boolean) { strictHeadFirst = v; },
  };
}

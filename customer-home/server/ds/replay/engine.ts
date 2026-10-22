import crypto from "node:crypto";
import {
  type InboxReplayPort,
  type FencedRunner,
  type ReplayHandler,
  type AlertPort,
  type ReplayOutcome,
  ReplayFencedError,
  ReplayAbortedError,
  ReplayRejectedError,
  ReplayMarkerMismatchError,
} from "./types.js";
import { decideWrite, DsFenceError } from "../control.js";
import { supersedeDecision } from "./select.js";
import {
  REPLAY_LEASE_MS,
  REPLAY_HEARTBEAT_MS,
  REPLAY_TASK_CAP_MS,
  REPLAY_GRACE_MS,
  REPLAY_DEFAULT_DEADLINE_MS,
  REPLAY_QUERY_LIMIT,
  computeBackoffMs,
  shouldFail,
} from "./policy.js";
import { startHeartbeat } from "./heartbeat.js";

const safeAlert = async (fn: () => void | Promise<void>, k: string, id: string) => {
  try { await fn(); } catch { console.error("alert failed", k, id); }
};

export interface ReplayEngineOptions {
  port: InboxReplayPort;
  fenced: FencedRunner;
  targetStore: "firestore" | "supabase";
  handlers: ReplayHandler[] | Map<string, ReplayHandler>;
  readControl: () => Promise<any>;
  alert: AlertPort;
  functionDeadlineMs?: number; taskCapMs?: number; graceMs?: number; nowMs?: () => number;
  owner?: string; leaseMs?: number; heartbeatIntervalMs?: number;
}

export interface ReplayCycleSummary {
  listed: number; claimed: number; done: number; superseded: number;
  rejected: number; conflict: number; retried: number; failed: number;
  released: number; poisoned: number; blockedMarked: number;
  priorOpen: number; lost: number; blocked?: string;
}

export class ReplayEngine {
  readonly port: InboxReplayPort;
  readonly fenced: FencedRunner;
  readonly targetStore: "firestore" | "supabase";
  readonly handlerMap = new Map<string, ReplayHandler>();
  readonly readControl: () => Promise<any>;
  readonly alert: AlertPort;
  readonly functionDeadlineMs: number;
  readonly taskCapMs: number;
  readonly graceMs: number;
  readonly nowMs: () => number;
  readonly owner: string;
  readonly leaseMs: number;
  readonly heartbeatIntervalMs: number;

  constructor(opts: ReplayEngineOptions) {
    const validStore = (opts.targetStore === "firestore" && opts.fenced.store === "firestore") ||
      (opts.targetStore === "supabase" && opts.fenced.store === "pg");
    if (!validStore) throw new Error(`Target store mismatch: ${opts.targetStore} vs ${opts.fenced.store}`);

    this.port = opts.port; this.fenced = opts.fenced; this.targetStore = opts.targetStore;
    this.readControl = opts.readControl; this.alert = opts.alert;
    this.taskCapMs = opts.taskCapMs ?? REPLAY_TASK_CAP_MS;
    this.graceMs = opts.graceMs ?? REPLAY_GRACE_MS;
    this.functionDeadlineMs = opts.functionDeadlineMs ?? REPLAY_DEFAULT_DEADLINE_MS;
    this.nowMs = opts.nowMs ?? Date.now; this.owner = opts.owner ?? crypto.randomUUID();
    this.leaseMs = opts.leaseMs ?? REPLAY_LEASE_MS;
    this.heartbeatIntervalMs = opts.heartbeatIntervalMs ?? REPLAY_HEARTBEAT_MS;

    if ([this.taskCapMs, this.graceMs, this.functionDeadlineMs, this.leaseMs, this.heartbeatIntervalMs].some(
      (v) => typeof v !== "number" || !Number.isInteger(v) || Number.isNaN(v) || v <= 0
    ) || this.functionDeadlineMs <= this.taskCapMs + this.graceMs || this.leaseMs <= this.heartbeatIntervalMs) {
      throw new Error("Invalid timing budget or deadline configuration");
    }

    const hList = Array.isArray(opts.handlers) ? opts.handlers : Array.from(opts.handlers.values());
    for (const h of hList) this.handlerMap.set(h.kind, h);
  }

  async runCycle(): Promise<ReplayCycleSummary> {
    const summary: ReplayCycleSummary = {
      listed: 0, claimed: 0, done: 0, superseded: 0, rejected: 0, conflict: 0,
      retried: 0, failed: 0, released: 0, poisoned: 0, blockedMarked: 0,
      priorOpen: 0, lost: 0,
    };
    const cycleStartMs = this.nowMs();
    let ctrlRes: any;
    try { ctrlRes = await this.readControl(); } catch { return { ...summary, blocked: "control_unreadable" }; }

    const record = ctrlRes?.record ?? ctrlRes;
    const nowUs = ctrlRes?.nowUs ?? (this.nowMs() * 1000);
    const dec = decideWrite({ record, self: this.targetStore, nowUs });
    if (!dec.ok) {
      if (dec.reason === "NOT_PRIMARY") summary.blocked = "not_target_primary";
      else if (dec.reason === "CLOSED") summary.blocked = "control_closed";
      else summary.blocked = "control_unreadable";
      return summary;
    }

    const rows = await this.port.listReplayable({ limit: REPLAY_QUERY_LIMIT });
    summary.listed = rows.length;

    for (const row of rows) {
      const remaining = this.functionDeadlineMs - (this.nowMs() - cycleStartMs);
      if (remaining < this.taskCapMs + this.graceMs) break;

      const claim = await this.port.claim({ id: row.id, owner: this.owner, leaseMs: this.leaseMs, targetId: row.targetKey ?? row.targetId ?? row.id }); // FS 는 저장된 대상 키가 권위
      if (claim.kind === "lost") { summary.lost++; continue; }
      if (claim.kind === "prior_open") { summary.priorOpen++; continue; }
      if (claim.kind === "prior_blocking") { summary.blockedMarked++; continue; }
      if (claim.kind === "poison") {
        await safeAlert(() => this.alert.poison({ id: row.id, kind: row.kind, code: "POISON_MAX_CLAIMS" }), row.kind, row.id);
        summary.poisoned++; continue;
      }

      summary.claimed++;
      const handler = this.handlerMap.get(row.kind);
      if (!handler) {
        await this.port.complete({ id: row.id, owner: this.owner, gen: claim.gen, outcome: { status: "failed", code: "HANDLER_NOT_FOUND" } });
        summary.failed++; continue;
      }

      const lastAction = await handler.lastCustomerActionAtUs(row);
      if (supersedeDecision(row, lastAction)) {
        await this.port.complete({ id: row.id, owner: this.owner, gen: claim.gen, outcome: { status: "superseded" } });
        summary.superseded++; continue;
      }

      const ctrl = new AbortController();
      let timer: any = null;
      const timeoutPromise = new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          ctrl.abort();
          reject(new Error("TASK_CAP_TIMEOUT"));
        }, this.taskCapMs);
      });

      const hb = startHeartbeat({
        port: this.port, id: row.id, owner: this.owner, gen: claim.gen,
        leaseMs: this.leaseMs, intervalMs: this.heartbeatIntervalMs, onAbort: () => ctrl.abort(),
      });

      let outcome: ReplayOutcome | null = null;
      let stopCycle = false;
      try {
        const fencedFn = <T>(fn: (tx: any) => Promise<T>) =>
          this.fenced.run({ id: row.id, gen: claim.gen, hash: row.payloadHash ?? (row as any).hash, signal: ctrl.signal }, fn);
        const applyPromise = handler.apply(row, { gen: claim.gen, signal: ctrl.signal, fenced: fencedFn });
        const res = await Promise.race([applyPromise, timeoutPromise]);
        outcome = res;
      } catch (err: any) {
        if (err instanceof ReplayRejectedError) outcome = { status: "rejected", code: err.code };
        else if (err instanceof DsFenceError) { outcome = { status: "released" }; stopCycle = true; }
        else if (err instanceof ReplayFencedError || err instanceof ReplayAbortedError) {
          await safeAlert(() => this.alert.fenceStale({ id: row.id, kind: row.kind, code: "FENCE_STALE" }), row.kind, row.id);
          outcome = null;
        } else if (err instanceof ReplayMarkerMismatchError) {
          outcome = { status: "conflict", code: "MARKER_HASH_MISMATCH" };
          await safeAlert(() => this.alert.conflict({ id: row.id, kind: row.kind, code: "MARKER_HASH_MISMATCH" }), row.kind, row.id);
          await safeAlert(() => this.alert.markerMismatch({ id: row.id, kind: row.kind, code: "MARKER_HASH_MISMATCH" }), row.kind, row.id);
        } else if (err?.message === "TASK_CAP_TIMEOUT" || ctrl.signal.aborted) {
          outcome = { status: "retry", code: "TIMEOUT", nextAttemptAtUs: (this.nowMs() + computeBackoffMs(row.attempts)) * 1000 };
        } else if (shouldFail(row.attempts + 1)) {
          outcome = { status: "failed", code: err?.code || "MAX_ATTEMPTS_EXCEEDED" };
        } else {
          outcome = { status: "retry", code: err?.code || "RETRY_ERROR", nextAttemptAtUs: (this.nowMs() + computeBackoffMs(row.attempts)) * 1000 };
        }
      } finally {
        clearTimeout(timer);
        hb.stop();
      }

      if (outcome) {
        await this.port.complete({ id: row.id, owner: this.owner, gen: claim.gen, outcome });
        if (outcome.status === "done") summary.done++;
        else if (outcome.status === "rejected") summary.rejected++;
        else if (outcome.status === "conflict") summary.conflict++;
        else if (outcome.status === "retry") summary.retried++;
        else if (outcome.status === "failed") summary.failed++;
        else if (outcome.status === "released") summary.released++;
      }
      if (stopCycle) break;
    }
    return summary;
  }
}

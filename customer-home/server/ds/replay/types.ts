export const REPLAY_STATUSES = [
  "pending",
  "processing",
  "done",
  "conflict",
  "rejected",
  "superseded",
  "failed",
  "poison",
  "blocked_by_prior",
  "resolved",
] as const;

export type ReplayStatus = (typeof REPLAY_STATUSES)[number];

export const BLOCKING_STATUSES: ReadonlySet<ReplayStatus> = new Set<ReplayStatus>([
  "failed",
  "conflict",
  "rejected",
  "poison",
]);

export const OPEN_STATUSES: ReadonlySet<ReplayStatus> = new Set<ReplayStatus>([
  "pending",
  "processing",
  "blocked_by_prior",
]);

export const TERMINAL_NON_BLOCKING_STATUSES: ReadonlySet<ReplayStatus> = new Set<ReplayStatus>([
  "done",
  "superseded",
  "resolved",
]);

export interface ReplayRow {
  id: string;
  kind: string;
  targetId: string | null;
  /** FS 저장 논리 대상 키(대상 id ?? 자기 id) — 없으면 옛 형식 행(FS 어댑터가 조회·claim·complete·resolve 모두 거부) */
  targetKey?: string | null;
  receivedAtUs: number;
  /** 마이크로초 아래 나노초(0~999) — Timestamp 전체 정밀도 비교용, 없으면 0 */
  receivedAtNs?: number;
  status: ReplayStatus;
  attempts: number;
  claims: number;
  leaseGen: number;
  leaseOwner: string | null;
  leaseUntilUs: number | null;
  nextAttemptAtUs: number | null;
  payloadEnc: string;
  payloadHash: string;
  refRaw: string | null;
  verified: boolean;
}

export type ReplayOutcome =
  | { status: "done"; resultRef?: string }
  | { status: "superseded" }
  | { status: "rejected"; code: string }
  | { status: "conflict"; code: string }
  | { status: "retry"; code: string; nextAttemptAtUs: number }
  | { status: "failed"; code: string }
  | { status: "released" };

export type ClaimResult =
  | { kind: "claimed"; gen: number; leaseUntilUs: number; claims: number }
  | { kind: "poison" }
  | { kind: "lost" }
  | { kind: "prior_open" }
  | { kind: "prior_blocking" };

export interface InboxReplayPort {
  readonly side: "pg" | "fs";
  nowUs(): Promise<number>;
  listReplayable(opts: { limit: number }): Promise<ReplayRow[]>;
  claim(opts: { id: string; owner: string; leaseMs: number; targetId: string }): Promise<ClaimResult>;
  heartbeat(opts: { id: string; owner: string; gen: number; leaseMs: number }): Promise<boolean>;
  complete(opts: { id: string; owner: string; gen: number; outcome: ReplayOutcome }): Promise<boolean>;
  resolve(opts: { id: string; resolution: "resolved" | "superseded"; actor: string; note?: string }): Promise<{ released: string[] }>;
}

export interface FencedRunner {
  readonly store: "firestore" | "pg";
  run<T>(
    args: { id: string; gen: number; hash: string; signal?: AbortSignal },
    fn: (tx: unknown) => Promise<T>
  ): Promise<{ applied: true; value: T } | { applied: false; reason: "already_applied" }>;
}

export interface ReplayHandlerContext {
  gen: number;
  signal: AbortSignal;
  fenced: <T>(fn: (tx: unknown) => Promise<T>) => Promise<{ applied: boolean; value?: T; reason?: string }>;
}

export interface ReplayHandler {
  readonly kind: string;
  lastCustomerActionAtUs(row: ReplayRow): Promise<number | null>;
  apply(
    row: ReplayRow,
    ctx: ReplayHandlerContext
  ): Promise<
    | { status: "done"; resultRef?: string }
    | { status: "rejected"; code: string }
    | { status: "conflict"; code: string }
  >;
}

export interface AlertEvent {
  id: string;
  kind: string;
  code: string;
}

export interface AlertPort {
  poison(e: AlertEvent): void | Promise<void>;
  markerMismatch(e: AlertEvent): void | Promise<void>;
  fenceStale(e: AlertEvent): void | Promise<void>;
  conflict(e: AlertEvent): void | Promise<void>;
}

export class ReplayFencedError extends Error {
  constructor(message = "Replay fenced by higher gen or closed fence") {
    super(message);
    this.name = "ReplayFencedError";
  }
}

export class ReplayAbortedError extends Error {
  constructor(message = "Replay execution aborted") {
    super(message);
    this.name = "ReplayAbortedError";
  }
}

export class ReplayRejectedError extends Error {
  readonly code: string;
  constructor(code: string, message = `Replay rejected: ${code}`) {
    super(message);
    this.name = "ReplayRejectedError";
    this.code = code;
  }
}

export class ReplayMarkerMismatchError extends Error {
  constructor(message = "Replay marker hash mismatch") {
    super(message);
    this.name = "ReplayMarkerMismatchError";
  }
}

export class ReplayNotBlockingError extends Error {
  constructor(message = "Target row is not in blocking status") {
    super(message);
    this.name = "ReplayNotBlockingError";
  }
}

export class ReplayResolveTooLargeError extends Error {
  constructor(message = "Blocked rows count exceeds 450 limit for single resolve transaction") {
    super(message);
    this.name = "ReplayResolveTooLargeError";
  }
}

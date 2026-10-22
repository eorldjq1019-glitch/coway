// 정책 상수 및 백오프 계산 (failoverReplayState.ts computeBackoffMs 154줄 출처)

export const REPLAY_LEASE_MS = 120_000;
export const REPLAY_HEARTBEAT_MS = 30_000;
export const REPLAY_TASK_CAP_MS = 20_000;
export const REPLAY_GRACE_MS = 5_000;
export const REPLAY_DEFAULT_DEADLINE_MS = 30_000;
export const REPLAY_QUERY_LIMIT = 50;
export const REPLAY_MAX_ATTEMPTS = 6;
export const REPLAY_POISON_CLAIMS = 5;

const BASE_BACKOFF_MS = 10 * 60 * 1000; // 10분
const MAX_BACKOFF_MS = 6 * 3600 * 1000; // 6시간

export function computeBackoffMs(attempts: number): number {
  if (
    typeof attempts !== "number" ||
    !Number.isInteger(attempts) ||
    Number.isNaN(attempts) ||
    attempts < 0
  ) {
    throw new Error(`Invalid attempts for backoff: ${attempts}`);
  }
  const factor = Math.pow(2, attempts);
  const backoff = BASE_BACKOFF_MS * factor;
  return Math.min(backoff, MAX_BACKOFF_MS);
}

export function shouldFail(attempts: number): boolean {
  return attempts >= REPLAY_MAX_ATTEMPTS;
}

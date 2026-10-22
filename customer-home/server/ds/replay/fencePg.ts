import { decideMarker } from "./marker.js";
import {
  type FencedRunner,
  ReplayAbortedError,
  ReplayFencedError,
  ReplayMarkerMismatchError,
  ReplayRejectedError,
} from "./types.js";

export interface PgFenceClient {
  query<T = Record<string, unknown>>(text: string, values?: unknown[]): Promise<{ rows: T[] }>;
}

export interface PgFenceArgs {
  id: string;
  gen: number;
  hash: string;
  signal?: AbortSignal;
}

// 펜스 한 문장 — 행 잠금으로 더 새 gen 과 직렬화한다. 행이 안 돌아오면 저장 gen 이 더 크다.
const FENCE_SQL = `INSERT INTO ds.replay_fence (key, gen) VALUES ($1, $2::bigint)
ON CONFLICT (key) DO UPDATE SET gen = EXCLUDED.gen, updated_at = clock_timestamp()
WHERE ds.replay_fence.gen <= EXCLUDED.gen
RETURNING gen`;

const MARKER_SQL = `INSERT INTO ds.replay_applied (inbox_id, payload_hash, gen) VALUES ($1, $2, $3::bigint)
ON CONFLICT (inbox_id) DO NOTHING
RETURNING inbox_id`;

function throwIfAborted(signal: AbortSignal | undefined): void {
  if (signal?.aborted) throw new ReplayAbortedError();
}

// 호출자가 연 트랜잭션 안에서만 부른다. 여기서는 트랜잭션을 열지도 닫지도 않는다 —
// 예외를 던지면 호출자의 롤백이 펜스·마커·대상 변경을 함께 되돌린다.
export async function withPgReplayFence<T>(
  client: PgFenceClient,
  args: PgFenceArgs,
  fn: (tx: PgFenceClient) => Promise<T>
): Promise<{ applied: true; value: T } | { applied: false; reason: "already_applied" }> {
  const { id, gen, hash, signal } = args;
  if (typeof id !== "string" || id.trim() === "") throw new Error("id must be a non-empty string");
  if (typeof gen !== "number" || !Number.isSafeInteger(gen) || gen <= 0) {
    throw new Error(`gen must be a positive safe integer (got ${String(gen)})`);
  }
  decideMarker({ existingHash: null, inboxHash: hash });
  throwIfAborted(signal);

  const fence = await client.query(FENCE_SQL, [id, String(gen)]);
  if (fence.rows.length === 0) throw new ReplayFencedError(`FENCE_STALE: stored gen is newer than ${gen}`);

  const marker = await client.query(MARKER_SQL, [id, hash, String(gen)]);
  if (marker.rows.length === 0) {
    const stored = await client.query<{ payload_hash: string }>(
      "SELECT payload_hash FROM ds.replay_applied WHERE inbox_id = $1",
      [id]
    );
    decideMarker({ existingHash: stored.rows[0]?.payload_hash ?? null, inboxHash: hash });
    return { applied: false, reason: "already_applied" };
  }

  const value = await fn(client);
  throwIfAborted(signal);
  return { applied: true, value };
}

// 호출자의 트랜잭션 실행기가 오류를 감싸 cause 에 담아 던져도, 엔진이 instanceof 로 가르는 재생 오류는 원형으로 되돌려 준다.
function unwrapReplayError(err: unknown): unknown {
  const cause = err instanceof Error ? (err as { cause?: unknown }).cause : undefined;
  const known = [ReplayFencedError, ReplayAbortedError, ReplayMarkerMismatchError, ReplayRejectedError];
  return known.some((E) => cause instanceof E) ? cause : err;
}

export function createPgFencedRunner(deps: {
  runInTx: <T>(fn: (client: PgFenceClient) => Promise<T>) => Promise<T>;
}): FencedRunner {
  return {
    store: "pg",
    async run<T>(args: PgFenceArgs, fn: (tx: unknown) => Promise<T>) {
      try {
        return await deps.runInTx((client) => withPgReplayFence(client, args, fn));
      } catch (err) {
        throw unwrapReplayError(err);
      }
    },
  };
}

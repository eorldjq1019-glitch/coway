// 접수함 전용 트랜잭션 — 펜스(전역 제어 확인) 없음. 접수함은 비주 쪽 비상 보관소라 주 저장소와 무관하게 열린다.
// 이 파일이 접수함 트랜잭션 경계 문자열(시작·확정·되돌림)을 가진 유일한 곳이다.
export interface PgReplayQueryResult<T> {
  rows: T[];
  rowCount?: number | null;
}

export interface PgReplayClient {
  query<T = Record<string, unknown>>(text: string, values?: unknown[]): Promise<PgReplayQueryResult<T>>;
  release(err?: Error | boolean): void;
}

export interface PgReplayPool {
  connect(): Promise<PgReplayClient>;
}

export interface InboxTxOptions {
  statementTimeoutMs?: number;
}

export const DEFAULT_STATEMENT_TIMEOUT_MS = 5000;

export async function runInboxTx<T>(
  pool: PgReplayPool,
  fn: (client: PgReplayClient) => Promise<T>,
  opts: InboxTxOptions = {}
): Promise<T> {
  const timeoutMs = opts.statementTimeoutMs ?? DEFAULT_STATEMENT_TIMEOUT_MS;
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs <= 0) {
    throw new Error(`statementTimeoutMs must be a positive integer (got ${timeoutMs})`);
  }

  const client = await pool.connect();
  let rollbackFailed = false;
  try {
    await client.query("BEGIN");
    await client.query(`SET LOCAL statement_timeout = ${timeoutMs}`);
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    try {
      await client.query("ROLLBACK");
    } catch {
      rollbackFailed = true;
    }
    throw err;
  } finally {
    client.release(rollbackFailed ? true : undefined);
  }
}

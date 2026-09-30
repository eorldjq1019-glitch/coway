// 4xx 는 클라이언트 오류라 서버 오류 기록에서 제외, 5xx·알 수 없는 코드는 기록
// customer-home/server/_core/trpcErrorPolicy.ts 와 같은 내용 — 한쪽을 고치면 다른 쪽도 고칠 것
export const CLIENT_ERROR_CODES: ReadonlySet<string> = new Set([
  "PARSE_ERROR",
  "BAD_REQUEST",
  "UNAUTHORIZED",
  "FORBIDDEN",
  "NOT_FOUND",
  "METHOD_NOT_SUPPORTED",
  "TIMEOUT",
  "CONFLICT",
  "PRECONDITION_FAILED",
  "PAYLOAD_TOO_LARGE",
  "UNSUPPORTED_MEDIA_TYPE",
  "UNPROCESSABLE_CONTENT",
  "TOO_MANY_REQUESTS",
  "CLIENT_CLOSED_REQUEST",
]);

export function shouldCaptureTrpcError(error: { code: string }): boolean {
  return !CLIENT_ERROR_CODES.has(error.code);
}

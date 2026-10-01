import { isDevServer } from "./env.js";

export const VALIDATION_ERR_MSG = "입력값을 확인해 주세요.";

type ErrorLike = { code: string; cause?: unknown };

function zodIssuePaths(cause: unknown): string[] | null {
  if (!cause || typeof cause !== "object") return null;
  const issues = (cause as { issues?: unknown }).issues;
  if (!Array.isArray(issues)) return null;
  const paths = issues
    .map((i) =>
      i && typeof i === "object" && Array.isArray((i as { path?: unknown }).path)
        ? (i as { path: unknown[] }).path.map(String).join(".")
        : ""
    )
    .filter((p) => p.length > 0);
  return Array.from(new Set(paths));
}

// 입력 검증(zod) 실패의 message 에는 허용 값 목록·정규식 패턴 같은 스키마 내부가 그대로 담긴다.
// 개발 서버(NODE_ENV=development)가 아니면 일반 문구로 바꾸고 문제 필드 이름만 따로 준다.
export function formatTrpcError<T extends { message: string; data: object }>(
  shape: T,
  error: ErrorLike
): T & { data: T["data"] & { invalidFields?: string[] } } {
  const paths = error.code === "BAD_REQUEST" ? zodIssuePaths(error.cause) : null;
  if (!paths || isDevServer()) {
    return shape as T & { data: T["data"] & { invalidFields?: string[] } };
  }
  const nextData = { ...shape.data, invalidFields: paths };
  delete (nextData as { stack?: unknown }).stack;
  return { ...shape, message: VALIDATION_ERR_MSG, data: nextData };
}

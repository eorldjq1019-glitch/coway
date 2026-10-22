// DS 복사본 쌍: customer-home/server/ds ↔ partners-recruiting/server/ds — 바이트 동일 유지(partners copyParity.test.ts)
import { TRPCError } from "@trpc/server";

export const INBOX_BUSINESS_CODES = [
  "BAD_REQUEST",
  "NOT_FOUND",
  "TOO_MANY_REQUESTS",
  "UNAUTHORIZED",
  "FORBIDDEN",
] as const;

export type InboxBusinessCode = (typeof INBOX_BUSINESS_CODES)[number];

/**
 * 업무 오류 허용 목록 판정:
 * err instanceof TRPCError 이고 code 가 허용 목록에 정확히 있을 때만 true.
 * 목록에 없으면 접수함 — 새 오류 코드를 넣을 때는 저장소 오류를 감싼 것이 아닌지 먼저 확인.
 */
export function isBusinessError(e: unknown): boolean {
  if (!(e instanceof TRPCError)) {
    return false;
  }
  return (INBOX_BUSINESS_CODES as readonly string[]).includes(e.code);
}

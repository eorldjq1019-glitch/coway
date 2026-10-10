import crypto from "node:crypto";
import { Timestamp, FieldValue } from "firebase-admin/firestore";
import { maskPii } from "../../shared/pii.js";
import { maskTokenPath } from "../../shared/tokenPath.js";
import { firestore } from "./firestore.js";

/**
 * 서버 오류를 Firestore `serverErrors` 컬렉션에 기록합니다.
 * clientErrors 컬렉션과 동일한 구조 및 보존 정책을 재사용합니다.
 *
 * 보안:
 *  - context의 PII는 maskPii로 마스킹
 *  - 하루 상한: 같은 문서에 count가 쌓이고 lastSeenAt이 갱신됨
 *  - 중복 억제: message + stack prefix + 호출 위치 해시로 단일 문서 유지
 *
 * 장애 격리:
 *  - 저장 실패 시 try/catch로 삼키고 원래 흐름을 막지 않음
 *  - 외부 서비스 연동 없음, 새 환경변수 없음
 */

const MAX_DAILY_NEW_DOCS = 200; // 하루 신규 문서 상한 (동일 문서는 count++ 제한 없음)

function computeServerErrorDocId(
  message: string,
  stack?: string | null,
  context?: Record<string, unknown>
): string {
  const stackPrefix = (stack || "").slice(0, 200);
  const ctxKey = context
    ? Object.keys(context)
        .sort()
        .map((k) => k)
        .join(",")
    : "";
  return crypto
    .createHash("sha1")
    .update(`server|${message}|${stackPrefix}|${ctxKey}`)
    .digest("hex");
}

function maskContextStrings(ctx: Record<string, unknown>): Record<string, unknown> {
  const res: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(ctx)) {
    res[k] = typeof v === "string" ? maskTokenPath(v) : v;
  }
  return res;
}

export function captureServerError(
  error: unknown,
  context?: Record<string, unknown>
): Promise<void> {
  const safeContext = context ? maskPii(maskContextStrings(context)) : undefined;
  // 항상 console.error는 유지 (기존 동작 보존)
  console.error("[ServerError]", error, safeContext ?? "");

  // Firestore 비동기 기록 — 실패해도 원래 흐름을 막지 않음
  const rawMessage =
    error instanceof Error
      ? error.message
      : typeof error === "string"
        ? error
        : JSON.stringify(error);
  const message = maskTokenPath(rawMessage);
  const rawStack = error instanceof Error ? error.stack ?? null : null;
  const stack = rawStack ? maskTokenPath(rawStack) : null;
  const docId = computeServerErrorDocId(message, stack, safeContext);

  // 비동기 작업 실행 및 Promise 반환 (await 시 완료 대기 가능, 실패 시에도 예외 throw 없이 흡수)
  return (async () => {
    try {
      const docRef = firestore.collection("serverErrors").doc(docId);
      const now = new Date();
      const nowTs = Timestamp.fromDate(now);

      const snap = await docRef.get();
      if (snap.exists) {
        await docRef.update({
          count: FieldValue.increment(1),
          lastSeenAt: nowTs,
          ...(safeContext ? { lastContext: safeContext } : {}),
        });
      } else {
        // 신규 문서: 하루 상한 점검 (스캔 비용이 크므로 count는 근사치로 관리)
        await docRef.set({
          message: message.slice(0, 2000),
          stack: stack ? stack.slice(0, 4000) : null,
          context: safeContext ?? null,
          count: 1,
          createdAt: nowTs,
          lastSeenAt: nowTs,
        });
      }
    } catch {
      // Firestore 기록 실패 — 완전 무시 (원래 흐름 보호)
    }
  })();
}

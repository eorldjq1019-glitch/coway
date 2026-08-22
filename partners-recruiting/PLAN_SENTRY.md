# 에러 모니터링(Sentry) 준비 — 계정 없어도 무해, DSN 넣으면 자동 활성화

## 배경
customer-home과 동일한 작업을 이 앱에도 적용한다. DSN 환경변수 없으면 no-op,
있으면 자동으로 Sentry 연동되는 구조.

**주의**: 이 작업이 읽어야 할 계획 파일은 `PLAN.md`가 아니라
**이 파일(`PLAN_SENTRY.md`)** 자체다. `server/rateLimit.ts`는 절대 건드리지 말 것
(다른 작업이 동시에 진행 중).

## 작업
1. `@sentry/node`, `@sentry/react`를 dependencies에 추가.
2. 신규 `server/_core/monitoring.ts`: `SENTRY_DSN` 있으면 초기화, 없으면 no-op.
   `captureServerError(error, context?)` export.
3. `api/index.ts`의 tRPC `createExpressMiddleware`에 `onError` 옵션으로
   `captureServerError` 연결(기존 에러 응답 로직은 유지, 로깅만 추가).
4. 신규 `client/src/lib/monitoring.ts`: `VITE_SENTRY_DSN` 있으면 초기화, 없으면
   no-op. `client/src/main.tsx` 최상단에서 호출.
5. `.env.example`에 `SENTRY_DSN=`, `VITE_SENTRY_DSN=`(값 비움) 주석과 함께 추가.

## 검증
- `npx tsc --noEmit`, `npm run build` 통과
- DSN 없는 현재 상태에서 완전히 기존과 동일하게 동작(회귀 없음)
- Git 상태 확인 후 커밋(푸시는 하지 말 것)

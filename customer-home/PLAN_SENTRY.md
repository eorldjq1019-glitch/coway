# 에러 모니터링(Sentry) 준비 — 계정 없어도 무해, DSN 넣으면 자동 활성화

## 배경
현재 이 앱엔 에러 모니터링/APM이 전혀 없다(오늘 프로덕션 500 에러도 우연히
발견한 것). Sentry 계정을 지금 만들 수는 없으니, **DSN 환경변수가 없으면
완전히 no-op(콘솔 로그만), DSN이 설정되면 자동으로 Sentry에 에러가 전송되는
구조**로 코드만 준비해둔다.

**주의**: `PLAN_REDIS_RATELIMIT.md`, `PLAN_FIRESTORE_BACKUP.md`가 이 디렉토리에서
동시에 진행 중이다. 이 작업이 읽어야 할 계획 파일은
**이 파일(`PLAN_SENTRY.md`)** 자체이며, `server/rateLimit.ts`와 백업 관련 파일은
절대 건드리지 말 것.

## 작업
1. `@sentry/node`(서버용), `@sentry/react`(클라이언트용)를 dependencies에 추가.
2. 신규 `server/_core/monitoring.ts`:
   - `process.env.SENTRY_DSN`이 있으면 `Sentry.init({ dsn, environment: process.env.NODE_ENV })` 호출.
   - 없으면 아무것도 안 함(완전 no-op, import해도 부작용 없어야 함).
   - `captureServerError(error: unknown, context?: Record<string, unknown>)` 함수
     export: DSN 있으면 `Sentry.captureException`, 없으면 `console.error`만.
3. `api/index.ts`(Vercel 서버리스 진입점)의 Express 에러 핸들링 미들웨어(있으면
   그 자리, 없으면 tRPC의 `onError` 콜백 — `createExpressMiddleware`에
   `onError` 옵션 추가)에서 `captureServerError` 호출하도록 연결.
   **기존 에러 응답 동작(클라이언트에 에러 메시지 반환하는 로직)은 절대 바꾸지
   말 것 — 로깅만 추가.**
4. 클라이언트 쪽: 신규 `client/src/lib/monitoring.ts` — `import.meta.env.VITE_SENTRY_DSN`
   있으면 `Sentry.init`, 없으면 no-op. `client/src/main.tsx`의 최상단에서
   이 초기화 함수 호출 추가(기존 렌더링 로직 순서는 안 바뀌게, 렌더링 전에
   먼저 호출).
5. `.env.example`에 `SENTRY_DSN=`, `VITE_SENTRY_DSN=` (값 비움) 주석과 함께 추가:
   `# 선택: 설정 시 프로덕션 에러가 Sentry로 전송됨(미설정 시 콘솔 로그만)`.

## 검증
- `npx tsc --noEmit`, `npm run build` 통과
- DSN 환경변수 없는 현재 상태에서 앱이 기존과 완전히 동일하게 동작하는지 확인
  (Sentry init이 아예 호출 안 되는지 코드로 확인 — 회귀 없어야 함)
- Git 상태 확인 후 커밋(푸시는 하지 말 것)

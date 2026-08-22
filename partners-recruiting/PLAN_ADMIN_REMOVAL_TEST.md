# 레거시 admin/OAuth 제거 회귀 검증 테스트 추가

## 배경
이전 세션에서 `/admin/*` 페이지, `routersAdmin.ts`, `staffProcedure`/
`adminProcedure`, 레거시 Manus OAuth(`oauth.ts`/`sdk.ts`) 코드를 전부 제거했다.
이 변경을 검증하는 테스트가 하나도 없어서, 나중에 누군가 실수로 되살리거나
비슷한 레거시 인증 코드를 다시 추가해도 잡아낼 방법이 없다. 최소한의 회귀
방지 테스트를 추가한다.

**주의**: 이 저장소에서 `server/rateLimit.ts`/`rateLimit.test.ts`(완료됨)와
`server/frontendContent.test.ts`(별도 작업, 동시 진행 중)는 절대 건드리지
말 것. 이 작업이 읽어야 할 계획 파일은 `PLAN.md`가 아니라
**이 파일(`PLAN_ADMIN_REMOVAL_TEST.md`)** 자체다.

## 작업
신규 `server/adminRemoval.test.ts`:
1. `createContext()`(`server/_core/context.ts`)를 호출했을 때 `ctx.user`가
   항상 `null`인지 확인 (레거시 OAuth로 사용자를 채우지 않는지 검증).
2. `server/_core/trpc.ts`에서 `adminProcedure`/`staffProcedure`가 export되지
   않는지 확인 (import해서 `undefined`인지, 또는 타입 체크로 컴파일 타임에
   확인 — 런타임 테스트로 만들기 애매하면 `expect(Object.keys(trpcModule)).not.toContain(...)`
   같은 형태로 작성).
3. `server/routers.ts`의 `appRouter`에 `admin` 키가 없는지 확인
   (`expect(appRouter._def.procedures).not.toHaveProperty(...)` 또는
   tRPC 라우터 구조에 맞는 적절한 방식으로 — 기존 다른 라우터 테스트 파일의
   검증 패턴을 참고해서 일관되게 작성할 것).

과도한 목킹이나 새 테스트 유틸을 만들지 말고, 이미 있는 다른 서버 테스트
파일(`server/operations.test.ts`, `server/partnersSchemas.test.ts`)의 스타일을
그대로 따를 것.

## 검증
- `npx vitest run` 전체 통과 (기존 테스트 회귀 없음)
- `npx tsc --noEmit` 통과
- Git 상태 확인 후 커밋(푸시는 하지 말 것)

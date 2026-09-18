---
intent: "Q2c — 레인 실주행이 잡은 결함 2종 정정. ① /admin/system 의 ScaleThresholdsCard 가 존재하지 않는 라우터·프로시저(`(trpc as any).systemConfig.getScaleThresholds/updateScaleThresholds`)를 any 캐스트로 호출해 프로덕션에서도 404 → 실제 프로시저를 만들고 타입 있는 호출로 교체. ② routes-all 이 super_admin 전용 2 라우트를 president 로 열 때 차단 화면을 FAIL 로 잡음 → 차단 heading 을 기대값으로. 그 뒤 31/31 PASS facts 와 REPORT_Q2a 작성"
risk: medium
owns_source: 'ls client/src/components/admin/ScaleThresholdsCard.tsx client/src/components/admin/ScaleThresholdsCard.test.tsx server/routers/systemConfigs.ts server/routers.ts scripts/admin-qa/scenarios/routes-all.mjs'
owns:
  - client/src/components/admin/ScaleThresholdsCard.tsx
  - client/src/components/admin/ScaleThresholdsCard.test.tsx
  - server/routers/systemConfigs.ts
  - server/routers/systemConfigsScale.ts
  - server/routers/systemConfigsScale.test.ts
  - server/procedures/systemConfigsScale.ts
  - server/procedures/systemConfigsScale.test.ts
  - server/routers.ts
  - server/db/scaleThresholds.ts
  - scripts/check-branch-scope.mjs
  - client/src/pages/AdminShellIntegration.test.tsx
  - server/app.factory.test.ts
  - scripts/admin-qa/scenarios/routes-all.mjs
  - _prod_batches/ADMIN_FULL_QA_20260918/facts-q2a.json
  - _prod_batches/REPORT_Q2a.md
  - _prod_batches/REPORT_Q2c.md
verify: npm run harness && node scripts/check-artifacts.mjs Q2c
attempt: 3
prior_failure:
  - 2차(2.9분): 게이트 정합 3건은 됐다(파일 이동·허용목록·목 2항목, check-artifacts Q2c PASS). 그러나 또 하네스를 안 돌리고 커밋도 안 했다. 클로드가 돌리니 vitest 1건 FAIL: `server/app.factory.test.ts` "(b) … 503 on health check" 가 5초 타임아웃 — 원인은 그 파일의 `vi.mock("./_core/firestore.js")` 목에 Q2a 가 추가한 `firestoreEmulatorHost` export 가 없어 health.ts import 가 `[vitest] No "firestoreEmulatorHost" export is defined on the mock` 로 깨진 것(Q2a 회귀, 커밋 dfd0ffe 때 하네스 미실행). **attempt 3 은 이것만**: `server/app.factory.test.ts` 의 firestore 목 팩토리 반환 객체에 `firestoreEmulatorHost: null` 한 항목 추가. 그 다음 `npm run harness` 를 **실제로 실행**해 36/36 원문을 REPORT_Q2c.md `## 하네스` 아래에 append 하고 **커밋**한다(커밋 메시지는 §3.5-5). 다른 테스트 파일 ~100개도 같은 목을 쓰지만 health.ts 를 로드하지 않아 통과한다 — 건드리지 마라.
  - 1차(6.6분): 코드 수정은 됐고 클로드 실주행 31/31 PASS(facts-q2a 갱신됨, REPORT_Q2a·REPORT_Q2c 클로드 작성). 그러나 하네스를 안 돌려 3 게이트 FAIL 을 못 봤다 — ① `tRPC 라우터 100% 바인딩`: `server/routers/*.ts` 는 전부 routers.ts 에 이름이 있어야 한다 → `systemConfigsScale.ts` 를 **`server/procedures/`** 로 이동(선례 `server/procedures/manualConsultation.ts` 를 adminOps.ts:17 이 import) ② `check-branch-scope`: `systemConfigs.getScaleThresholds`(managerProcedure) 미스코프 → 전사 설정 읽기이므로 `scripts/check-branch-scope.mjs` 의 `ALLOWED_UNSCOPED` 에 `"systemConfigs.getScaleThresholds": "전사 확장 임계치 설정 조회(지점 구분 없음)"` 추가 ③ `AdminShellIntegration.test.tsx:73` 의 trpc 목 `systemConfigs` 에 `getScaleThresholds.useQuery`·`updateScaleThresholds.useMutation` 이 없어 "Cannot read properties of undefined (reading 'useQuery')" 2건 FAIL → 목에 두 항목 추가(기존 다른 목 항목 형식 그대로). **이번 attempt 2 는 이 3개만** 하고 lane 재주행은 하지 않는다(verify 에서 뺐다). 그 뒤 `npm run harness` 36/36 을 실제로 돌려 REPORT_Q2c.md 하단 "## 하네스" 에 원문을 붙이고 커밋한다.
  - Q2a 2차: agy 가 lane.mjs 를 백그라운드로 띄우고 "완료 알림 대기" 로 idle → 무작업 종료. lane.mjs 는 포그라운드에서 그냥 실행하면 6분 안에 끝난다(클로드 실측). 백그라운드 금지
  - Q1·Q2a·Q3 모두 커밋 누락. 이번엔 반드시 커밋
open:
  - none
---

# Q2c: 실주행이 잡은 결함 2종 정정 + Q2a 마무리

**먼저 읽어라**: `PLAN_MASTER.md` §0·F16, 현재 `facts-q2a.json`(routes 31/fail 3 — `/admin/developer-console`·`/admin/callcenter`: heading "상위 관리자 전용 메뉴입니다", `/admin/system`: consoleErrors `NOT_FOUND path=systemConfig.getScaleThresholds`), `client/src/components/admin/ScaleThresholdsCard.tsx:14-19,56`, `server/db/scaleThresholds.ts:50-65`(`getScaleThresholds` 헬퍼는 있고 저장 헬퍼는 없다), `server/routers/systemConfigs.ts`(193줄 — 200줄 래칫 때문에 새 프로시저는 별도 파일), `server/routers.ts:63`(`systemConfigs: systemConfigsRouter`), `server/_core/trpc.ts`(router·presidentProcedure·managerProcedure).

## 절대 규칙
- 포그라운드만. lane.mjs 는 **직접 포그라운드로 실행하고 끝날 때까지 기다린다**(약 6분). 백그라운드·`&`·"대기 중" 종료 금지. 시작 시 하네스 금지, 마지막 1회. 셸 env 프리픽스·`bash -c`·`networkidle` 금지.
- 프로덕션 쓰기 0. `any` 캐스트로 tRPC 를 부르는 코드를 **새로 만들지 않는다**. `!` 금지. 200줄 이하. 새 의존성 금지. 8개 로케일 키가 필요하면 기존 키만 쓴다(로케일 파일은 owns 밖 — 새 문구가 필요하면 `open`).
- 끝에 `git add <owns> && git commit -m "Q2c: ScaleThresholds 라우터 실체화·any 캐스트 제거·super_admin 라우트 기대값 정정"`.

## 1. 서버 — `server/routers/systemConfigsScale.ts`(신규) + `routers.ts` 병합
- `server/db/scaleThresholds.ts` 에 `export async function saveScaleThresholds(input: ScaleThresholds): Promise<void>` 추가: `systemConfigs/scaleThresholds` 문서에 `{...input, updatedAt: new Date()}` `set({merge:true})`. 입력 검증은 라우터의 zod 가 한다.
- `systemConfigsScale.ts`: `export const systemConfigsScaleRouter = router({ getScaleThresholds: managerProcedure.query(() => getScaleThresholds()), updateScaleThresholds: presidentProcedure.input(z.object({ errorsWarn: z.number().int().min(0), errorsSentry: z.number().int().min(0), visitorsWarn: z.number().int().min(0), errorsMax: z.number().int().min(0), visitorsMax: z.number().int().min(0) })).mutation(async ({ input, ctx }) => { await saveScaleThresholds(input); await createAuditLog({ actorId: ctx.user.openId, action: "systemConfig.updateScaleThresholds", entityType: "systemConfig", entityId: "scaleThresholds", afterJson: input }); return { success: true }; }) })` — `createAuditLog` 시그니처는 `server/db/admin.ts` 의 기존 호출부(예: admin.ts setUserBranch)를 읽고 맞춘다. 권한 프로시저 이름은 `server/_core/trpc.ts` 의 실제 export 를 쓴다.
- `routers.ts:63`: `systemConfigs: mergeRouters(systemConfigsRouter, systemConfigsScaleRouter)` — `mergeRouters` 가 `_core/trpc.ts` 에 없으면 `t.mergeRouters` 를 export 로 추가하지 말고(owns 밖) **`systemConfigsRouter` 안에 스프레드로 합치는 방식**(`router({ ...systemConfigsRouter._def.procedures, ...})`)도 금지 — 대신 `systemConfigs.ts` 의 `router({...})` 호출에 `...scaleProcedures` 를 스프레드한다(`systemConfigsScale.ts` 가 `export const scaleProcedures = { getScaleThresholds, updateScaleThresholds }` 객체를 export). 두 파일 모두 200줄 이하 유지(필요하면 systemConfigs.ts 의 다른 프로시저 묶음을 옮기지 말고 그대로 두고, 스프레드 1줄 + import 1줄만 추가).
- `systemConfigsScale.test.ts`: 기존 `server/routers/admin.test.ts:12-53` 방식(토큰 목 + createCaller + `vi.spyOn` db 헬퍼)으로 ① manager 가 getScaleThresholds 호출 → 기본값 객체 ② agent 가 updateScaleThresholds → FORBIDDEN ③ president 가 updateScaleThresholds → `saveScaleThresholds` 가 입력으로 호출됨 + `{success:true}` ④ 음수 입력 → zod 거부. 4건.
- `tRPC 라우터 100% 바인딩`·`공개 프로시저 허용목록`·`check-rbac-parity` 게이트가 새 프로시저를 검사한다 — 게이트 FAIL 이 나면 그 게이트의 베이스라인/허용목록 파일이 owns 밖이므로 **고치지 말고 `open`**(어떤 파일·어떤 항목인지 REPORT 에).

## 2. 클라이언트 — `ScaleThresholdsCard.tsx`
- 14~19행의 `(trpc as any).systemConfig` 를 제거하고 `trpc.systemConfigs.getScaleThresholds.useQuery()`·`trpc.systemConfigs.updateScaleThresholds.useMutation()` 로 교체. 옵셔널 체이닝 폴백(`?.useQuery ? … : null`) 제거 — 프로시저가 없으면 **tsc 가 잡아야** 한다.
- `ScaleThresholdsCard.test.tsx` 의 목 경로를 `systemConfigs` 로 맞춘다(파일을 먼저 읽고 기존 단언 유지).

## 3. `scripts/admin-qa/scenarios/routes-all.mjs`
- ROUTES 항목에 `minRole` 을 추가(App.tsx 의 `AdminProtected minRole` 값 그대로). 주행 계정 role 이 `minRole` 보다 낮으면(president < super_admin) `expectHeading` 대신 **차단 heading `"상위 관리자 전용 메뉴입니다"`** 를 기대하고, 그 라우트를 `denied: true` 로 facts 에 기록해 PASS 처리. 콘솔 오류는 여전히 FAIL 조건.
- 주행 계정 role 은 `auth.mjs` 로그인 후 `/api/trpc/auth.me` 응답(또는 이미 facts.me 가 있으면 그것)에서 읽는다 — 하드코딩 금지.

## 3.5 (attempt 2) 게이트 3건 정합 — 이것만 한다
1. `git mv server/routers/systemConfigsScale.ts server/procedures/systemConfigsScale.ts`, 테스트도 `server/procedures/systemConfigsScale.test.ts` 로 이동. `server/routers/systemConfigs.ts` 의 import 경로를 `../procedures/systemConfigsScale.js` 로. 테스트 안의 상대 import 경로도 맞춘다. `server/routers/` 에 `systemConfigsScale*` 가 남아 있으면 안 된다.
2. `scripts/check-branch-scope.mjs` `ALLOWED_UNSCOPED` 에 한 줄 추가(위 prior_failure ②). 다른 항목 수정 금지.
3. `client/src/pages/AdminShellIntegration.test.tsx:73` 부근 `systemConfigs` 목에 `getScaleThresholds: { useQuery: () => ({ data: undefined, isLoading: false }) }`, `updateScaleThresholds: { useMutation: () => ({ mutateAsync: vi.fn(), isPending: false }) }` 추가 — 파일의 기존 목 형식을 먼저 읽고 그 형식을 따른다.
4. `npm run harness` 를 **마지막에 1회** 실행, 36/36 원문을 `REPORT_Q2c.md` 하단 `## 하네스` 아래에 붙인다(REPORT 본문은 이미 클로드가 썼다 — 덮어쓰지 말고 아래에 append). `node scripts/check-artifacts.mjs Q2c` PASS.
5. 커밋: `git add <owns 전부 + REPORT_Q2a.md> && git commit -m "Q2c: ScaleThresholds 라우터 실체화·any 캐스트 제거·super_admin 라우트 기대값 정정"`.

## 4. 주행·REPORT (1차에서 완료 — 다시 하지 않는다)
- verify 의 lane.mjs 를 포그라운드로 실행 → `facts-q2a.json` summary `routes 31/0`. 
- `REPORT_Q2a.md`(Q2a 의 미작성 보고서를 여기서 완성): Q2a 산출물 목록, 1·2차 실패 원인(networkidle, 백그라운드 idle), 클로드 실측 28/31 → Q2c 후 31/31, facts summary 원문, lane selftest 출력, `--emulator 10.0.0.1:8080` exit 2 원문(깨뜨리기), health.test 결과, 포트 회수 `netstat` 원문.
- `REPORT_Q2c.md`: 결함 2종 근거(파일:행·콘솔 오류 원문), 수정 diff 요약, 테스트 4건 출력, 하네스 전문(마지막 1회).

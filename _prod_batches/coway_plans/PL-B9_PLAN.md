---
intent: PL-B9 — 화면이 부르지 않는 프로시저 정리. `leadTimeline.addActivity` 는 화면 호출 0건인 열린 API 라 공격면 축소를 위해 제거한다(단계 변경 자체는 db/timeline.ts:40-80 트랜잭션 안에서 txAuditLog 로 기록되므로 감사 누락 문제는 아니다 — codex r1 정정). 나머지 미사용 프로시저는 '만든 모듈은 살린다' 원칙에 따라 지우지 않고 전수표만 만든다(삭제 여부는 사장님).
risk: medium
owns:
  - customer-home/server/routers/leadTimeline.ts
  - customer-home/server/timeline.test.ts
  - customer-home/server/adminMutations.timeline.integration.test.ts
  - customer-home/_prod_batches/ADMIN_FULL_QA_20260918/expected.json
  - customer-home/server/unusedProcedures.report.test.ts
  - _prod_batches/UNUSED_PROCEDURES_20261023.md
  - _prod_batches/REPORT_PL-B9.md
owns_source: 클로드 확인(main de88e73) — customer-home/server/routers/leadTimeline.ts:39-61 addActivity(agentProcedure) / 화면 호출 0건: `grep -rn "leadTimeline.addActivity" client/src` 결과 없음(AdminLeadDetailDrawer.tsx:76 의 addActivity 는 trpc.crmActivities.add) / 호출하는 시험: server/timeline.test.ts:106-176(it 1·2·3 이 addActivity, it 4 부터 scheduleCallback), fixture :13-23 은 전부 branchId "branch-a" / server/adminMutations.timeline.integration.test.ts / customer-home/_prod_batches/ADMIN_FULL_QA_20260918/expected.json:148 integration 목록의 "leadTimeline.addActivity"(scripts/admin-qa/check-integration.mjs:46-49 가 목록과 실제 describe 를 양방향 대조) / 라우터 열거: appRouter 는 server/routers.ts(:73 `system: systemRouter` 는 server/_core/systemRouter.ts), @trpc/server ^11 의 `appRouter._def.procedures` 는 중첩 라우터까지 점(.)으로 이은 전체 경로 키를 가진 평탄 객체(예 server/routers/misc.test.ts:6 이 `_def.procedures` 사용). 중첩 예: pricingRules.ts:52 specialCodes.list, operations.ts:58, securityMfa.ts:34·89, pricingRules.ts:169 / shorthand·spread 등록: adminOps.ts:24-25·167, systemConfigs.ts:42.
verify: cd customer-home && npx tsc --noEmit -p . && npx vitest run server/timeline.test.ts server/unusedProcedures.report.test.ts scripts/admin-qa --testTimeout=20000 && node scripts/admin-qa/check-integration.mjs --selftest
attempt: 2
prior_failure:
  - 1차 계약은 정규식으로 프로시저를 모으라 해서 systemRouter·shorthand·spread·중첩 라우터가 빠졌고, integration 기대 목록(expected.json)을 owns 에 안 넣어 삭제 후 check-integration 이 깨질 구조였다(codex r1 반려)
open:
  - none
---

# PL-B9 — 미사용 프로시저 정리

## 공통 규칙
1. 재해석 금지. owns 밖 수정 금지. 미커밋 변경 원복 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지, 하네스 금지(같은 PC 에서 관리자 QA 레인이 돈다 — verify 명령만).
2. 모든 명령은 동기로 끝까지 기다린다. 한글은 파일 편집 도구로(셸 금지), 커밋 전 diff 에 `??` 없는지 확인.
3. 커밋은 항목별(`chore(coway): PL-B9-<번호> …`), 마지막 REPORT(verify 출력 원문 끝 30줄·항목별 판정).

## 할 일
1. **실패하는 시험 먼저** (timeline.test.ts): `expect((appRouter as any)._def.procedures["leadTimeline.addActivity"]).toBeUndefined()`. fixture 에 `branchId: "branch-b"` 상담원(agent-3)을 추가하고, 남은 프로시저 **`leadTimeline.getTimeline({ consultationId })`**(leadTimeline.ts:32, 정책 shared/leadAccess.ts:48-70)로 다섯 it 를 만든다 — ① agent-1 에게 배정된 상담을 agent-1 이 조회 → 성공(타임라인 배열 반환) ② 같은 지점 agent-2 가 agent-1 배정 상담 조회 → FORBIDDEN ③ 같은 지점 **미배정** 상담을 agent-2 가 조회 → 성공(leadAccess.ts:59-60 이 허용) ④ branch-b 의 agent-3 이 branch-a 상담 조회 → FORBIDDEN ⑤ 팀장(mgr-99)이 agent-1 배정 상담 조회 → 성공. 기존 it 1·2·3 의 접근 제어 단언을 이 다섯 개로 옮긴다 — 단언 종류를 줄이지 마라. it 4 이후는 그대로.
2. **addActivity 제거**: leadTimeline.ts:39-61 의 addActivity 프로시저만 삭제(이것만 쓰던 import 정리). timeline.test.ts 의 addActivity 전용 it 1·2·3 은 1번으로 옮긴 뒤 삭제. adminMutations.timeline.integration.test.ts 가 addActivity 만 다루면 파일째 삭제, 다른 것도 다루면 addActivity describe 만 삭제. expected.json:148 `"leadTimeline.addActivity"` 한 줄만 삭제(다른 항목 순서·내용 그대로). REPORT 에 삭제·이동한 `it(`/describe 이름 전후 표.
3. **미사용 프로시저 전수표** — 새 `server/unusedProcedures.report.test.ts`(vitest 로 실행, 정규식으로 서버 소스를 긁지 마라): `appRouter._def.procedures` 의 모든 키(전체 점 경로)와 각 프로시저의 `_def.type`(query/mutation) 을 얻고, 각 경로에 대해 client/src·scripts/admin-qa 의 .ts/.tsx/.mjs 에서(**`.test.`·`.spec.` 파일 제외, `//` 줄 주석과 `/* */` 블록 주석을 지운 뒤**) `trpc.<전체경로>`·`utils.<전체경로>`·`utils.client.<전체경로>`·`/api/trpc/<전체경로>`·`"<전체경로>"` 출현 수를 센다(시험에 `pricingRules.validateSpecialCode` 의 client 수 ≥1 — SpecialCodeEntry.tsx:34, `admin.me` 의 admin-qa 수 ≥1 — scripts/admin-qa/auth.mjs:94 단언 추가) — 경로 뒤가 식별자 문자(`[A-Za-z0-9_]`)이면 세지 않는다(예 `trpc.auth.me` 가 `trpc.auth.meta` 에 걸리지 않게). 공개 여부는 표식이 없으므로(server/_core/trpc.ts:23-35 publicProcedure = t.procedure 별칭) 판별하지 말고, 비고는 'client 0·admin-qa 0 → 미사용 후보' 만 쓴다(외부 호출 여부는 클로드가 표를 받아 판단). 시험 단언: 키 수 > 100, `system.` 으로 시작하는 키가 1개 이상, `pricingRules.specialCodes.list` 가 키에 있음, `leadTimeline.addActivity` 가 키에 없음. 환경변수 `WRITE_UNUSED=1` 일 때만 `_prod_batches/UNUSED_PROCEDURES_20261023.md`(저장소 루트 기준) 를 쓴다 — 표: 경로·종류·client 호출 수·admin-qa 호출 수·비고(client 0 이고 admin-qa 0 이면 '미사용 후보'). 클로드가 마지막에 `WRITE_UNUSED=1 npx vitest run server/unusedProcedures.report.test.ts` 로 표를 생성해 커밋한다 — **표 결과로 코드를 지우지 마라.**

## 하지 마라 / 해도 된다
- 하지 마라: addActivity 외 프로시저 삭제, db/timeline.ts 수정, 화면 수정, check-integration.mjs 수정, facts-*.json 수정(다음 QA 레인이 새로 만든다).
- 해도 된다: addActivity 전용 시험 삭제(위 규칙대로), 새 시험 파일·문서 생성.

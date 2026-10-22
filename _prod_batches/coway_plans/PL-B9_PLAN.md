---
intent: PL-B9 — 화면이 부르지 않는 프로시저 정리. `leadTimeline.addActivity` 는 화면 호출 0건인데 newStage 로 상담 단계를 감사 기록 없이 바꿀 수 있는 열린 경로라 제거한다. 나머지 미사용 프로시저는 '만든 모듈은 살린다' 원칙에 따라 지우지 않고 전수표만 만든다(삭제 여부는 사장님).
risk: medium
owns:
  - customer-home/server/routers/leadTimeline.ts
  - customer-home/server/timeline.test.ts
  - customer-home/server/adminMutations.timeline.integration.test.ts
  - customer-home/scripts/list-unused-procedures.mjs
  - _prod_batches/UNUSED_PROCEDURES_20261023.md
  - _prod_batches/REPORT_PL-B9.md
owns_source: 클로드 확인(main 028fcbf) — customer-home/server/routers/leadTimeline.ts:39-61 addActivity(agentProcedure, newStage 를 addTimelineActivity 로 넘김 — 감사 로그 호출 없음) / 화면 호출 0건: `grep -rn "leadTimeline.addActivity" client/src` 결과 없음(AdminLeadDetailDrawer.tsx:76 의 addActivity 는 trpc.crmActivities.add) / 호출하는 시험: server/timeline.test.ts:118·148·168, server/adminMutations.timeline.integration.test.ts:5-44 / scripts·admin-qa 호출 0건. db/timeline.ts 의 addTimelineActivity 는 이 계약에서 건드리지 않는다.
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-B9 — 미사용 프로시저 정리

## 공통 규칙
1. 재해석 금지. owns 밖 수정 금지. 미커밋 변경 원복 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지.
2. **명령 실행**: 시작 전 기준선 하네스를 돌리지 마라. 모든 명령은 동기로 끝까지 기다린다 — 백그라운드로 넘어가면 command_status 로 끝날 때까지 확인. "기다리는 중"으로 끝내기 금지.
3. 커밋은 항목별(`chore(coway): PL-B9-<번호> …`), 마지막 REPORT(verify 출력 원문 끝 30줄·항목별 판정).

## 할 일
1. **addActivity 제거**: leadTimeline.ts:39-61 의 addActivity 프로시저만 삭제(다른 프로시저·import 중 이것만 쓰던 import 정리). 이 프로시저만 부르던 시험 케이스는 삭제하되, 같은 시험 파일 안에서 **접근 제어(다른 지점·담당 아님 → FORBIDDEN)** 를 확인하던 케이스는 같은 라우터의 남은 프로시저(예: list 또는 scheduleCallback)로 옮겨 단언을 유지한다. adminMutations.timeline.integration.test.ts 가 addActivity 만 다루면 파일째 삭제. REPORT 에 삭제·이동한 `it(` 이름 전후 표.
   - 추가 시험(timeline.test.ts): 라우터에 addActivity 가 없음 — `expect((appRouter as any)._def.procedures["leadTimeline.addActivity"]).toBeUndefined()` 또는 같은 의미.
2. **미사용 프로시저 전수표**: 새 `scripts/list-unused-procedures.mjs` — server/routers/**/*.ts 에서 `<이름>: <...>Procedure` 형태의 프로시저 이름과 라우터 등록 이름(server/routers.ts 의 appRouter 키)을 모아 `trpc.<라우터>.<프로시저>` 가 client/src·scripts/admin-qa 에서 문자열로 나오는지 센다. 출력은 `_prod_batches/UNUSED_PROCEDURES_20261023.md` 표(라우터·프로시저·권한 종류·client 호출 수·admin-qa 호출 수·서버 내부 호출 여부·비고). 공개(public)·크론·웹훅 경로는 비고에 '외부 호출' 표시. **이 표의 어떤 항목도 지우지 마라.**
   - 스크립트 시험은 불필요하나 실행 출력 원문(건수 요약)을 REPORT 에.

## 하지 마라 / 해도 된다
- 하지 마라: addActivity 외 프로시저 삭제, db/timeline.ts 수정, 화면 수정, 표 결과로 코드 정리.
- 해도 된다: addActivity 전용 시험 삭제(위 규칙대로), 새 스크립트·문서 생성.

---
intent: PL-B2b — 고객 목록·대시보드 상한 결함 1단계(마스터 플랜 v2 B2b, 새 인덱스 없이). adminOps.consultationRequests 가 전 지점 최신 300건만 읽은 뒤 지점을 메모리에서 걸러 지점 직원 화면에서 자기 지점 건이 빠지고, 실시간 지표의 '오늘 총 건수'·'진행 중'이 최근 300건 표본으로만 계산되며, 개요 화면이 서버의 truncated 를 표시하지 않는다.
risk: medium
owns:
  - customer-home/server/db/crm.ts
  - customer-home/server/routers/adminOps.ts
  - customer-home/server/db/metrics.ts
  - customer-home/server/db/metricsCounts.ts
  - customer-home/server/branch.isolation.test.ts
  - customer-home/server/crmList.branch.test.ts
  - customer-home/server/metrics.test.ts
  - customer-home/server/metrics.cache.test.ts
  - customer-home/server/metrics.assignee.test.ts
  - customer-home/server/adminOpsMetrics.scope.test.ts
  - customer-home/server/metricsCounts.test.ts
  - customer-home/client/src/pages/AdminOverview.tsx
  - customer-home/client/src/pages/AdminOverview.test.tsx
  - customer-home/client/src/locales/ko.json
  - customer-home/client/src/locales/en.json
  - customer-home/client/src/locales/id.json
  - customer-home/client/src/locales/ja.json
  - customer-home/client/src/locales/ms.json
  - customer-home/client/src/locales/th.json
  - customer-home/client/src/locales/vi.json
  - customer-home/client/src/locales/zh.json
  - _prod_batches/REPORT_PL-B2b.md
owns_source: 클로드 확인(10-23 서브에이전트 조사 + opus 계약 검수 파일:줄) — listConsultationRequests server/db/crm.ts:89-100(stage·assigneeId·overdueOnly 만 where, orderBy createdAt desc limit 300, 메모리 isHidden :98, 비공개 fromFirestoreDoc :31-49 가 상담 연락처 복호화), 라우터 adminOps.ts:26-74(input 통째 전달 :29, 마스터 branchId 메모리 :36, 비마스터 canAccessLead :37-47). 인덱스: consultationRequests (branchId, createdAt DESC) = firestore.indexes.json **#20**, (branchId, assigneeId, createdAt DESC) = **#19**, (branchId, leadStage|slaDueAt, createdAt) 없음. getOpsLiveMetrics server/db/metrics.ts:140(지점 scope `ids: string[]` — :46-63 이 10개 청크 `in`, 300 상한 :175·:180), count() 선례 server/routers/leadInbox.ts:77. metrics.cache.test.ts:105·:121 이 firestore 호출 수 2 를 단언. AdminOverview.tsx 는 i18n 훅이 없고(:1-12) overview.summary.truncated 미표시, AdminOverview.test.tsx:58 에 `truncated:false` 고정. ko.json:829-830 은 `opsDashboard.*` 평면 키(다른 7개 언어엔 그 블록 없음). branch.isolation.test.ts:104·:133 은 `vi.spyOn(db, ...)` — 라우터는 계속 `../db.js` 경유로 import. check-index-parity.mjs:70 은 리터럴 `collection("…")` 체인만 파싱 — crm.ts 동적 쿼리는 게이트가 보지 않으므로 이 계약의 조합 표·시험이 증거. PL-W1D 파일(leadInbox.ts·db/leadInbox.ts·hooks/useLeadInbox.ts·AdminInbox.tsx·AdminKanbanCRM.tsx)은 건드리지 않는다.
verify_note: HARNESS_SKIP_FACTS=1 은 레인 실주행 결과 의존 게이트 6개(읽기 예산 포함)만 건너뛰는 확립된 레인 모드 — 묶음 배포 때 클로드가 실주행 후 전체 하네스로 확인. 나머지 게이트(i18n·인덱스 정합 포함) 전부 exit 0.
verify: cd customer-home && npx tsc --noEmit -p . && HARNESS_SKIP_FACTS=1 npm run harness && node A:/안티그래비티/_tools/ops/max-lines.mjs 200 server/db/crm.ts server/routers/adminOps.ts server/db/metrics.ts server/db/metricsCounts.ts client/src/pages/AdminOverview.tsx
attempt: 1
open:
  - none
---

# PL-B2b — 고객 목록 지점 조건·대시보드 수치

## 공통 규칙
1. 재해석 금지. **새 Firestore 인덱스가 필요한 쿼리 금지**(firestore.indexes.json 수정 금지). PL-W1D 파일 수정 금지. 미커밋 변경 원복 금지, push 금지, 금고 접근 금지, BOM 금지, 포그라운드만.
2. **실패하는 시험 먼저**(FAIL 출력을 REPORT 에).
3. 200줄 이하 — crm.ts(198)는 where 1줄·시그니처 변경만, metrics.ts(197)는 +2줄 이내(import·호출), count 로직은 새 파일 metricsCounts.ts.
4. 커밋은 항목 1~3 각각 독립(`fix(coway): PL-B2b-<번호> …`), 마지막 REPORT(verify 출력 원문 끝 30줄·FAIL→PASS·항목별 판정).

## 결정
- **지점 조건 쿼리화(파일 이동 금지)**: crm.ts:89 `listConsultationRequests` 의 입력에 `branchId?: string | null` 추가, `filters.branchId && !filters.stage && !filters.overdueOnly` 일 때만 `where("branchId","==",branchId)`(기존 orderBy createdAt desc 유지). 조합 판정 고정:

  | 조합 | branchId where | 인덱스 근거 |
  |---|---|---|
  | branchId 단독 | 넣는다 | #20 (branchId, createdAt DESC) |
  | branchId + assigneeId | 넣는다 | #19 (branchId, assigneeId, createdAt DESC) |
  | stage 또는 overdueOnly 가 하나라도 | 넣지 않는다(기존 메모리 필터) | 해당 인덱스 없음 |

- 라우터(adminOps.ts): **비마스터는 항상 `ctx.user.branchId` 로 덮어써서** 넘긴다(입력의 branchId 무시), null 이면 branchId 없이 기존 동작. 마스터는 `input.branchId`. 라우터의 **기존 메모리 필터(canAccessLead·마스터 branchId)는 그대로**(3중 방어). 라우터는 계속 `../db.js` 에서 import.
- **지표 count**(새 파일 db/metricsCounts.ts): `totalToday` = 지점 청크(10개)마다 `where("branchId","in",청크).where("createdAt",">=",s).where("createdAt","<=",e).orderBy("createdAt","desc").count()` 합산(리터럴 한 줄 체인, 전 지점이면 branchId 조건 없이 같은 모양 — orderBy desc 를 빼면 인덱스 정합 게이트가 ASC 를 요구해 FAIL). `inProgress` = stage 마다 `leadStage ==` × branchId `in` 청크 쿼리 합산(`in` 두 번 겹치지 않음). 두 count 는 **독립 폴백**(실패 시 기존 300건 표본 값 + `captureServerError` 단계명 `metricsCounts`). count 는 **캐시(메모리·Redis) 미적중 계산 경로 안에서만** 실행.
- 응답에 `countIncludesHidden?: boolean`(optional — Redis 옛 캐시·adminOpsMetrics.scope.test.ts:5 타입 리터럴 보호): count 값을 실제로 쓴 필드가 하나라도 있으면 true, 둘 다 폴백이면 false. 화면 변경 없음(사장님 판단 항목으로 REPORT 에).
- completionRate 등 나머지 지표는 **기존 표본 그대로**(count totalToday 로 재계산 금지). 표본 조회 실패는 기존처럼 throw(metrics.assignee.test.ts:26-37 유지).
- **개요 truncated**: AdminOverview 에 `useI18n`(@/lib/i18n/useI18n) import, overview.summary 응답 `truncated` 가 true 면 카드 위에 `t("opsDashboard.overviewTruncatedNotice")`("최근 5,000건 기준으로 집계했어요") — 한글 리터럴 추가 금지(관리자 TSX 한글 래칫). 키는 ko 는 :830 다음 줄, 나머지 7개 언어는 위치 무관, **8개 모두 실번역**(ko 와 같은 한글 금지 — check-i18n identical 검사).

## 할 일과 시험 (실패하는 시험 먼저)
1. **지점 쿼리화**(crm.ts·adminOps.ts): 새 `crmList.branch.test.ts` — 가짜 쿼리는 **where 필터·createdAt desc 정렬·limit(300)을 실제로 적용**(적용 안 하면 수정 전에도 통과). 타 지점 400건 + 자기 지점 5건(400건보다 **오래된** createdAt) 시드 → 지점 manager 결과에 자기 지점 5건 모두, agent 는 미배정+본인 건 / 조합: branchId 단독·branchId+assigneeId 는 where 있음, branchId+stage·branchId+overdueOnly 는 where 없음(호출 기록 단언) / 비마스터가 입력에 타 지점 branchId → 쿼리엔 자기 지점, 결과에 타 지점 0 / 지점 없는 비마스터 → where 없이 기존 동작 / 타 지점 행이 섞인 목 응답에도 라우터가 거름(branch.isolation.test.ts 기존 단언 유지).
2. **지표 count**(metricsCounts.ts·metrics.ts): `metricsCounts.test.ts` — 오늘 신규 450건 목에서 totalToday 450 / 지점 12개(청크 2) 합산 / inProgress stage별 합산 / totalToday count 만 실패 → 그 필드만 표본 값·captureServerError 1회·countIncludesHidden true(inProgress 는 count 사용) / 둘 다 실패 → false / Redis 적중 시 count 0회(:97 단언 유지). metrics 시험 목에 count() 추가, `metrics.cache.test.ts:105·:121` 의 호출 수 단언은 4(consultationRequests 3·agentAttendances 1)로 갱신 허용, 그 밖의 기존 단언 유지.
3. **개요 안내**(AdminOverview.tsx·locales): AdminOverview.test.tsx:58 의 `truncated` 를 변수로 — true → 문구 렌더, false → 없음.

## 절대 하지 마라 / 해도 되는 것
- 하지 마라: listConsultationRequests 를 다른 파일로 이동(복호화 함수 fromFirestoreDoc 를 잘못 가져오면 목록에 암호문이 나간다), 새 인덱스 쿼리, PL-W1D 파일 수정, 칸반 KPI 수정(후속), 라우터 반환 모양 변경(배열 유지), push.
- 해도 된다: 새 파일 metricsCounts.ts, 시험 목 보강, 위에서 허용한 단언 갱신.

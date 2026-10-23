---
intent: PL-PLD1 — 사장님 10-23 "담당 및 진행 칸이 있어도 세컨드잡 리드에 관련된 게 없어서 그렇게 볼 수가 없어, 상담 관리처럼 만들어줘야 되는 거 아니야?". 조사(서브) 결과: ① 서랍에서 담당자를 바꿔도 `assignedToUserId` 만 써서(partnerLeads.ts:163) 목록은 늘 '미배정'(목록은 assigneeName 을 읽음) ② 목록에 상담 결과가 없고 담당자·우선순위·결과 필터가 없다 ③ 탭이 접수/면접·상담/승인/거절이라 '보류·관심 없음'이 섞인다 ④ 행 상태 선택지 9개 중 4개는 서버가 거부(서버 enum 5개) ⑤ 100건 넘으면 101번째부터 안 보인다.
risk: medium
owns:
  - customer-home/server/db/partnerLeads.ts
  - customer-home/server/partnerLeads.assignee.pld1.test.ts
  - customer-home/client/src/pages/AdminPartnerLeads.tsx
  - customer-home/client/src/pages/AdminPartnerLeads.test.tsx
  - customer-home/client/src/components/admin/partner-leads/PartnerLeadRow.tsx
  - customer-home/client/src/components/admin/partner-leads/PartnerLeadFilterChips.tsx
  - customer-home/client/src/components/admin/partner-leads/PartnerLeadFilterChips.test.tsx
  - customer-home/client/src/components/admin/partner-leads/usePartnerLeadFilters.ts
  - customer-home/client/src/components/admin/partner-leads/leadFilterUtils.ts
  - customer-home/client/src/components/admin/partner-leads/leadFilterUtils.stage.test.ts
  - customer-home/client/src/components/admin/partner-leads/PartnerPipelineTabs.tsx
  - customer-home/client/src/components/admin/partner-leads/PartnerPipelineTabs.test.tsx
  - customer-home/client/src/components/admin/partner-leads/partnerLeadTexts.ts
  - customer-home/client/src/hooks/useLeadInbox.ts
  - customer-home/client/src/pages/AdminPartnerLeads.css
  - _prod_batches/REPORT_PL-PLD1.md
owns_source: 클로드 확인(main 5250607, 서브 조사) — 담당자 쓰기 server/db/partnerLeads.ts:154-179 updateOperationsLead(:161 priority, :162 resultType, :163 assignedToUserId 만), 비교: 상담 관리 server/procedures/updateConsultationRequest.ts:39-41 은 assigneeId·assigneeName·assignedToUserId 셋 다 / 목록 행 assigneeName = 문서 data.assigneeName 그대로(server/leadAccessHelpers.ts:172) / 페이지 client/src/pages/AdminPartnerLeads.tsx(195줄 — 여유 5줄) :25 `useLeadInbox({source:"partner"})`, :26 staff(partnerAdmin.staffUsers), :73 기간 퀵바, :78 PartnerPipelineTabs, :84-109 검색·정렬, :113-131 PartnerLeadRow 목록 / PartnerLeadRow.tsx(111줄) :57-110, :80-85 우선순위·담당자 / 탭 PartnerPipelineTabs.tsx:24-30(전체/접수/면접·상담/승인 완료/거절), 분류 leadFilterUtils.ts:50-81 partnerStageOf(resultType 미사용), 상태 선택지 leadFilterUtils.ts:1-11(9개) vs 서버 server/db/partnerTypes.ts:4 leadStatuses(new/contacted/qualified/closed/archived 5개), 우선순위 leadFilterUtils.ts:20-25, 결과 partnerLeadTexts.ts:116-122 CONSULTATION_RESULT_OPTIONS(상담 예정/관심 있음/보류/관심 없음/전환 완료) / 필터 훅 usePartnerLeadFilters.ts(132줄) :67-88 개수, :95-123 필터 / 페이지 크기 server/db/leadInboxPage.ts:121 pageSize 100, client/src/hooks/useLeadInbox.ts:34-42 hasMore·nextCursor 미사용(122줄).
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-PLD1 — 세컨드잡 리드 목록을 상담 관리처럼

## 공통 규칙
owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. 한글은 파일 편집 도구로, 커밋 전 diff 에 `??` 없는지 확인. 200줄 규칙(AdminPartnerLeads.tsx 는 줄 수를 늘리지 마라 — 새 UI 는 새 컴포넌트로). **실패하는 시험 먼저**. 하네스 포그라운드. 커밋 항목별 `feat(coway): PL-PLD1-<번호> …` + REPORT(verify 원문 끝 40줄). **PartnerLeadDetailPanel.tsx·PartnerLeadDetailSections.tsx 는 PL-BK1 소관 — 건드리지 마라.**

## 할 일
1. **담당자 버그**(서버, 시험 먼저 partnerLeads.assignee.pld1.test.ts): updateOperationsLead 가 담당자를 바꿀 때 `assignedToUserId`·`assigneeId`·`assigneeName`(getUserByOpenId 로 이름 조회, 없으면 openId) 셋을 함께 쓰고, 빈 값이면 셋 다 null. 시험: 지정 → 세 필드 / 해제 → 세 필드 null / 없는 사용자 id → 기존 규칙대로(지금 동작 확인 후 같게) / 이벤트 기록 유지.
2. **기존 데이터 이름 보완**(화면): 행의 담당자 이름이 비어 있고 `assignedToUserId` 가 있으면 페이지가 이미 가진 staff 목록에서 이름을 찾아 보여준다(PartnerLeadRow 에 prop 으로).
3. **행에 상담 결과**: PartnerLeadRow.tsx 우선순위·담당자 칸에 `resultType` 칩(없으면 "결과 미정"). 목록 위 머리글 한 줄(이름·희망 시간·연락 방법·우선순위/담당/결과·추천 코드·상태) — 새 컴포넌트 또는 PartnerLeadFilterChips.tsx 안에.
4. **필터 칩 줄** PartnerLeadFilterChips.tsx(새 파일): 담당자(staff + '미배정'), 우선순위(4개), 상담 결과(5개 + '미정') select 3개 + '필터 초기화'. 상태·로직은 usePartnerLeadFilters.ts(담당자 비교는 `assignedToUserId ?? assigneeId`). 탭 개수는 필터를 적용한 뒤 센다. 시험: 각 필터 단독·조합 / 미배정 / 초기화.
5. **탭 재구성**: `전체 / 지원 중(접수·면접·상담이면서 결과가 보류·관심 없음이 아님) / 승인 완료 / 보류·탈락(거절 또는 결과 보류·관심 없음)` — 한 건은 전체 말고는 한 탭에만(시험). partnerStageOf 에 resultType 입력 추가, 탭 라벨은 partnerLeadTexts.ts. 기존 시험(leadFilterUtils.stage.test.ts·PartnerPipelineTabs.test.tsx·AdminPartnerLeads.test.tsx)은 새 탭 사실로 갱신(단언 삭제 금지).
6. **상태 선택지**: 행 상태 select 를 서버 leadStatuses 5개(new/contacted/qualified/closed/archived)에 대응하는 것만 보이게(라벨은 지금 한국어 라벨 재사용). 서버가 거부할 값은 목록에서 뺀다. 시험: 선택지 5개.
7. **101건 이후**: useLeadInbox.ts 가 서버 `hasMore`·`nextCursor` 를 받아 목록 끝에 '더 보기' 버튼(누르면 다음 페이지를 이어 붙임). 고객 쪽 사용처(source 없이 호출하는 곳)는 버튼을 안 보여줘도 동작이 같아야 한다(기존 반환 필드 유지, 새 필드만 추가). 시험: hasMore true → 더 보기 → 두 페이지 합쳐 표시.

## 하지 마라 / 해도 된다
- 하지 마라: 고객 상담 관리 화면·AdminCustomerTable·LeadSearchBar·searchLeads 변경, 서버 leadStatuses·우선순위·결과 enum 변경, 일괄 작업 추가(이번 범위 밖), 상세 서랍 파일 수정.
- 해도 된다: 새 컴포넌트·시험 파일, CSS 추가.

## r1 검수 반영(상위 모델 적대 검수 10-23 — 위 본문과 충돌하면 이 절이 우선)
owns 추가: customer-home/scripts/admin-qa/uxTabTargets.mjs, customer-home/scripts/admin-qa/ux-sweep.test.mjs, customer-home/scripts/check-admin-qa.test.mjs, customer-home/client/src/hooks/useLeadInbox.loadMore.pld1.test.ts, customer-home/client/src/components/admin/partner-leads/leadAssignee.ts.
1. uxTabTargets.mjs:7 의 탭 라벨을 새 탭 라벨로 갱신(관련 시험 2개도 새 라벨로 — 단언 삭제 금지).
2. 더 보기: useLeadInbox 의 useQuery·refetch·useAdminDashboardRefresh 인자는 그대로(useLeadInbox.refresh.test.ts 를 깨지 마라, useInfiniteQuery 금지). 다음 페이지는 버튼 클릭 때만 `utils.leadInbox.list.fetch({ source, scope, cursor })`. 합치기 규칙: id 로 중복 제거(1페이지 최신 우선), 1페이지 refetch 때 추가 페이지 유지, hasMore 면 결과 0건이어도 버튼 표시, 0건 페이지 오류 없이 처리, hasMore 동안 탭 개수 옆 "+". 시험은 useLeadInbox.loadMore.pld1.test.ts.
3. 탭 판정 순서: ① 승인(approved) → 승인 완료 ② 기존 partnerStageOf 의 rejected 조건 전부 또는 resultType ∈ {보류, 관심 없음} → 보류·탈락 ③ 나머지 → 지원 중. 시험: approved+보류 → 승인 완료, closed+pending, resultType null, 목록 밖 문자열.
4. 담당자: 서버 leadAssigneeOf(leadAccessHelpers.ts:20)와 같은 순서(`assigneeId || assignedToUserId`, 빈 문자열은 없음 취급)의 헬퍼를 leadAssignee.ts 에 두고 행·필터가 함께 쓴다. 이름은 staff 목록(openId·문서 id 둘 다 매칭) → assigneeName → 미배정. 변형 시험: assigneeId 만 있는 문서, 두 필드가 다른 문서, staff 에 없는 id.
5. **서버 할 일 1 수정**: 담당자 변경 때 `assignedToUserId` 와 `assigneeName` 만 쓴다(**assigneeId 는 쓰지 마라** — autoAssign.ts:157 상담원 당일 배정 수·crm.ts:93·admin.users.ts:153 에 세컨드잡 리드가 섞인다). 기존 규칙(존재 검증 없이 저장) 유지 명시. 시험 추가: 상태만 바꾸는 호출은 담당 필드를 건드리지 않음 / openId 없는 직원은 getUserByOpenId 의 문서 id 대체 조회로 이름 / 이름 빈 사용자는 openId.
6. 상태 select: statuses 맵(leadFilterUtils.ts:1-11)은 그대로(상세 서랍 getStatusLabel 이 씀). 행 select 옵션만 server/db/partnerTypes.ts:4 leadStatuses 5개 — 시험에서 배열 일치 단언. 현재 값이 5개 밖이면 그 값을 disabled 옵션으로 보여 준다.
7. AdminPartnerLeads.tsx 줄 확보: 검색·정렬 툴바(:84-109)를 PartnerLeadFilterChips.tsx 로 옮기는 것 허용, 머리글·더 보기도 그 파일에서 export. 200줄을 넘게 되면 멈추고 REPORT.
8. 탭 개수 = 날짜 + 3필터 적용 후(검색어 제외).

## r2 이어서(10-23 클로드) — 이 레인에는 직전 시도가 남긴 **커밋 안 된 변경**이 있다(1~7 구현 완료, 하네스 62/63)
owns 추가: customer-home/client/src/lib/adminHelp/screens/partners.ts
1. 남은 실패: check-admin-help "도움말 낡음: /partner-leads — AdminPartnerLeads.tsx 이 바뀌었습니다". partners.ts '/partner-leads' 항목에 바뀐 화면을 한 줄 반영("담당자·우선순위·상담 결과로 걸러 보고, 탭은 지원 중·승인 완료·보류·탈락으로 나뉩니다. 100건이 넘으면 목록 끝 '더 보기'.") 후 `MSYS_NO_PATHCONV=1 node scripts/admin-help-hash.mjs /partner-leads` 값으로 sourceHash·reviewedAt 갱신.
2. 지금까지의 변경을 **할 일 번호별로 커밋**(`feat(coway): PL-PLD1-<번호> …`)하고 REPORT 를 커밋. 남아 있는 변경을 원복하지 마라(checkout·reset·stash 금지).
3. verify(하네스) 를 다시 포그라운드로 끝까지 돌려 63/63 원문을 REPORT 에.

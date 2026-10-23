---
intent: PL-LV1 — 사장님 10-23(관리자 '직원 승인·권한·OTP' 화면 스크린샷) "이런 형식의 휴가 말고 캘린더로 해서 기간을 정할 수 있게, 탭도 분류하고". 지금 '배정 제외(휴가)'는 날짜 하나(그날까지 제외)만 정한다 → **달력에서 시작일~종료일을 골라** 기간을 정하게 하고, 길게 쌓인 직원 목록을 **탭(승인 대기·활동 중·휴가·거절/퇴사)** 으로 나눈다. 휴가 기간 중에만 자동 배정에서 빠진다(미래 휴가는 시작일 전까지 배정됨).
risk: medium
owns:
  - customer-home/shared/leavePeriod.ts
  - customer-home/shared/leavePeriod.test.ts
  - customer-home/server/routers/admin.ts
  - customer-home/server/db/admin.users.ts
  - customer-home/server/db/assignCandidates.ts
  - customer-home/server/db/assignCandidates.test.ts
  - customer-home/server/db/autoAssign.ts
  - customer-home/server/db/attendance.ts
  - customer-home/server/admin.assignPause.lv1.test.ts
  - customer-home/client/src/components/admin/AgentAssignPauseControl.tsx
  - customer-home/client/src/components/admin/AgentAssignPauseControl.test.tsx
  - customer-home/client/src/components/admin/LeaveRangeCalendar.tsx
  - customer-home/client/src/components/admin/LeaveRangeCalendar.test.tsx
  - customer-home/client/src/pages/AdminUserApproval.tsx
  - customer-home/client/src/pages/AdminUserApproval.test.tsx
  - customer-home/client/src/lib/leaveTexts.ts
  - customer-home/client/src/lib/adminHelp/screens/operations.ts
  - customer-home/client/src/locales/ko.json
  - customer-home/client/src/locales/en.json
  - customer-home/server/crmDispatcher.test.ts
  - customer-home/server/db/autoAssign.test.ts
  - partners-recruiting/server/db/assignPool.ts
  - partners-recruiting/server/db/leavePeriod.ts
  - partners-recruiting/server/assignPool.extra.test.ts
  - _prod_batches/REPORT_PL-LV1.md
owns_source: 클로드 확인(main c8eca0a) — server/routers/admin.ts:118-129 setAssignPause(presidentProcedure, 입력 `{ userId, until: YYYY-MM-DD | null }`, 과거 날짜 거부 :123-125, upsertUser `assignPausedUntil` :126, 감사 로그 `user.set_assign_pause` :127) / 휴가 판정 3곳(모두 `assignPausedUntil >= 오늘(KST)`): server/db/assignCandidates.ts:51·:90, server/db/autoAssign.ts:175(트랜잭션 안 `txOnLeave`) / 사용자 형 server/db/admin.users.ts:10·11·13(assignPausedUntil), :35 쓰기, :84 읽기 / server/db/attendance.ts:104·:140 / 화면 client/src/components/admin/AgentAssignPauseControl.tsx(170줄, `type="date"` 하나 :69 근처, 저장·해제 버튼) — 사용처 client/src/pages/AdminUserApproval.tsx:90 하나 / AdminUserApproval.tsx(186줄) :57 pendingUsers, :58 activeAdmins, :59 rejectedUsers 를 세 구역(:136·:149·:162)으로 위아래 나열 / 탭 컴포넌트 client/src/components/ui/tabs.tsx 있음, 달력 라이브러리 없음(package.json 에 react-day-picker·date-fns 없음) / 도움말 client/src/lib/adminHelp/screens/operations.ts:57-74 '/approvals'(sourceFiles AdminUserApproval.tsx, sourceHash 8dcba095b5fd) / 날짜 shared/kst.ts ymdKst.
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness && cd ../partners-recruiting && npm run check && npm run harness && npm test
attempt: 1
open:
  - none
---

# PL-LV1 — 휴가 기간 달력 + 직원 목록 탭

## 공통 규칙
1. 재해석 금지. owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, **`npm install` 금지(달력은 직접 만든다 — 새 패키지 금지)**. 한글은 파일 편집 도구로, 커밋 전 diff 에 `??` 없는지 확인. 200줄 규칙.
2. **실패하는 시험 먼저.** 커밋 항목별 `feat(coway): PL-LV1-<번호> …` + REPORT(verify 원문 끝 40줄). 하네스 포그라운드.
3. 날짜는 전부 KST `YYYY-MM-DD` 문자열(ymdKst). `toISOString()` 금지.

## 할 일
1. **shared/leavePeriod.ts**(순수, 시험 먼저). 입력 정리 규칙(세 함수 공통): 앞뒤 공백 제거 후 `YYYY-MM-DD` 실제 달력 날짜가 아니면 **없는 값(null)으로 본다**. `isOnLeave(from, until, todayKst): boolean` — until 없으면 false, from 없으면(기존 데이터) until >= today 면 true, 있으면 from <= today <= until. `leaveStatus(from, until, todayKst)` → `"none"`(until 없음) | `"ended"`(until < today) | `"scheduled"`(from 있고 today < from) | `"onLeave"`(그 외). `leaveDays(from, until): number | null` — 둘 다 있으면 양끝 포함 일수, 하나라도 없으면 null. 시험에 `from=" "`·`until="2026-10-30"` → from 없음 취급(onLeave 판정은 until 기준), `until="2027-02-30"` → none. 시험: 기존 데이터(from 없음, until 오늘·내일·어제) / from 내일 → scheduled·배정 가능 / from 오늘 → onLeave / until 어제 → ended / 공백·잘못된 형식 → false.
2. **서버 판정 4곳**(고객 assignCandidates.ts:51·:90, autoAssign.ts:175 트랜잭션 안 + **세컨드잡 partners-recruiting/server/db/assignPool.ts:57·:65** — 같은 users 문서를 읽는다)을 `isOnLeave(assignPauseFrom, assignPausedUntil, today)` 로 교체. 세컨드잡은 앱 간 import 금지라 같은 함수를 partners-recruiting/server/db/leavePeriod.ts 에 **복사**(고객 shared/leavePeriod.ts 와 본문 동일). assignPool.ts 매핑에 assignPauseFrom 도 읽는다. assignCandidates.test.ts·**crmDispatcher.test.ts(crmDispatcher.ts:39 경로)·autoAssign.test.ts(:171-177 트랜잭션 재검증 경로)**·partners assignPool.extra.test.ts 각각에 "미래 휴가(from 내일) 직원은 오늘 배정됨 / 기간 중이면 제외 / 기존 데이터(from 없음, until 오늘) 제외" 추가(기존 단언 유지). crmDispatcher.ts 가 직접 휴가를 판정하면 그곳도 isOnLeave 로 바꾸고 owns 에 없으면 REPORT 에 적고 멈춰라.
3. **저장**: setAssignPause 입력을 `{ userId, from: YYYY-MM-DD | null (선택), until: YYYY-MM-DD | null }` 로. until null → 두 필드 모두 null(해제). until 이 있고 from 이 생략 **또는 null** → 오늘로 정규화. 검증: 두 날짜 모두 **실제 달력 날짜**(예 2027-02-30·2026-13-01 → BAD_REQUEST — 연·월·일로 Date 를 만들어 되돌렸을 때 같은지 확인), until < 오늘 → BAD_REQUEST, from > until → BAD_REQUEST, 기간 366일 초과 → BAD_REQUEST. upsertUser 로 `assignPauseFrom`·`assignPausedUntil` 함께 쓰기(admin.users.ts 형·:35·:84 에 `assignPauseFrom` 추가, attendance.ts 도 같이 읽어 반환). 감사 로그 before/after 에 두 필드. 권한(presidentProcedure)·나머지 그대로. 시험 admin.assignPause.lv1.test.ts: 정상 기간 저장 / from 생략 → 오늘 / from null → 오늘 / 역전·과거·366일 초과·2027-02-30 → BAD_REQUEST 이고 **upsert·감사 0회** / 해제 → 둘 다 null / 팀장 호출 → FORBIDDEN·쓰기 0.
4. **달력** LeaveRangeCalendar.tsx(≤150줄, 시험 먼저): 한 달 격자(일~토, 이전/다음 달 버튼), 첫 클릭 = 시작일, 둘째 클릭 = 종료일(시작보다 앞을 누르면 그날을 새 시작일로), 기간 칸 강조, 오늘 이전 날짜는 비활성. `value {from, until}`·`onChange`. 각 날짜는 `<button aria-label="2026년 10월 25일">`, 휴대폰 폭에서 칸 최소 36px. 시험: 두 번 클릭 → onChange(from, until) / 역순 클릭 / 과거 날짜 disabled / 다음 달 이동.
5. **AgentAssignPauseControl.tsx**: 날짜 입력 하나를 '기간 선택' 버튼 → 팝오버(components/ui/popover.tsx)에 LeaveRangeCalendar. 선택 요약 "10월 25일(토) ~ 10월 28일(화) · 4일", 상태 배지(휴가 중 / 휴가 예정 / 없음), 저장(저장 중 비활성)·해제. 문구는 전부 i18n 키(`agentPause.*` 기존 키 체계에 이어서 — 기간 선택·상태 배지·탭 이름·달력 이전/다음 달·날짜 aria-label 형식)로 `t(key, { defaultValue })` 호출, client/src/locales/ko.json·en.json 에 키 추가(다른 언어 파일은 defaultValue 로 대체 — 수정 금지). leaveTexts.ts 에는 키 상수만. 기존 시험은 새 동작으로 갱신(단언 삭제 금지 — 같은 의미로 바꿔 유지).
6. **탭** AdminUserApproval.tsx: 세 구역 세로 나열을 tabs.tsx 탭 4개로 — `승인 대기 (n)` / `활동 중 (n)`(활동 직원 중 leaveStatus 가 none 또는 ended) / `휴가 (n)`(활동 직원 중 onLeave 또는 scheduled) / `거절·퇴사 (n)` — **네 탭은 서로 겹치지 않는다**(한 사람은 한 탭에만, 시험으로 확인). 기존 데이터(시작일 없음)는 "시작일 미기록 ~ 10월 25일(일)", 남은 일수는 오늘~종료일 양끝 포함으로 표시(시험). 기본 탭: **제어 상태**(useState + 조회 완료 시 한 번만 결정): 목록 조회가 처음 끝났을 때 승인 대기가 1명 이상이면 승인 대기, 아니면 활동 중. 그 뒤엔 사용자가 고른 탭 유지(defaultValue 로 로딩 전 [] 에 고정하지 마라). 시험: 로딩 → 승인 대기 1명 데이터 도착 시 승인 대기 탭 선택. 검색어는 모든 탭에 적용, 개수도 검색 결과 기준. 휴가 탭 각 줄에 기간·남은 일수. 200줄을 넘으면 탭 내용 목록을 하위 컴포넌트 파일로 분리(owns 에 없는 새 파일이 필요하면 `client/src/components/admin/StaffApprovalTabs.tsx` 하나만 추가 허용 — REPORT 에 적어라). 시험: 탭 4개와 개수 / 휴가 탭에 기간 중·예정 직원만 / 승인 대기 0명이면 활동 중이 기본.
7. 도움말 operations.ts '/approvals' 에 "휴가는 달력에서 시작일과 종료일을 고르며, 그 기간에만 자동 배정에서 빠집니다." 한 줄 추가 + sourceHash 갱신(`MSYS_NO_PATHCONV=1 node scripts/admin-help-hash.mjs /approvals`).

## 하지 마라 / 해도 된다
- 하지 마라: 새 패키지, 여러 휴가 기간 동시 저장(한 사람당 한 기간), 권한 변경, 휴가 중 사용자에게 이미 배정된 상담 회수.
- 해도 된다: 새 파일(위 목록 + StaffApprovalTabs.tsx), 기존 시험 기대값을 새 동작으로 갱신.

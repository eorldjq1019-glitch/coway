---
intent: PL-QA1 — 사장님 10-23(운영 대시보드 '상담원 순위' 스크린샷: QA 점검(상담원)·(지점장)·(팀장) 3줄) "상담원 순위나 어느 곳이든 저 QA 계정이 뜨면 안 되지". 관리자 실주행 점검 계정(openId `qa-system-agent`·`qa-system-manager`·`qa-system-branch-manager`·`qa-system-developer`, scripts/admin-qa/live-auth.mjs:12-18)은 users 문서에 `systemAccount: true` 가 없고 이메일도 `.local` 이 아니라 지금 거르는 조건(systemAccount 또는 .local 이메일)에 안 걸린다. 판정을 한 함수로 모아 `qa-system-` openId 도 시스템 계정으로 보고, 직원이 보이는 모든 목록·순위·배정에서 뺀다.
risk: medium
owns:
  - customer-home/shared/testAccount.ts
  - customer-home/shared/testAccount.test.ts
  - customer-home/server/db/analyticsLeads.ts
  - customer-home/server/db/analyticsLeads.qa1.test.ts
  - customer-home/server/db/admin.users.ts
  - customer-home/server/db/assignableGuard.ts
  - customer-home/server/db/assignCandidates.ts
  - customer-home/server/db/attendance.ts
  - customer-home/server/db/autoAssign.ts
  - customer-home/server/db/partnerLeads.ts
  - customer-home/server/systemUser.qa1.test.ts
  - customer-home/server/routers/admin.ts
  - customer-home/server/systemAccount.hidden.test.ts
  - partners-recruiting/server/db/operations.ts
  - partners-recruiting/server/db/systemUser.ts
  - partners-recruiting/server/systemUser.qa1.test.ts
  - _prod_batches/REPORT_PL-QA1.md
owns_source: 클로드 확인(main 8dc7850) — 점검 계정 정의 scripts/admin-qa/live-auth.mjs:12-18(uid = openId, 이름 "QA 점검(…)"; 문서에 systemAccount 를 쓰는 코드 없음) / 지금 판정: shared/testAccount.ts:2-4 `isTestAccountEmail`(.local 이메일만) / 거르는 곳 — server/db/admin.users.ts:83(systemAccount 매핑)·:95·:116(직원 목록·listAssignees 에서 super_admin·systemAccount 제외), server/db/assignableGuard.ts:44-45, server/db/assignCandidates.ts:49-50, server/db/attendance.ts:118-119, server/db/autoAssign.ts:176(트랜잭션 안), server/db/partnerLeads.ts:20(세컨드잡 담당자 목록 staffUsers) / **거르지 않는 곳**: server/db/analyticsLeads.ts:59-69 `computeAgentPerformanceMetrics`(상담원 순위 — role 만 봄), :145-169 users 조회. 참고(수정 금지): scripts/unassign-system-accounts.mjs:7-12 `isSystemUser`(같은 의미의 스크립트 쪽 판정).
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness && cd ../partners-recruiting && npm run check && npm run harness && npm test
attempt: 1
open:
  - none
---

# PL-QA1 — 점검 계정을 모든 직원 목록에서 숨김

owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지, 운영 데이터 쓰기 금지(코드만). 한글은 파일 편집 도구로. 하네스 포그라운드. 커밋 항목별 `fix(coway): PL-QA1-<번호> …` + REPORT(verify 원문 끝 30줄).

## 할 일
1. **실패하는 시험 먼저** shared/testAccount.test.ts: 새 `isSystemUser(u: { openId?: unknown; email?: unknown; systemAccount?: unknown } | null | undefined): boolean` — `systemAccount === true` → true / `.local` 이메일 → true / openId 가 `qa-system-` 로 시작(대소문자 무시, 앞뒤 공백 제거) → true / 일반 직원(openId 임의, gmail) → false / null·undefined → false / openId `"xqa-system-1"` → false(접두어만). 기존 `isTestAccountEmail` 은 그대로 export.
2. 위 owns 의 서버 거르기 지점을 모두 `isSystemUser(문서 데이터 또는 사용자)` 한 번 호출로 바꾼다(기존 조건과 의미가 줄어들면 안 된다 — systemAccount·.local 은 계속 걸린다). admin.users.ts 는 목록 매핑 :83 에서 `systemAccount: isSystemUser(d)` 로 계산해 :95·:116 필터가 그대로 동작하게. autoAssign.ts:176 은 트랜잭션 안 판정만 교체.
2-1. **개발자 화면도**: admin.ts:91 처럼 super_admin 이 `listUsers(true)` 로 숨김을 우회해도 `isSystemUser` 계정은 **includeHiddenDev 와 무관하게 항상 제외**(일반 super_admin 계정 표시는 지금대로). server/systemAccount.hidden.test.ts:71-80·105-115 의 "개발자에겐 보인다" 기대는 "일반 super_admin 은 보이고 시스템·점검 계정은 안 보인다"로 갱신(단언 삭제 금지).
2-2. **세컨드잡 쪽**: partners-recruiting/server/db/operations.ts 의 `listStaffUsers`·`listAllUsersForAdmin`(같은 users 컬렉션)에도 같은 판정 — 앱 간 import 금지라 partners-recruiting/server/db/systemUser.ts 에 `isSystemUser` 를 **복사**(본문 동일)해 쓴다. 시험 partners-recruiting/server/systemUser.qa1.test.ts.
3. **상담원 순위** analyticsLeads.ts `computeAgentPerformanceMetrics`: 먼저 users 에서 `isSystemUser` 인 openId 집합(제외 집합)을 만들고, **users 루프와 리드 루프(:89-98, 담당자 id 로 행을 새로 만드는 곳) 모두에서** 제외 집합에 있거나 담당자 id 가 `qa-system-` 로 시작하면 건너뛴다(users 조회 결과에 없어도). 시험 analyticsLeads.qa1.test.ts: users 에 `qa-system-agent`·`qa-system-manager`·일반 상담원 1명 → 결과에 일반 상담원만 / 점검 계정에게 배정된 리드가 있어도 순위에 행이 생기지 않음.
4. 통합 시험 systemUser.qa1.test.ts: 직원 목록(listUsers 기본)·listAssignees·세컨드잡 staffUsers·출근 현황(attendance 목록)·배정 후보(assignCandidates) 각각에 openId `qa-system-branch-manager` 사용자가 **나오지 않음**, 일반 직원은 나옴.

## 하지 마라 / 해도 된다
- 하지 마라: 운영 Firestore 문서 수정 스크립트 실행, 점검 계정 로그인·권한 동작 변경(점검 계정은 여전히 로그인·실주행 가능해야 한다 — 숨기는 건 목록·순위·배정뿐), scripts/ 수정.
- 해도 된다: 새 시험 파일.

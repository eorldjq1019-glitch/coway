---
intent: PL-LANE1 — 10-24 배포 전 관리자 QA 레인 3회(main f042887·f7824ac·6e2db6e) 모두 시나리오 admin.updateUserName·admin.setUserBranch 2건이 같은 이유로 실패(`.admin-user-card-wrapper` 에서 "qa-lane-agent" 카드 10초 안에 안 보임). 원인(클로드 확인): PL-QA1(c6f6fdd, 10-23 19:22 — 마지막 facts 7ac5a71 이후)이 isSystemUser 로 이메일이 `.local` 로 끝나는 계정을 점검 계정으로 보고 사용자 관리 목록에서 숨긴다(의도된 동작, shared/testAccount.ts:3 `/@[^@\s]+\.local$/i`). 그런데 레인 시나리오가 만드는 점검 직원 계정 이메일이 `qa-lane-agent@coway-2026.local` 이라 같이 숨겨진다. 앱이 아니라 시나리오 데이터를 새 규칙에 맞춘다.
risk: low
owns:
  - customer-home/scripts/admin-qa/scenarios/write-safe-admin.mjs
  - customer-home/scripts/admin-qa/scenarios/external-portal.mjs
  - _prod_batches/REPORT_PL-LANE1.md
owns_source: 클로드 확인(main 6e2db6e) — `grep -rn "coway-2026.local\|qa-lane-agent" customer-home/scripts/admin-qa customer-home/server` → write-safe-admin.mjs:15-19(users/qa-lane-agent 문서 set, email "qa-lane-agent@coway-2026.local"), :39·:41·:77·:79(검색어·카드 필터 "qa-lane-agent"), external-portal.mjs:30·:35(같은 문서, 같은 이메일). 실패 원문: c:/tmp/dep1024c/customer-home/_prod_batches/ADMIN_FULL_QA_20260918/facts-full.json scenarios["admin.updateUserName"].error. 시험 파일 중 qa-lane-agent 를 참조하는 것 없음(grep).
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-LANE1 — QA 레인 점검 직원 계정 이메일을 새 숨김 규칙에 맞춤

이 레인에서 실행. owns 밖 수정 금지(특히 shared/testAccount.ts·admin.users.ts·judge·check-* 검사 도구 수정 금지), push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. 모든 명령 포그라운드. QA 레인(lane.mjs)은 돌리지 마라 — 클로드가 돌린다. 커밋 `test(coway): PL-LANE1 QA 레인 점검 직원 이메일을 .local 밖으로` + REPORT(verify 원문 끝 40줄).

## 할 일
1. write-safe-admin.mjs 와 external-portal.mjs 의 `"qa-lane-agent@coway-2026.local"` 두 곳을 모두 `"qa-lane-agent@example.com"` 으로 바꾼다(문서 id·openId·이름·검색어·카드 필터 "qa-lane-agent" 는 그대로).
2. 다른 줄은 바꾸지 마라.

## 하지 마라 / 해도 된다
- 하지 마라: 시나리오 단언·대기 시간 완화, 시나리오 삭제·건너뛰기, 앱 소스 수정.
- 해도 된다: 없음(두 줄 교체만).

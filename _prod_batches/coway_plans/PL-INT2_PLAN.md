---
intent: PL-INT2 — main 하네스의 유일한 FAIL(check-admin-help /overview — PL-B2b 가 개요 화면에 '최근 일부만 집계' 안내를 추가) 을 닫아 다음 레인들이 하네스 exit 0 기준에서 출발하게 한다.
risk: low
owns:
  - customer-home/client/src/lib/adminHelp/screens/operations.ts
  - _prod_batches/REPORT_PL-INT2.md
owns_source: 클로드 확인(main 6074b9f) — `cd customer-home && node scripts/check-admin-help.mjs` 출력 "도움말 낡음: /overview — client/src/pages/AdminOverview.tsx 이 바뀌었습니다" 1건, /overview 항목은 client/src/lib/adminHelp/screens/operations.ts, 화면 변경 커밋은 e0214b5(PL-B2b-3 개요 화면 truncated 안내).
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 2
prior_failure:
  - 1차 시도가 셸(PowerShell)로 파일을 써서 추가한 한국어 문장이 "?? ???" 물음표로 깨진 채 커밋됐다(fc6e2c9) — 하네스는 이걸 못 잡는다. 문장 수정은 반드시 파일 편집 도구로 하고, 커밋 전 operations.ts 에서 `??` 를 grep 한 결과가 0줄인지 확인해 REPORT 에 붙여라. REPORT 도 BOM 없이.
open:
  - none
---

# PL-INT2 — /overview 도움말 원장

## 공통 규칙
1. owns 밖 수정 금지. push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지.
2. 시작 전 기준선 하네스를 돌리지 마라. 모든 명령은 동기로 끝까지 기다린다 — 백그라운드로 넘어가면 command_status 로 끝날 때까지 확인.
3. 하네스 exit 0 확인 뒤 커밋 `chore(coway): PL-INT2 /overview 도움말 갱신`, 이어서 REPORT 커밋.

## 할 일
0. (2차) 직전 커밋 fc6e2c9 가 넣은 깨진 문장 줄을 아래 1의 올바른 한국어 문장으로 고치는 **새 커밋**을 만든다(되돌리기·force·reset 금지). 해시는 문장을 고친 뒤 다시 계산.
1. `git show e0214b5 -- customer-home/client/src/pages/AdminOverview.tsx` 로 바뀐 동작을 읽는다. operations.ts 의 "/overview" 항목 cautions 에 한 줄 추가: "집계 대상이 많으면 최근 일부만 집계했다는 안내가 표시되며, 이때 수치는 전체가 아닐 수 있습니다." (manager 이상이면 기존 항목의 minRole 관례를 따른다).
2. `node scripts/admin-help-hash.mjs /overview` 출력값으로 sourceHash, reviewedAt 은 오늘 KST 날짜.
3. `node scripts/check-admin-help.mjs` PASS 와 하네스 exit 0 출력(끝 30줄)을 REPORT 에.

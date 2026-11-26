---
intent: LINEG1 — 2026-11-26 실측 파트너스 하네스 line-guard 게이트가 FAIL(server/leadFlow.parity.test.ts 202줄, 200줄 래칫 위반). 빈 줄 2개만 지워 200줄로 맞춘다. 시험 내용·단언은 그대로.
risk: low
manual: contract-v1
bundle: 래칫 FAIL 단독 정리, 묶을 진행 계약 없음
owns:
  - partners-recruiting/server/leadFlow.parity.test.ts
  - PLAN.md
  - REPORT_LINEG1.md
owns_source: git ls-files partners-recruiting/server/leadFlow.parity.test.ts
impact_source: grep -rln "leadFlow.parity" partners-recruiting/server
tests_checked: grep -rln "leadFlow.parity" partners-recruiting/server
verify: cd partners-recruiting && npx vitest run server/leadFlow.parity.test.ts && node --input-type=module -e "import('./scripts/harness/line-guard.mjs').then(m=>{const r=m.checkLineGuard(process.cwd());console.log(JSON.stringify(r));process.exit(r.pass?0:1)})"
attempt: 1
open:
  - none
---

# LINEG1 — 파트너스 leadFlow.parity.test.ts 빈 줄 2개 제거(202→200줄)

## 할 일 (순서대로)

### 0. 먼저 한 줄로 답하라: 이 작업이 파일 편집 + CLI 만으로 가능한가 yes/no

### 1. 실패하는 검사 먼저 확인
verify 를 지금 그대로 돌려 line-guard 가 `신규 200줄 초과: server/leadFlow.parity.test.ts (202줄)` 로 실패(exit 1)하는 것을 확인한다. 새 시험 파일은 만들지 않는다(실패하는 검사는 이미 있는 partners 하네스 line-guard 게이트다).

### 2. partners-recruiting/server/leadFlow.parity.test.ts:92 — vi.hoisted 블록 안 빈 줄 삭제
지금의
```ts
  };

  return { store, mockFirestore };
```
를 아래로 바꾼다(빈 줄 1개만 없앰, 글자 그대로):
```ts
  };
  return { store, mockFirestore };
```

### 3. partners-recruiting/server/leadFlow.parity.test.ts:98 — vi.mock 줄과 import 줄 사이 빈 줄 삭제
지금의
```ts
vi.mock("../../customer-home/server/_core/firestore.js", () => ({ firestore: mockFirestore }));

import { appRouter } from "./routers.js";
```
를 아래로 바꾼다(빈 줄 1개만 없앰, 글자 그대로):
```ts
vi.mock("../../customer-home/server/_core/firestore.js", () => ({ firestore: mockFirestore }));
import { appRouter } from "./routers.js";
```

| 확인 | 기대 결과 |
|---|---|
| 파일 줄 수(wc -l) | 200 |
| vitest 이 파일 | Test Files 1 passed, Tests 2 passed |
| line-guard | pass true |

### 4. verify 를 포그라운드로 돌려 exit 0 확인 후 커밋
`git add partners-recruiting/server/leadFlow.parity.test.ts REPORT_LINEG1.md`
git commit -m "LINEG1: 파트너스 leadFlow.parity.test.ts 빈 줄 2개 제거로 200줄 래칫 통과"

## 허용
- REPORT_LINEG1.md 에 verify 결과 마지막 10줄을 적는 것.

## 금지
- owns 밖 파일 수정 금지. 특히 partners-recruiting/scripts/harness/line-guard.mjs, partners-recruiting/scripts/harness/line-limit-baseline.json(기준값 올리기 금지), partners-recruiting/server/referralLookup.test.ts:5 는 건드리지 않는다.
- 위 두 빈 줄 외의 줄 삭제·합치기 금지. 시험 이름 2개·단언 개수 유지, 삭제·완화·skip 금지. 시험 감지 분기 금지.
- 셸 echo 로 파일 쓰기 금지, BOM 없이. npm install 금지. 시험은 포그라운드로만.

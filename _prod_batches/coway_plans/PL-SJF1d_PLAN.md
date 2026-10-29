---
intent: PL-SJF1d — PL-SJF1c 뒤 QA 레인(클로드 10-29 깨끗한 폴더 dep1029e, main c23b5ed) 연동 17/18. server/adminMutations.partner.integration.test.ts "partnerAdmin.revealBankAccount" describe 의 두 번째 시험("상담원 권한으로 계좌 열람 시도 시 FORBIDDEN 거절된다")이 beforeEach :93 `expect(docSnap.data()?.cipherText).toBeUndefined()` 에서 실패 — 첫 번째 시험의 beforeEach 가 승인해 둔 활성 계좌가 에뮬레이터에 남아 있어서다(시험 사이 정리 없음). 시험 격리 문제이고 소스 결함이 아니다.
risk: low
owns:
  - customer-home/server/adminMutations.partner.integration.test.ts
  - _prod_batches/REPORT_PL-SJF1d.md
owns_source: 클로드 확인(dep1029e facts-full.integration.json) — 실패 1건 AssertionError "expected 'ff14ab…' to be undefined" at adminMutations.partner.integration.test.ts:93:40. 같은 describe beforeEach(:78-) 는 consultationRequests 문서 set(SJF1c) → savePartnerBankAccount → pending 단언 → partnerBankApproval.approve → 활성 단언 순서. getTestDb() 는 시험 사이에 문서를 지우지 않는다.
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-SJF1d — 계좌 연동 시험 beforeEach 에서 계좌 문서 먼저 지우기

이 레인에서 실행. owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지, 모든 명령 포그라운드. 커밋 `test(coway): PL-SJF1d 계좌 연동 시험 사이 계좌 문서 정리` + REPORT.

## 할 일
1. `describe("partnerAdmin.revealBankAccount")` 의 beforeEach **맨 앞**에 `await db.collection("partnerBankAccounts").doc(partnerId).delete();` 한 줄. 그 외 줄·단언은 한 글자도 바꾸지 마라(단언 :93 은 그대로 — 정리하면 맞는 단언이다).
2. 에뮬레이터를 띄울 수 있으면 `npm run test:integration -- server/adminMutations.partner.integration.test.ts` 결과를 REPORT 에(못 띄우면 "에뮬레이터 실행 불가"만 적어라). verify 포그라운드 exit 0 → 커밋. REPORT 에 바꾼 줄, verify 끝 20줄.

## 하지 마라 / 해도 된다
- 하지 마라: 단언 수정·삭제, 다른 describe 수정, 소스 수정, skip.
- 해도 된다: delete 한 줄.

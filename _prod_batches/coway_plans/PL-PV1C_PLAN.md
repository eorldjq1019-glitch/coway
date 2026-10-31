---
intent: PL-PV1C — PL-PV1·PV1B(레인 pv1) 3차. 클로드 코드 검수 결함 — retentionPartnerScope.ts 에서 정산 기록 조회(partnerSettlements limit(1))가 예외면 hasSettlements 가 false 로 남아, 정산을 받은 파트너의 계좌 문서(세법상 원천징수 5년 보관 대상)를 지운다. 조회 실패는 "정산 있음"으로 간주해 계좌를 지우지 않고 retentionLegalHold 만 표시해야 한다(실패 시 안전한 쪽).
risk: medium
owns:
  - customer-home/server/db/retentionPartnerScope.ts
  - customer-home/server/retentionPartnerScope.legalHold.test.ts
  - _prod_batches/REPORT_PL-PV1C.md
owns_source: 클로드 확인 — retentionPartnerScope.ts 1단계 try 안 partnerSettlements where partnerId limit(1) get, catch 에서 counts.errors.push("partnerSettlements") 만 하고 hasSettlements 는 초기값 false, 2단계에서 hasSettlements 가 false 면 partnerBankAccounts/{cId} 를 delete.
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 3
prior_failure:
  - 조회 실패 시 기본값을 "보관 대상 아님"으로 둬 법정 보관 데이터를 지울 수 있게 했다 — 실패는 안전한 쪽(보관)으로
  - 새 조회에 limit 없이 .get() 을 써 비용 가드에 걸렸다(PV1B 에서 수정)
open:
  - none
---

# PL-PV1C — 정산 조회 실패 시 계좌 보관

이 레인(pv1)에서 이어서 실행. owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. **하네스·전체 npm test 를 돌리지 마라, 백그라운드 실행 금지, 운영 접속 금지.** 커밋 `fix(coway): PL-PV1C 정산 조회 실패 시 파트너 계좌 보관` + REPORT.

## 할 일 (실패하는 시험 먼저)
1. 새 시험 retentionPartnerScope.legalHold.test.ts(200줄 이하, 기존 retentionPartnerScope.pv1.test.ts 의 목 방식): partnerSettlements 조회가 예외를 던지면 → partnerBankAccounts/{cId} delete 0회, set({ retentionLegalHold: true }, merge) 1회, counts.errors 에 "partnerSettlements", partnerBankAccounts 카운트 0. 신분증·통장 사본(partner_documents) 삭제와 추천 코드·포털 토큰 처리는 그대로 진행된다. 정산 0건(정상 조회)이면 기존대로 계좌 delete 1회. 먼저 실패 확인.
2. retentionPartnerScope.ts: 정산 조회 catch 에서 hasSettlements = true 로(주석 한 줄: 조회 실패는 보관 쪽으로). 다른 동작 그대로.
3. 포그라운드 `npx vitest run server/retentionPartnerScope.legalHold.test.ts server/retentionPartnerScope.pv1.test.ts --testTimeout=20000`(pages 시험 파일 있으면 함께)·`npx tsc --noEmit -p .` 통과 → owns 파일만 경로 지정 add → 커밋(빠뜨리지 마라) → REPORT.

## 하지 마라 / 해도 된다
- 하지 마라: 다른 파기 규칙 변경, 기존 시험 단언 삭제.
- 해도 된다: catch 한 줄, 새 시험 파일.

---
intent: PL-SJF2 — 세컨드잡 마무리(사장님 10-29 "ㄱ", 마스터 플랜 B3a 중 돈이 잘못 나가는 3건). ① 계좌를 읽다 실패(복호 실패·필드 누락)해도 지금은 "계좌 미등록"으로 확정이 진행된다 → 확정 중단. 계좌가 아예 없는 경우는 지금처럼 "계좌 미등록" 확정(지급 전 등록 유도). ② 심사에서 탈락(reviewStatus "rejected")한 파트너도 확정된다 → 확정 거부(심사 기록 없음·pending 은 막지 않는다 — 기존 파트너 대부분이 심사 기록이 없다). ③ 마감(closed·confirmed·paid)된 달에 속한 보상도 일반 반려·취소가 된다 → 거부하고 "확정 후 취소" 기능으로 안내. 차감 자동 이월은 이번 범위 밖(사업 규칙 — 지금처럼 사람이 면제·다른 달 지정).
risk: high
owns:
  - customer-home/server/db/partnerBankAccounts.ts
  - customer-home/server/db/rewardSettlement.ts
  - customer-home/server/db/rewardLedger.ts
  - customer-home/server/db/rewardMonthGuard.ts
  - customer-home/server/db/sjf2.settlementIntegrity.test.ts
  - customer-home/server/rewardSettlement.test.ts
  - customer-home/server/rewardLedger.test.ts
  - customer-home/server/repo/tx-ledger.json
  - customer-home/server/piiSettleRefSat.test.ts
  - _prod_batches/REPORT_PL-SJF2.md
owns_source: 클로드 확인(main 244c459, 서브 조사 + 직접 확인) — 계좌 읽기 getDecryptedBankAccountForExport partnerBankAccounts.ts:127-144(문서 없음 :131·필드 누락 :134·복호 예외 :141-143 모두 null). 확정 confirmPartnerRewards rewardSettlement.ts(180줄) :65 계좌 읽기(트랜잭션 밖), :126-127 null 이면 "계좌 미등록" 스냅샷, :137 저장. 소유자 resolvePartnerOwnerByCode(:64). 심사 partnerReviews/{partnerId}.reviewStatus "pending|approved|rejected"(partnerOnboarding.ts:6-19·44-50, 문서 없으면 pending). 보상 반려·취소 voidReward rewardLedger.ts(199줄) :157-185(상담 문서·rewardContractNos 만 읽음, 달 상태 안 봄), 래퍼 rejectReward :193-194·cancelReward :196-197, 보상의 달 필드 lead.rewardPayableMonth(:145). 달 상태 settlements/{ym}.status "open|draft|closed|confirmed|paid", 문서 없으면 open(rewardLedger.ts:24). 확정 후 취소는 따로 rewardPayout.ts cancelConfirmedReward(바꾸지 마라). 직접 시험: server/rewardSettlement.test.ts(411줄)·server/rewardLedger.test.ts(549줄). 트랜잭션 원장 server/repo/tx-ledger.json 에 confirmPartnerRewards·voidReward 사이트가 이미 있다(새 runTransaction 을 만들지 않으면 원장 변경 불필요 — 만들면 `node scripts/db/tx-ledger-check.mjs` 가 알려 준다). admin-qa 시나리오는 확정·취소를 부르지 않는다(journey.mjs 는 request·approve 까지).
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 2
prior_failure:
  - 1차는 구현·새 시험 (a)~(m) 전부 통과였지만 하네스 62/63 으로 커밋 못 함 — server/piiSettleRefSat.test.ts:102-110 이 ./db/partnerBankAccounts.js 를 vi.mock 하면서 getDecryptedBankAccountForExport 만 내보내 새 readBankAccountForSettlement 가 없었다("No export is defined on the mock"). 계약이 이 시험을 owns 에 넣지 않았다(클로드 누락)
open:
  - none
---

# PL-SJF2 — 정산 무결성 3건(계좌 읽기 실패·탈락 파트너·마감 달 취소)

## 2차 이어서 하기 (먼저 읽어라)
작업 트리에 1차 변경(partnerBankAccounts.ts·rewardSettlement.ts·rewardLedger.ts·rewardSettlement.test.ts·rewardMonthGuard.ts·sjf2.settlementIntegrity.test.ts·REPORT)이 미커밋으로 있다. 되돌리지 말고 이어서.
1. `server/piiSettleRefSat.test.ts:102-110` 의 `vi.mock("./db/partnerBankAccounts.js", …)` 반환 객체에 `readBankAccountForSettlement` 를 **추가만** 한다 — 같은 파일의 getDecryptedBankAccountForExport 목이 돌려주는 값과 같은 계좌를 `{ state: "ok", bankName, accountNumber, accountHolder }` 로, 그 목이 null 을 돌려주는 경우는 `{ state: "none" }` 로. 다른 줄·단언 수정 금지.
2. `npx vitest run server/piiSettleRefSat.test.ts` 6/6 → verify 포그라운드 exit 0 → 1차 변경과 함께 커밋 하나. REPORT 에 2차 절(바꾼 줄, verify 끝 30줄).

이 레인에서 실행. owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지, 모든 명령 포그라운드. 한글은 파일 편집 도구로. **rewardLedger.ts 는 200줄을 넘기지 마라**(지금 199). 에이전트는 실제 키로 계좌를 복호화하거나 출력하지 마라. 커밋 `fix(coway): PL-SJF2 정산 확정 무결성(계좌 읽기 실패 중단·탈락 파트너 거부·마감 달 취소 차단)` + REPORT.

## 할 일 (순서대로)
1. 시험 먼저(실패 확인) — 새 `server/db/sjf2.settlementIntegrity.test.ts`(firestore·암호화 목). 변형 입력 전부, 거부 시험에는 **쓰기 0회** 단언:
   - 계좌: (a) 문서 없음 → 확정 성공, 스냅샷 "계좌 미등록"(지금 동작) (b) 복호화가 던짐 → `PRECONDITION_FAILED`(메시지에 "계좌 정보를 읽지 못했습니다"), partnerSettlements 쓰기 0 (c) cipherText 등 필드 누락 → (b)와 같음 (d) 정상 → 지금처럼 성공.
   - 심사: (e) partnerReviews 문서 없음 → 성공 (f) reviewStatus "pending" → 성공 (g) "approved" → 성공 (h) "rejected" → `PRECONDITION_FAILED`("심사에서 탈락한 파트너는 정산을 확정할 수 없습니다"), 쓰기 0 (i) 소유자를 못 찾음(resolvePartnerOwnerByCode null) → 심사 검사 건너뛰고 지금처럼.
   - 마감 달: (j) 보상 rewardPayableMonth 의 settlements 문서 없음 → 취소 성공 (k) status "open"·"draft" → 성공 (l) "closed"·"confirmed"·"paid" 각각 → rejectReward·cancelReward 모두 `PRECONDITION_FAILED`("마감된 달의 보상입니다. 정산 화면의 '확정 후 취소'를 쓰세요"), 상담 문서·rewardContractNos 쓰기 0 (m) rewardPayableMonth 없음(요청 상태 보상) → 지금처럼 성공.
2. `partnerBankAccounts.ts`: 새 함수 `readBankAccountForSettlement(partnerId): Promise<{ state: "none" } | { state: "error" } | { state: "ok"; bankName; accountNumber; accountHolder }>` — 문서 없음 → none, 필드 누락·복호 예외 → error(captureServerError, 계좌번호 로그 금지). 기존 getDecryptedBankAccountForExport 는 **그대로**(다른 호출부가 쓴다).
3. `rewardSettlement.ts` confirmPartnerRewards: :65 를 새 함수로 바꾸고 state "error" 면 트랜잭션 전에 throw. 소유자가 있으면 `partnerReviews/{ownerId}` 를 같이 읽어(Promise.all) "rejected" 면 throw. 스냅샷 기록(:126-127)은 state "ok" 값 / "none" 이면 지금처럼 "계좌 미등록". 200줄 이하.
4. 새 `server/db/rewardMonthGuard.ts`: `assertRewardMonthOpen(tx, ym?: string | null)` — ym 없으면 통과, `tx.get(settlements/{ym})` 상태가 closed·confirmed·paid 면 위 메시지로 TRPCError PRECONDITION_FAILED. `rewardLedger.ts` voidReward 트랜잭션 안, 상담 문서를 읽은 직후에 `await assertRewardMonthOpen(tx, lead.rewardPayableMonth);` — 트랜잭션 안의 모든 tx.get 은 쓰기보다 먼저여야 한다(Firestore 규칙). 200줄 이하 유지가 안 되면 import 를 맨 위 한 줄로, 호출은 `if (!leadSnap.exists) throw …;` 줄 끝에 이어 붙인다(로직·순서 동일).
5. 기존 시험: `server/rewardSettlement.test.ts`·`server/rewardLedger.test.ts` 의 firestore 목이 새 읽기(partnerReviews·settlements)를 처리 못해 실패하면 **목(픽스처)에 빈 문서 응답을 추가**해서 고친다. 단언·시험 삭제·약화 금지, expect 개수 전·후를 REPORT 에. 그 밖의 시험이 실패하면 고치지 말고 멈춰 실패 원문을 REPORT 에.
6. `node scripts/db/tx-ledger-check.mjs` exit 0(새 runTransaction 을 안 만들었으면 원장 변경 없음) → 단일 vitest(새 시험 + 두 기존 시험 + server/settlement.*.test.ts + server/partnerSettlement*.test.ts) → verify 포그라운드 exit 0 → 커밋. REPORT 에 (a)~(m) 결과, 바꾼 줄, verify 끝 30줄.

## 하지 마라 / 해도 된다
- 하지 마라: 차감 이월 자동화, confirmMonthRewards·closeMonthRewards·cancelConfirmedReward·partnerSettlements.ts·partnerSettlementRows.ts 수정, getDecryptedBankAccountForExport 변경, 심사 pending·기록 없음을 막기, `typeof x === "function"` 목 맞춤 분기, 기존 단언 삭제, scripts/admin-qa 수정.
- 해도 된다: 새 함수 2개(새 파일 1개), 확정·취소의 거부 분기 3개, 기존 두 시험 파일의 목 픽스처 추가.

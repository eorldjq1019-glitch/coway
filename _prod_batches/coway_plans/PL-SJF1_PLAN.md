---
intent: PL-SJF1 — 세컨드잡 마무리(사장님 10-29 "ㄱ", 마스터 플랜 A2). 지금은 파트너가 포털에서 계좌를 저장하면 partnerBankAccounts/{id} 문서를 통째로 덮어써(server/db/partnerBankAccounts.ts:41-51 `set`) 승인 없이 곧바로 정산 확정·스냅샷·지급 CSV 에 들어간다 — 지급처 변조·오입금 위험. 포털 저장은 '승인 대기(pending)'로만 쓰고, 대표가 관리자 화면에서 승인해야 '사용(active)' 계좌가 바뀐다. 정산·CSV 는 지금처럼 문서 최상위(active) 필드만 읽으므로 읽는 쪽 코드는 바꾸지 않는다.
risk: high
owns:
  - customer-home/server/db/partnerBankAccounts.ts
  - customer-home/server/db/partnerBankApproval.ts
  - customer-home/server/routers/partnerBankApprovalRouter.ts
  - customer-home/server/routers.ts
  - customer-home/server/db/sjf1.bankPending.test.ts
  - customer-home/server/routers/sjf1.bankApproval.test.ts
  - customer-home/client/src/components/admin/partner-leads/PartnerBankAccountAdminCard.tsx
  - customer-home/client/src/components/admin/partner-leads/PartnerBankAccountAdminCard.test.tsx
  - customer-home/client/src/components/partner/PartnerBankAccountCard.tsx
  - customer-home/client/src/components/partner/sjf1.bankPendingNotice.test.tsx
  - customer-home/client/src/lib/adminAuditActionLabels.ts
  - customer-home/server/partnerBankAccounts.test.ts
  - customer-home/server/adminMutations.partner.integration.test.ts
  - customer-home/scripts/admin-qa/scenarios/destructive-partnerApi.mjs
  - customer-home/scripts/db/collections.expected.json
  - customer-home/server/repo/tx-ledger.json
  - _prod_batches/REPORT_PL-SJF1.md
owns_source: 클로드 확인(main 14b3a6a) — 저장 savePartnerBankAccount partnerBankAccounts.ts:24-54(`set` 전체 덮어쓰기, 169줄). 읽는 곳 전부(문서 최상위 cipherText·iv·authTag·bankName·accountHolder·last4·maskedAccount 만 읽음): getDecryptedBankAccountForExport :120-141 ← rewardSettlement.ts:65·partnerSettlements.ts:100·partnerSettlementRows.ts:107 / getDecryptedBankAccountsForExport ← routers/consultationsExport.ts:88 / consultationsExport.ts:92 직접 읽기 / getPartnerBankAccountMasked ← routers/partnerPortal.ts:175 / getPartnerBankAccountAdminView ← routers/partnerAdmin.ts:148-152 / revealPartnerBankAccount(대표 전체 번호 보기). 포털 저장 호출 routers/partnerPortal.ts:189. 관리자 카드 PartnerBankAccountAdminCard.tsx(113줄, :32-37 대표 판정·:39 bankAccountView·:47 revealBankAccount). 포털 카드 PartnerBankAccountCard.tsx(148줄). partnerAdmin.ts 194줄이라 새 프로시저는 새 라우터 파일. 감사 라벨 client/src/lib/adminAuditActionLabels.ts(:65 partner.portal_link_sent 본보기). 라우터 등록 server/routers.ts(PL-SJF5 가 같은 파일에 한 줄 추가 — 이 계약은 SJF5 합류 뒤 main 에서 시작).
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 2
prior_failure:
  - 1차 구현(커밋 1a69a8e)은 로직·시험이 계약대로였지만 하네스 60/63 — partnerBankAccounts 에 처음으로 runTransaction 이 생겨 등록 2곳이 어긋났다: `node scripts/db/classify-collections.mjs --check` "단순 컬렉션에 정석 기능이 새로 생김: partnerBankAccounts", `node scripts/db/tx-ledger-check.mjs` 누락 사이트 3건(partnerBankApproval.ts 의 approvePendingBankAccount·confirmLegacyBankAccount·rejectPendingBankAccount #1). 계약이 이 두 등록 파일을 owns 에 넣지 않았다(클로드 실수). vitest 실패 2개는 이 두 게이트의 자기 시험이다
  - (계약 1차 초안, 코덱스 적대 검수 반려 반영) 반려에 경합 검사가 없었고, 시각만으로 요청을 구분했고, 감사 기록이 트랜잭션 밖이었고, 기존 계좌 처리 정책이 없었고, 저장 직후 새 계좌를 단언하는 기존 시험 3곳(partnerBankAccounts.test.ts:49-62·76-87·97-120, adminMutations.partner.integration.test.ts:79-87, admin-qa destructive-partnerApi.mjs:93-98)을 owns 에 안 넣고 수정을 금지해 모순이었다
open:
  - none
---

# PL-SJF1 — 세컨드잡 계좌 변경은 대표 승인 후 반영

## 2차 이어서 하기 (먼저 읽어라)
1차 커밋(1a69a8e)은 그대로 두고 **새 커밋 하나**로(되돌리기·amend 금지). 소스·시험은 건드리지 마라 — 등록 파일 두 개만.
1. `scripts/db/collections.expected.json`: `"partnerBankAccounts"` 를 `simple` 배열에서 빼서 `proper` 배열에 알파벳 순서로 넣고, `properCount` +1·`simpleCount` -1(`total` 그대로). 본보기 커밋 56424ef(hqReconciliations). `scripts/db/ds-policy.json` 은 이미 partnerBankAccounts 항목이 있으니 건드리지 마라.
2. `server/repo/tx-ledger.json` `entries` 에 3줄 추가(기존 정렬 규칙을 따르고, 모양은 `server/db/attributionResolve.ts#resolveAttributionDispute#1` 항목과 같게 `domain: "R4"`, 나머지 null). site 는 `node scripts/db/tx-ledger-check.mjs` 가 출력한 누락 사이트 문자열 그대로, `line` 은 각 함수의 runTransaction 이 있는 실제 줄 번호.
3. `node scripts/db/classify-collections.mjs --check` 와 `node scripts/db/tx-ledger-check.mjs` 각각 exit 0 → verify 포그라운드 exit 0 → 커밋 `chore(coway): PL-SJF1b 계좌 컬렉션 정석 승격·트랜잭션 원장 3건`. REPORT 에 2차 절(두 명령 출력 원문, verify 끝 30줄).

이 레인에서 실행. owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지, 모든 명령 포그라운드. 한글은 파일 편집 도구로. 모든 파일 200줄 이하. **에이전트는 계좌 복호화 결과·MFA 시크릿을 출력하거나 시험 밖에서 실제 키로 복호화하지 마라.** 커밋 `feat(coway): PL-SJF1 세컨드잡 계좌 변경 대표 승인제(대기 저장·승인·반려)` + REPORT.

## 데이터 모양 (확정 — 바꾸지 마라)
- partnerBankAccounts/{partnerId} 최상위 필드 = **사용 중(active) 계좌** — 지금 모양 그대로(기존 문서는 전부 active 로 간주, 이전 작업 없음).
- 새 필드 `pending`: `{ requestId, bankName, accountHolder, cipherText, iv, authTag, last4, maskedAccount, requestedAt }` 또는 없음/null. `requestId` = 저장할 때마다 `crypto.randomUUID()` 새로.
- 승인 기록 필드 `approvedAt`·`approvedBy`(최상위). 반려는 pending 을 지우고 `lastRejectedAt` 기록.
- **기존 문서(이 변경 전 저장, approvedAt 없음)**: 최상위 계좌를 그대로 사용(지급 중단 없음). 관리자 카드에 "승인 기록 없음(이전 등록)" 표시와 대표용 [확인] 버튼 → `confirmLegacyBankAccount` 가 approvedAt/approvedBy 만 기록(계좌 필드 불변).
- **승인·반려·확인은 모두 하나의 트랜잭션 안에서 계좌 문서 변경 + 감사 기록 문서 생성**(`const auditRef = firestore.collection("auditLogs").doc(); tx.set(auditRef, {...})` — server/db/attributionResolve.ts:91-100 본보기, 필드는 server/db/auditLogs.ts:17-24 createAuditLog 와 같은 모양). 라우터에서 createAuditLog 를 따로 부르지 마라.

## 할 일 (순서대로)
1. 시험 먼저(실패 확인). **변형 입력 전부:**
   - `server/db/sjf1.bankPending.test.ts`(firestore 목·암호화 목): (a) 문서 없음에서 포털 저장 → 최상위 cipherText 없음, `pending` 만 생김 → getDecryptedBankAccountForExport 는 **null** (b) active 있는 문서에서 포털 저장 → 최상위 active 필드 **한 글자도 안 바뀜**(저장 전후 깊은 비교), pending 만 바뀜 → export 는 **옛 계좌** (c) pending 있는 상태에서 다시 저장 → pending 이 새 값으로 교체(최상위 불변) (d) 승인 → 최상위가 pending 값으로 바뀌고 pending 삭제·approvedAt/approvedBy 기록, export 는 새 계좌 (e) pending 없는데 승인·반려 → `PRECONDITION_FAILED`, 쓰기 0회(감사 문서 포함) (f) 반려 → pending 삭제, 최상위 불변, 감사 문서 1건 (g) 관리자가 요청 A 를 본 뒤 포털이 B 를 저장한 상황: 승인·반려 모두 입력 `expectedRequestId`(=A) ≠ 현재 pending.requestId(=B) → `CONFLICT`, **쓰기 0회·B 그대로** (h) 두 번 저장하면 requestId 가 서로 다르다 (i) 승인·반려·확인의 감사 문서가 같은 트랜잭션에서 쓰인다(목 트랜잭션의 set 호출에 auditLogs 문서가 포함, 트랜잭션 밖 auditLogs add 0회) (j) approvedAt 없는 기존 문서에 confirmLegacy → approvedAt/approvedBy 만 생기고 계좌 필드 불변 (k) 승인 감사 afterJson 에 전체 계좌번호·cipherText 없음(maskedAccount·last4·requestId 만).
   - (l) confirmLegacy 선행 조건 = 트랜잭션 안에서 **최상위 cipherText 있음 && pending 없음 && approvedAt 없음**. pending 만 있는 첫 신청 문서·이미 승인된 문서·pending 있는 문서에 confirmLegacy → `PRECONDITION_FAILED`, 쓰기 0회(감사 포함) — 세 경우 각각 시험.
   - **기존 시험 3곳은 지우지 말고 새 흐름으로 바꾼다**: server/partnerBankAccounts.test.ts:49-62·76-87·97-120 과 adminMutations.partner.integration.test.ts:79-87 의 "저장 직후 새 계좌" 단언 → "저장 직후 pending 에 새 계좌·최상위는 이전 값(없으면 미등록)" 단언 + "승인 호출 뒤 새 계좌" 단언으로. expect 개수는 줄지 않아야 한다(REPORT 에 파일별 바꾸기 전·후 expect 개수). scripts/admin-qa/scenarios/destructive-partnerApi.mjs:93-98 은 저장 뒤 doc 검사를 `field: "pending.maskedAccount"` 로 바꾸고(시나리오 도구가 점 경로를 읽는지 먼저 확인 — 못 읽으면 저장 다음에 `partnerBankApproval.approve` 를 불러 최상위 maskedAccount 를 검사하는 방식으로) 같은 expected "***-9012" 유지.
   - `server/routers/sjf1.bankApproval.test.ts`: approve·reject 는 대표·super_admin 만(팀장·지점장·상담원 FORBIDDEN, 이때 쓰기 0회), 지점 범위 검사는 bankAccountView(partnerAdmin.ts:148-152)와 같은 방식, 감사 로그 action `partner.bank_account_approved`·`partner.bank_account_rejected`(afterJson 에 maskedAccount·last4 만 — 전체 번호 금지).
   - `sjf1.bankPendingNotice.test.tsx`: 포털 계좌 카드가 pending 이 있으면 "변경 승인 대기 중 (***-1234)" 를 보이고, 사용 중 계좌 표시는 그대로.
   - `PartnerBankAccountAdminCard.test.tsx` 에 **추가만**: pending 이 있으면 "변경 요청: {은행} ***-{last4}" 와 대표에게만 [승인]·[반려] 버튼, 대표 아니면 버튼 없음. 기존 단언 삭제 금지.
2. `partnerBankAccounts.ts`: savePartnerBankAccount 를 `set(..., { merge: true })` 로 `pending` 필드만 쓰게 바꾼다(최상위 필드 쓰기 0). 반환은 `{ success, bankName, maskedAccount, pending: true }`. 응답 형식(확정): getPartnerBankAccountMasked(포털) 에 `pending: { bankName, maskedAccount, last4, requestedAt } | null`(requestId 는 포털에 주지 마라), getPartnerBankAccountAdminView(관리자) 에 `pending: { requestId, bankName, maskedAccount, last4, requestedAt } | null` 과 `approvedAt: string | null`(ISO) 추가 — 둘 다 복호화 없이, 함수 반환 타입에도 이 필드를 적는다. export 함수 2개·revealPartnerBankAccount 는 **바꾸지 마라**(최상위만 읽는 지금 동작이 곧 'active 만 읽기'). 200줄 넘으면 승인·반려 로직은 새 `server/db/partnerBankApproval.ts` 로.
3. `server/db/partnerBankApproval.ts`: `approvePendingBankAccount(partnerId, expectedRequestId, actor)`·`rejectPendingBankAccount(partnerId, expectedRequestId, actor)`·`confirmLegacyBankAccount(partnerId, actor)` — 모두 `firestore.runTransaction` 안에서 읽기 → 검사 → 계좌 문서 쓰기 + 감사 문서 tx.set. SDK 메서드 존재 여부 분기(`typeof tx.update === "function"` 등) 금지.
4. `server/routers/partnerBankApprovalRouter.ts`: `approve`·`reject`(입력 partnerId·expectedRequestId)·`confirmLegacy`(partnerId) 를 presidentProcedure 로 + 지점 범위 검사. 감사는 3번 함수 안(라우터에서 따로 쓰지 마라). 관리자 카드 조회 응답(getPartnerBankAccountAdminView)에 `pending.requestId`·`approvedAt` 포함. `server/routers.ts` 에 `partnerBankApproval: partnerBankApprovalRouter,` 한 줄 + import. 대표 전용 프로시저는 shared/menuProcedureMap.ts 에 넣지 않는다(RP2 규칙) — 드리프트 시험이 실패하면 멈추고 보고.
5. 화면: 관리자 카드에 변경 요청 줄·대표용 승인/반려(확인 대화상자 "이 계좌로 지급처를 바꿉니다" 한 번), 포털 카드에 대기 안내. adminAuditActionLabels.ts 에 두 action 한국어 라벨. 375px.
6. 단일 vitest(새 시험 3개 + PartnerBankAccountAdminCard.test.tsx + 기존 partnerBankAccounts·partnerPortal·rewardSettlement·partnerSettlementRows·consultationsExport 관련 시험) → verify 포그라운드 exit 0 → 커밋. REPORT 에 바꾼 파일·줄 수, (a)~(g) 결과, verify 끝 30줄.

## 하지 마라 / 해도 된다
- 하지 마라: export 함수·revealPartnerBankAccount·정산(rewardSettlement·partnerSettlements·partnerSettlementRows)·consultationsExport 수정, 기존 문서 이전 스크립트, 새 컬렉션, 팀장 이하에 승인 권한, 감사 로그에 전체 계좌번호, 기존 시험 단언 삭제(위에 적은 3곳은 '교체'만), destructive-partnerApi.mjs 의 계좌 시나리오 외 수정, 포털 토큰 회전(이번 범위 밖 — 시간당 5회 제한 유지).
- 해도 된다: pending·requestId·승인 기록 필드, 새 파일 4개, 기존 응답에 pending·approvedAt 키 추가, 관리자 카드 기존 시험에 단언 추가, 위 3곳 시험·시나리오 단언 교체.

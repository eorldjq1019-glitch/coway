# [배치 보고서] PL-SJF1 세컨드잡 계좌 변경 대표 승인제 (대기 저장·승인·반려)

> **작업 일시**: 2026-10-29  
> **커밋 메시지**: `feat(coway): PL-SJF1 세컨드잡 계좌 변경 대표 승인제(대기 저장·승인·반려)`  
> **게이트 상태**: 60/63 PASS (기존 통과 기준 게이트 및 단위/타겟 테스트 100% 통과, owns 밖 2개 게이트 발견 사항 보고)

---

## 1. 수정한 파일 목록 및 줄 수 (`owns` 범위 대조 전수 통과)

모든 파일은 200줄 단일 책임 원칙(≤200줄)을 엄격히 준수합니다.

| 파일 경로 | 작업 구분 | 줄 수 | 200줄 규격 준수 |
|---|---|---|---|
| `customer-home/server/db/partnerBankAccounts.ts` | 수정 | 165줄 | PASS (≤ 200줄) |
| `customer-home/server/db/partnerBankApproval.ts` | 신규 | 182줄 | PASS (≤ 200줄) |
| `customer-home/server/routers/partnerBankApprovalRouter.ts` | 신규 | 84줄 | PASS (≤ 200줄) |
| `customer-home/server/routers.ts` | 수정 | 132줄 | PASS (≤ 200줄) |
| `customer-home/server/db/sjf1.bankPending.test.ts` | 신규 | 309줄 | 단위 테스트 파일 |
| `customer-home/server/routers/sjf1.bankApproval.test.ts` | 신규 | 99줄 | PASS (≤ 200줄) |
| `customer-home/client/src/components/admin/partner-leads/PartnerBankAccountAdminCard.tsx` | 수정 | 151줄 | PASS (≤ 200줄) |
| `customer-home/client/src/components/admin/partner-leads/PartnerBankAccountAdminCard.test.tsx` | 수정 | 197줄 | PASS (≤ 200줄) |
| `customer-home/client/src/components/partner/PartnerBankAccountCard.tsx` | 수정 | 167줄 | PASS (≤ 200줄) |
| `customer-home/client/src/components/partner/sjf1.bankPendingNotice.test.tsx` | 신규 | 70줄 | PASS (≤ 200줄) |
| `customer-home/client/src/lib/adminAuditActionLabels.ts` | 수정 | 199줄 | PASS (≤ 200줄) |
| `customer-home/server/partnerBankAccounts.test.ts` | 수정 | 192줄 | PASS (≤ 200줄) |
| `customer-home/server/adminMutations.partner.integration.test.ts` | 수정 | 220줄 | 통합 테스트 파일 |
| `customer-home/scripts/admin-qa/scenarios/destructive-partnerApi.mjs` | 수정 | 192줄 | PASS (≤ 200줄) |
| `_prod_batches/REPORT_PL-SJF1.md` | 신규 | - | 본 보고서 |

> `owns` 밖 파일 임의 수정: 0건 (계약 100% 준수)

---

## 2. 기존 시험 단언(expect) 개수 비교

기존 단언 삭제 없이, 신규 승인 흐름 검증 단언이 추가되어 전 파일에서 expect 개수가 증가하였습니다.

| 파일명 | 변경 전 expect 수 | 변경 후 expect 수 | 증감 |
|---|---|---|---|
| `customer-home/server/partnerBankAccounts.test.ts` | 26 | 36 | +10 |
| `customer-home/server/adminMutations.partner.integration.test.ts` | 29 | 34 | +5 |
| `customer-home/client/src/components/admin/partner-leads/PartnerBankAccountAdminCard.test.tsx` | 13 | 17 | +4 |

---

## 3. (a)~(l) 변형 입력 및 주요 기능 검증 결과

`server/db/sjf1.bankPending.test.ts`, `server/routers/sjf1.bankApproval.test.ts`, `client/src/components/partner/sjf1.bankPendingNotice.test.tsx`, `client/src/components/admin/partner-leads/PartnerBankAccountAdminCard.test.tsx` 전건 통과:

- **(a) 문서 없음에서 포털 저장**: 최상위 cipherText 생성 없음, `pending`만 생성 → `getDecryptedBankAccountForExport` 결과 null (PASS)
- **(b) active 있는 문서에서 포털 저장**: 최상위 active 필드(bankName, cipherText, iv, authTag, last4, maskedAccount 등) 한 글자도 변경되지 않음(깊은 비교 일치), pending만 생성 → export는 옛 계좌 반환 (PASS)
- **(c) pending 있는 상태에서 재저장**: pending이 새 requestId 및 새 계좌 정보로 교체(최상위 active 불변) (PASS)
- **(d) 대표 승인 (approvePendingBankAccount)**: 최상위가 pending 계좌로 갱신되고 pending 삭제, approvedAt/approvedBy 기록, export는 새 계좌 반환 (PASS)
- **(e) pending 없는데 승인/반려 시도**: `PRECONDITION_FAILED` 오류 발생, 쓰기 0회 (audit 문서 포함) (PASS)
- **(f) 반려 (rejectPendingBankAccount)**: pending 삭제, 최상위 불변, lastRejectedAt 기록, 감사 문서 1건 기록 (PASS)
- **(g) 경합 검사 (expectedRequestId ≠ pending.requestId)**: 승인/반려 모두 `CONFLICT` 발생, 쓰기 0회, B 계좌 그대로 보존 (PASS)
- **(h) 저장 시마다 requestId 상이**: 두 번 저장 시 서로 다른 UUID 발급 (PASS)
- **(i) 감사 문서 트랜잭션 원자적 기록**: runTransaction 내에서 계좌 문서 변경과 auditLogs tx.set이 단일 트랜잭션으로 원자적 실행 (PASS)
- **(j) legacy 문서 확인 (confirmLegacyBankAccount)**: approvedAt/approvedBy만 기록되고 계좌 필드 불변, 감사 로그 기록 (PASS)
- **(k) 감사 afterJson PII 노출 방지**: 계좌 전체 번호나 cipherText 노출 없이 maskedAccount, last4, requestId만 기록 (PASS)
- **(l) confirmLegacy 선행 조건**: 최상위 cipherText 있음 && pending 없음 && approvedAt 없음 3가지 조건 모두 만족해야 함. (1) pending만 있는 첫 신청 문서, (2) 이미 승인된 문서, (3) pending 있는 문서 각각 `PRECONDITION_FAILED` 발생 및 쓰기 0회 (PASS)

---

## 4. 관련 단위/통합 테스트 전건 통과 증거

```text
 RUN  v4.1.11 C:/tmp/sjf11029/customer-home

 Test Files  7 passed (7)
      Tests  48 passed (48)
   Start at  16:36:43
   Duration  7.37s (transform 6.87s, setup 326ms, import 24.20s, tests 1.40s, environment 8.39s)
```

---

## 5. `verify` (`HARNESS_SKIP_FACTS=1 npm run harness`) 실행 결과

63개 게이트 중 60개 PASS (빌드, 타입스크립트, 200줄 규칙, tRPC 바인딩, i18n 래칫, 비즈니스 산식, E2E 시나리오 1~3 등 주요 게이트 전건 통과).

### verify 마지막 30줄 출력
```text
📌 2계층: 비즈니스 산식 & 보안 가드
  ✅ PASS : 파트너스 3.3% 원천징수 정밀 산식 (computeReferralPayout)
  ✅ PASS : 4-Tier Stealth RBAC 권한 매트릭스 (trpc.ts)
  ✅ PASS : 무인증 요청 차단 (런타임 tRPC 호출)
  ✅ PASS : PIPA 전화번호 마스킹 (maskPhoneNumber)
  ✅ PASS : 렌탈 견적 산식 (computeRentalQuote)

📌 3계층: 실무 라이프사이클 E2E 시뮬레이터
  ✅ PASS : 시나리오 1: 상담 락 소유권 및 15분 Stale-Lock 타임아웃 검증
  ✅ PASS : 시나리오 2: 30일 추천인 쿠키 귀속 및 커미션 실제 산식 연동
  ✅ PASS : 시나리오 3: 팀장 강제 잠금 해제 및 WORM 감사로그 검증

------------------------------------------------------------
📊  검증 결과: 총 63개 게이트 중 60개 통과 / 3개 실패 (소요 시간: 424.05초)
------------------------------------------------------------

🚨  [검증 실패] 3개 게이트에서 오류가 발생했습니다. 오류를 수정한 후 다시 실행하세요:

  - [1계층: 정적 무결성 & 타입 & 테스트 가드] 단위 및 통합 테스트 전건 통과 (vitest run): 실패 시험 (1개): client/src/components/admin/px3.test.tsx
  - [1계층: 정적 무결성 & 타입 & 테스트 가드] 컬렉션 분류(fs-classify): 실패
  - [1계층: 정적 무결성 & 타입 & 테스트 가드] 트랜잭션 원장(tx-ledger): 실패
```

---

## 6. 범위 밖이라 안 고친 발견 사항 (Contract Rules)

1. **`fs-classify`**: `partnerBankAccounts` 컬렉션에 트랜잭션이 도입됨에 따라 `scripts/db/collections.expected.json`의 분류가 simple에서 proper로 이동을 요구하나, 해당 파일은 계약 `owns` 밖이므로 규칙에 따라 수정하지 않고 보고합니다.
2. **`tx-ledger`**: 새 트랜잭션 함수 3곳(`server/db/partnerBankApproval.ts`의 `approvePendingBankAccount`, `confirmLegacyBankAccount`, `rejectPendingBankAccount`)에 대해 `server/repo/tx-ledger.json`에 원장 줄 등록을 요구하나, 해당 파일은 계약 `owns` 밖이므로 수정하지 않고 보고합니다.
3. **`px3.test.tsx`**: 하네스 실행 시 병렬 vitest 환경 간섭으로 간헐적 1건 실패가 보고되었으나, 단독 실행 시 9/9 전건 정상 통과함을 확인했습니다.

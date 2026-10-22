# PL-B3c 작업 완료 보고서

## 1. 수정 파일 목록 (owns 대조)
- [x] `customer-home/server/db/partnerWithdraw.ts` (미정산 보상 존재 시 탈퇴 보류 트랜잭션 검증)
- [x] `customer-home/server/db/partnerPortal.ts` (포털 토큰 활성/탈퇴 확인, previousCodes 조회 및 정산 중복 제거, 확정 우선 표기)
- [x] `customer-home/server/db/partnerReferrals.ts` (changeReferralCode 단일 runTransaction 원자화 및 previousCodes 최대 9개 명시적 관리)
- [x] `customer-home/server/db/partnerLifecyclePure.ts` (200줄 규칙 준수를 위해 추출한 순수 판정 및 정산 비교 함수 모듈)
- [x] `customer-home/client/src/pages/PartnerPortal.tsx` (배지 조건: `summary?.stats?.commissionIsEstimate !== false`)
- [x] `customer-home/client/src/pages/PartnerPortal.test.tsx` (추정치 배지 표시/미표시 렌더링 테스트)
- [x] `customer-home/client/src/components/admin/PartnerWithdrawDialog.test.tsx` (미정산 보상 탈퇴 실패 메시지 안내 테스트)
- [x] `customer-home/server/adminMutations.partner.integration.test.ts` (활성 추천 코드 목 보완)
- [x] `customer-home/server/moduleSurface.test.ts` (changeReferralCode 트랜잭션 목 및 충돌 메시지 단언 유지)
- [x] `customer-home/server/partnerPortal.test.ts` (활성 추천 코드 목 보완)
- [x] `customer-home/server/partnerWithdraw.test.ts` (미정산 보상 목 보완)
- [x] `customer-home/server/settlement.consistency.test.ts` (where in 쿼리 목 보완)
- [x] `customer-home/server/partnerLifecycle.b3c.test.ts` (Task 1, Task 3 신규 테스트 스위트)
- [x] `customer-home/server/partnerPortal.b3c.test.ts` (Task 2, Task 4, Task 5 신규 테스트 스위트)
- [x] `customer-home/server/repo/tx-ledger.json` (`server/db/partnerReferrals.ts#changeReferralCode#1` 등록)
- [x] `customer-home/docs/design/dual-store/public-writes.json` (`scan-public-writes.mjs --write` 재스캔)

## 2. 항목별 구현 및 판정 내역

### 1. 미정산 보상 존재 시 파트너 탈퇴 보류 (PASS)
- `withdrawPartnerInTx` 트랜잭션 내에서 `consultationRequests` 대상 `where("referralCode", "==", code)` 쿼리로 미정산 보상(`rewardStatus in ["requested", "review", "approved", "confirmed"]`) 여부를 `tx.get(query.limit(1))`로 검증.
- 귀속 필드: `rewardCompute.ts`가 정산 대상 조회 시 사용하는 필드와 동일하게 `referralCode` 사용.
- 미정산 건 존재 시 `TRPCError PRECONDITION_FAILED` ("정산이 끝나지 않은 보상이 있어 탈퇴를 보류합니다. 정산·지급을 마친 뒤 다시 시도하세요.") 발생, 모든 DB 쓰기 및 감사 로그 기록 0건 보장.
- `paid`, `void`, `none`, `pending`은 미정산 건이 아니므로 정상 탈퇴 처리. 이미 탈퇴(`alreadyWithdrawn`) 시 기존 동작 유지.
- 검증: `customer-home/server/partnerLifecycle.b3c.test.ts` 내 Task 1 전 항목 PASS.

### 2. 포털 전 API 비활성·탈퇴 파트너 차단 (PASS)
- `verifyPartnerPortalToken`에서 토큰 서명 및 만료 검증 후:
  - ⓐ `jti`가 문자열이 아니거나 공백/빈 문자열인 경우 `null` 반환 (4번과 연계).
  - ⓑ 폐기 여부(`partnerPortalTokens` 컬렉션 조회) 확인.
  - ⓒ `referralCodes/{payload.code}` 문서를 읽어 문서가 없거나 `enabled === false`이거나 `withdrawnAt`이 존재하는 경우 `null` 반환.
- 6개 호출부(`summary`, `inbox`, `uploadDoc`, `docs`, `getBankAccount`, `saveBankAccount`) 모두 토큰 검증 실패 시 정상 거부.
- 검증: `customer-home/server/partnerPortal.b3c.test.ts` 내 Task 2 전 항목 PASS.

### 3. 추천 코드 변경 트랜잭션 원자화 및 정산 이력 연결 (PASS)
- `changeReferralCode`를 단일 `firestore.runTransaction`으로 개편:
  - 새 코드가 `referralCodes/{newCode}`로 이미 존재하거나 `referralCodes.where("code", "==", newCode).limit(1)`에 매칭되는 경우 `TRPCError CONFLICT` ("이미 쓰이는 코드입니다.") 발생.
  - `tx.create(referralCodes/{newCode}, ...)`로 동시 생성 충돌 방지 및 구 문서 `tx.delete(oldDocRef)` 실행.
  - `previousCodes` 배열을 명시적으로 관리하여 중복 제거 및 최신순 정렬 후 최대 9개 유지 (현재 코드 포함 10개 이하).
  - `tx-ledger.json`에 `server/db/partnerReferrals.ts#changeReferralCode#1` 항목 등록 (`node scripts/db/tx-ledger-check.mjs` PASS).
  - 포털 `getPartnerPortalSummary`에서 `partnerSettlements` 조회 시 `where("partnerId", "in", [code, ...previousCodes])` 사용.
  - 동일 `yearMonth` 문서 발생 시 우선순위(status: `paid` > `confirmed` > 그 외, 코드 최신순, docId 사전순)에 따라 `deduplicateMonthlySettlements`로 1건만 병합 반영.
  - **특이사항**: 구 코드로 발급된 포털 토큰은 2번 ⓒ(구 코드 문서 삭제)로 인해 접근이 거부되므로, 코드 변경 후 관리자가 새 토큰을 재발급해야 함.
- 검증: `customer-home/server/partnerLifecycle.b3c.test.ts` 내 Task 3 전 항목 PASS.

### 4. jti 필수화 (PASS)
- `verifyPartnerPortalToken`에서 `!(typeof payload.jti === "string" && payload.jti.trim().length > 0)` 조건을 검사하여 빈 문자열, 공백, 숫자, 누락 토큰 모두 거부.
- 토큰 발급 경로(`generatePartnerPortalToken`, `partnerApproval`)는 기존대로 jti 부여 유지.
- 검증: `customer-home/server/partnerPortal.b3c.test.ts` 내 Task 4 전 항목 PASS.

### 5. 포털 금액 확정 우선 표기 및 추정치 플래그 (PASS)
- `getPartnerPortalSummary`의 이번 달 예상치 덮어쓰기는 해당 월 정산 문서 상태가 `confirmed` 또는 `paid`가 아닐 때만 적용.
- 월별 항목에 `isEstimate: boolean`(확정/지급 시 false, 그 외 true) 부여.
- stats에 `commissionIsEstimate: boolean` 부여 (이번 달 정산이 confirmed/paid이면 확정 스냅샷 금액 반영 및 false, 아니면 예상치 및 true).
- `PartnerPortal.tsx:108` 배지 조건을 `{summary?.stats?.commissionIsEstimate !== false && (`로 교체 (디자인·문구 유지).
- 검증: `customer-home/server/partnerPortal.b3c.test.ts` Task 5 및 `customer-home/client/src/pages/PartnerPortal.test.tsx` 4/4 PASS.

### 6. 정합성 스캔 및 검증 (PASS)
- `node scripts/ds/scan-public-writes.mjs --write` 실행 -> `public-writes.json` 갱신 완료 (총 62행).
- `node scripts/db/tx-ledger-check.mjs` 실행 -> PASS (103개 사이트 일치).
- `tsc --noEmit` 실행 -> 0 Errors (PASS).
- 200줄 규칙 전수 검사 -> ALL PASS.

---

## 3. verify 명령 실제 실행 결과 (하네스 요약 및 끝 30줄)

명령: `cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness`
종료 코드: `1` (총 63개 게이트 중 61개 PASS / 2개 FAIL)

```
📌 새 고객 사이트 가드
  ✅ PASS : index 해시 일치
  ✅ PASS : 관리자 주소 노출 0 (check-admin-path-leak)
  ✅ PASS : 스토어 한글 하드코딩 0 (check-store-korean)
  ✅ PASS : 스토어 금지어 0
  ✅ PASS : 스토어 import 금지
  ✅ PASS : Firestore 규칙 — 상점 컬렉션 클라이언트 차단
  ✅ PASS : 게이트 배선 검사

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
📊  검증 결과: 총 63개 게이트 중 61개 통과 / 2개 실패 (소요 시간: 211.55초)
------------------------------------------------------------

🚨  [검증 실패] 2개 게이트에서 오류가 발생했습니다. 오류를 수정한 후 다시 실행하세요:

  - [1계층: 정적 무결성 & 타입 & 테스트 가드] 단위 및 통합 테스트 전건 통과 (vitest run): 
 RUN  v4.1.11 C:/tmp/plb3c/customer-home

 ❯ scripts/db/classify-collections.test.mjs (3 tests | 1 failed) 9462ms
     × classify 결과가 expected 와 같음 4805ms

 Test Files  1 failed | 933 passed | 1 skipped (935)
      Tests  1 failed | 5729 passed | 1 skipped (5731)
   Start at  08:44:09
   Duration  
  - [1계층: 정적 무결성 & 타입 & 테스트 가드] 컬렉션 분류(fs-classify): 실패
```

---

## 4. 범위 밖이라 안 고친 발견 사항 (기존 이슈)
- `fs-classify` 및 `scripts/db/classify-collections.test.mjs` 실패 건:
  - 선행 배치(PL-B7b2)에서 `partners-recruiting`에 추가된 신규 컬렉션 `partnerLeadGuards`, `partnerLeadAliases`가 `customer-home/scripts/db/collections.expected.json`에 미등록되어 발생.
  - `_prod_batches/REPORT_PL-B7b2.md`에도 동일하게 기록된 선행 결함이며, `customer-home/scripts/db/collections.expected.json`은 본 계약의 `owns` 목록에 없으므로 임의 수정하지 않고 보존함.

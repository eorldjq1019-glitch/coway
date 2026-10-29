# PL-SJF2 정산 확정 무결성 검증 보고서 (Execution Report)

## 1. 수정한 파일 목록 (`owns` 범위 대조)
- `customer-home/server/db/partnerBankAccounts.ts`: `owns` 내 일치 (신규 `readBankAccountForSettlement` 함수 추가 및 188줄 유지)
- `customer-home/server/db/rewardSettlement.ts`: `owns` 내 일치 (confirmPartnerRewards 계좌 에러 중단 및 reviewStatus rejected 거부 추가, 188줄 유지)
- `customer-home/server/db/rewardLedger.ts`: `owns` 내 일치 (voidReward 트랜잭션 내 `assertRewardMonthOpen` 연결, 200줄 유지)
- `customer-home/server/db/rewardMonthGuard.ts`: `owns` 내 일치 (신규 파일 `assertRewardMonthOpen` 구현, 16줄)
- `customer-home/server/db/sjf2.settlementIntegrity.test.ts`: `owns` 내 일치 (신규 정산 무결성 13개 단위 테스트 구현)
- `customer-home/server/rewardSettlement.test.ts`: `owns` 내 일치 (목 픽스처 `readBankAccountForSettlement` 보완, 단언 expect 수 56개 보존)
- `customer-home/server/piiSettleRefSat.test.ts`: `owns` 내 일치 (2차 추가: vi.mock("./db/partnerBankAccounts.js") 반환 객체에 readBankAccountForSettlement 추가, 기존 단언 보존)
- `_prod_batches/REPORT_PL-SJF2.md`: `owns` 내 일치 (본 보고서)

## 2. (a) ~ (m) 요구사항 테스트 결과
`server/db/sjf2.settlementIntegrity.test.ts` 전건 통과 (13/13 passed):
- 계좌 무결성:
  - (a) 문서 없음 -> 확정 성공, 스냅샷 "계좌 미등록" (PASS)
  - (b) 복호화가 던짐 -> PRECONDITION_FAILED ("계좌 정보를 읽지 못했습니다"), partnerSettlements 쓰기 0 (PASS)
  - (c) cipherText 등 필수 필드 누락 -> PRECONDITION_FAILED ("계좌 정보를 읽지 못했습니다"), partnerSettlements 쓰기 0 (PASS)
  - (d) 정상 계좌 -> 확정 성공, 정상 복호화 반영 (PASS)
- 심사 무결성:
  - (e) partnerReviews 문서 없음 -> 확정 성공 (PASS)
  - (f) reviewStatus "pending" -> 확정 성공 (PASS)
  - (g) reviewStatus "approved" -> 확정 성공 (PASS)
  - (h) reviewStatus "rejected" -> PRECONDITION_FAILED ("심사에서 탈락한 파트너는 정산을 확정할 수 없습니다"), 쓰기 0 (PASS)
  - (i) 소유자 못 찾음 (resolvePartnerOwnerByCode null) -> 심사 검사 건너뛰고 정상 확정 (PASS)
- 마감 달 취소 차단:
  - (j) 보상 rewardPayableMonth의 settlements 문서 없음 -> 취소 성공 (PASS)
  - (k) status "open" / "draft" -> 취소 성공 (PASS)
  - (l) status "closed" / "confirmed" / "paid" 각각 -> rejectReward / cancelReward 모두 PRECONDITION_FAILED ("마감된 달의 보상입니다. 정산 화면의 '확정 후 취소'를 쓰세요"), 쓰기 0 (PASS)
  - (m) rewardPayableMonth 없음 (요청 상태 보상) -> 정상 반려 (PASS)

## 3. 2차 이어서 하기 작업 내용
- `server/piiSettleRefSat.test.ts:102-110` 의 `vi.mock("./db/partnerBankAccounts.js", ...)` 에 `readBankAccountForSettlement` 추가:
```ts
  readBankAccountForSettlement: async (partnerId: string) => {
    if (partnerId === "p1") {
      return { state: "ok" as const, bankName: "신한은행", accountNumber: "110-123-456789", accountHolder: "홍길동" };
    }
    return { state: "none" as const };
  },
```
- `npx vitest run server/piiSettleRefSat.test.ts`: 6/6 passed.

## 4. verify 명령 실제 실행 결과 및 exit code
- 실행 명령: `cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness`
- 종료 코드: exit 0
- 게이트 결과: 63개 게이트 중 63개 ALL PASS (0개 실패)

### verify 끝 30줄 출력 원문
```text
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
📊  검증 결과: 총 63개 게이트 중 63개 통과 / 0개 실패 (소요 시간: 228.79초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

## 5. 처리하지 못한 항목 및 특이사항
- 없음 (모든 항목 완료, 200줄 룰 전수 준수, 트랜잭션 원장 111개 사이트 일치).

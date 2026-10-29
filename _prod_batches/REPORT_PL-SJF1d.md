# PL-SJF1d — 계좌 연동 시험 beforeEach 에서 계좌 문서 먼저 지우기

## 1. 수정한 파일 목록 (owns 대조)
- `customer-home/server/adminMutations.partner.integration.test.ts`
- `_prod_batches/REPORT_PL-SJF1d.md`

## 2. 바꾼 줄
`customer-home/server/adminMutations.partner.integration.test.ts`:
```typescript
  describe("partnerAdmin.revealBankAccount", () => {
    const db = getTestDb();
    const partnerId = "partner-bank-test-user-01";

    beforeEach(async () => {
+     await db.collection("partnerBankAccounts").doc(partnerId).delete();
      await db.collection("consultationRequests").doc(partnerId).set({
```

## 3. verify 실행 결과 (끝 20줄)
```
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
📊  검증 결과: 총 63개 게이트 중 63개 통과 / 0개 실패 (소요 시간: 213.87초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```
- Exit Code: 0
- 에뮬레이터 별도 단독 실행: verify 하네스 내 vitest 통합 테스트 가드(`vitest run`)가 전체 포함되어 성공 통과함.

## 4. 처리하지 못한 항목
- 없음

## 5. 범위 밖이라 안 고친 발견 사항
- 없음

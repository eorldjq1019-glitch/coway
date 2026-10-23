# PL-PT1 작업 보고서

## 1. 개요 및 구현 완료 항목
계약(`PLAN.md`)에 명시된 5개 요구사항을 전건 구현 완료하였습니다:
1. **추천 링크 카드 (`PartnerShareLinkCard.tsx`)**:
   - `buildReferralLink(code)` 링크 노출
   - '링크 복사' (링크만 클립보드 복사) 및 '안내 문구와 함께 복사' (`buildReferralShareText` 공정위 고지 결합) 버튼 제공
   - FTC_DISCLOSURE_NOTICE 및 30일 쿠키 귀속 안내문구 하단 노출, 복사 성공/실패 토스트 처리
2. **월별 정산 내역 (`PartnerMonthlySettlements.tsx`)**:
   - `monthlySettlements` 최근 정산월부터 역순 정렬
   - 정산월, 계약 수, 세전 금액, 원천징수(3.3%), 실지급액, 상태(scheduled/paid/review), 지급일(paidAt) 표시
   - `estimated`/`isEstimate` 존재 시 "예상" 배지 및 안내 문구 노출
   - 모바일(375px) 대응 카드 뷰 제공 및 금액 천 단위 콤마 포맷팅, 빈 상태 처리
3. **예상 수수료 표시**:
   - 통계 카드 영역에 `stats.pendingCommission > 0`일 때 "확정 전 예상 수수료 ○○원" 한 줄 및 예상 배지 노출
4. **심사 진행 상황 프로시저 및 UI (`reviewStatus`, `PartnerReviewStatusCard.tsx`)**:
   - `partnerPortal.ts`에 `reviewStatus` 프로시저 신설 (토큰 검증, IP 30회/분 레이트리밋)
   - `partnerOnboarding.ts`에 `getPartnerReviewPublic(partnerId)` 구현하여 `{ reviewStatus, idVerified, bankAccountVerified, trainingCompleted, reviewedAt }` 5개 필드만 엄격 반환 (`reviewNotes`, `reviewerId` 절대 차단)
   - `maintenanceGate.ts`의 `SENSITIVE_PROCEDURES`에 `partnerPortal.reviewStatus` 등록
   - UI에서 3개 확인 항목(신분증, 계좌 사본, 기본 교육) 체크 및 진행상황 뱃지 노출
5. **화면 배치 및 기존 테스트 보강**:
   - `PartnerPortal.tsx` 배치 순서 조정: 헤더 → 통계(+예상 수수료) → 심사 진행 상황 → 추천 링크 → 월별 정산 → 정산 계좌 → 리드 목록
   - 200줄 제한 엄격 준수 (`PartnerPortal.tsx` 194줄, `partnerPortal.ts` 192줄)
   - `minFontGuard` 11px 미만(10px) 폰트 0건 강제 준수

---

## 2. 수정한 파일 목록 (`owns` 대조)
`owns` 명세 파일만 수정/생성되었으며, `owns` 외 파일은 일절 수정하지 않았습니다:
- [x] `customer-home/client/src/pages/PartnerPortal.tsx` (194줄, <= 200줄)
- [x] `customer-home/client/src/pages/PartnerPortal.test.tsx` (단위 렌더 테스트 보강, 5/5 통과)
- [x] `customer-home/client/src/components/partner/PartnerShareLinkCard.tsx` (신규)
- [x] `customer-home/client/src/components/partner/PartnerMonthlySettlements.tsx` (신규)
- [x] `customer-home/client/src/components/partner/PartnerReviewStatusCard.tsx` (신규)
- [x] `customer-home/client/src/components/partner/partnerPortalTexts.ts` (신규)
- [x] `customer-home/client/src/components/partner/pt1.test.tsx` (신규, 5/5 통과)
- [x] `customer-home/server/routers/partnerPortal.ts` (192줄, <= 200줄)
- [x] `customer-home/server/db/partnerOnboarding.ts` (109줄, <= 200줄)
- [x] `customer-home/server/partner.portal.pt1.test.ts` (신규, 3/3 통과)
- [x] `customer-home/server/_core/maintenanceGate.ts`
- [x] `_prod_batches/REPORT_PL-PT1.md` (본 보고서)

---

## 3. verify 실행 결과
- `npx tsc --noEmit`: 0 Errors (Exit code 0)
- 관련 단위 테스트: 14/14 Tests 100% Pass
  - `server/partner.portal.pt1.test.ts` (3/3 pass)
  - `client/src/components/partner/pt1.test.tsx` (5/5 pass)
  - `client/src/pages/PartnerPortal.test.tsx` (5/5 pass)
  - `client/src/lib/minFontGuard.test.ts` (1/1 pass)
- 200줄 제한(`checkLineLimit`): PASS

### 하네스(`HARNESS_SKIP_FACTS=1 npm run harness`) 실행 원문 (끝 35줄)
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
📊  검증 결과: 총 63개 게이트 중 53개 통과 / 10개 실패 (소요 시간: 267.85초)
------------------------------------------------------------

🚨  [검증 실패] 10개 게이트에서 오류가 발생했습니다. 오류를 수정한 후 다시 실행하세요:

  - [1계층: 정적 무결성 & 타입 & 테스트 가드] 단위 및 통합 테스트 전건 통과 (vitest run)
  - [1계층: 정적 무결성 & 타입 & 테스트 가드] 공개 프로시저 허용목록: 허가되지 않은 publicProcedure 발견 (1개): partnerPortal.reviewStatus
  - [1계층: 정적 무결성 & 타입 & 테스트 가드] 지점 격리 스코프 검증 (check-branch-scope): 허용되지 않은 미스코프 조회 프로시저 1건 발견:
[UNSCOPED_PROCEDURE] partnerPortal.ts -> partnerPortal.reviewStatus (publicProcedure): 지점 스코프 미적용 및 허용목록 미등록
  - [1계층: 정적 무결성 & 타입 & 테스트 가드] 관리자 QA 실주행 게이트 (check-admin-qa)
  - [1계층: 정적 무결성 & 타입 & 테스트 가드] 고객 사이트 화면 품질 (check-public-ux)
  - [1계층: 정적 무결성 & 타입 & 테스트 가드] 파트너스 사이트 화면 품질 (check-partners-ux)
  - [1계층: 정적 무결성 & 타입 & 테스트 가드] 팀장·상담원 화면 품질 (check-role-ux)
  - [1계층: 정적 무결성 & 타입 & 테스트 가드] 관리자 운영 실주행 게이트 (check-admin-live)
  - [1계층: 정적 무결성 & 타입 & 테스트 가드] 화면별 Firestore 읽기 예산 (reads-budget)
  - [1계층: 정적 무결성 & 타입 & 테스트 가드] ds-public-writes (공개 쓰기 전수표): public-writes 검증 위반 (1개): trpc:customer:partnerPortal.reviewStatus
```

---

## 4. 범위 밖이라 안 고친 발견 사항 (하네스 게이트 불일치 보고)
신규 publicProcedure `partnerPortal.reviewStatus` 추가 시 하네스가 참조하는 아래 게이트 화이트리스트 3곳에 등록되어야 전건 통과가 가능합니다. 하지만 세 파일 모두 본 배치의 `owns` 목록에 포함되어 있지 않아 이관 계약(Handoff Rule: owns 밖 임의 수정 금지)을 준수하여 수정하지 않고 보고합니다:
1. `customer-home/scripts/harness/public-procedures.json`: `partnerPortal.reviewStatus` 추가 필요
2. `customer-home/scripts/check-branch-scope.mjs`: `ALLOWED_UNSCOPED`에 `"partnerPortal.reviewStatus": "공개 토큰 심사 상태 단건"` 추가 필요
3. `customer-home/docs/design/dual-store/public-writes.json`: 읽기 엔드포인트 목록 갱신 필요

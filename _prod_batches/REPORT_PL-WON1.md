# PL-WON1 작업 보고서 (금액 입력칸 아래 한글 금액 표시)

## 1. 파일별 <WonHint> 추가 위치 및 줄 수
| 파일 경로 | 붙인 줄 위치 | 파일 총 줄 수 (200줄 이하 준수) |
|---|---|---|
| `customer-home/client/src/components/admin/WonHint.tsx` | 신규 컴포넌트 생성 | 12줄 |
| `customer-home/client/src/components/admin/won1.amountHint.test.tsx` | 신규 단위/통합 테스트 파일 | 67줄 |
| `customer-home/client/src/pages/AdminPricingRules.tsx` | 131줄 (autoDebitDiscount), 136줄 (registrationFee) | 189줄 |
| `customer-home/client/src/components/admin/pricing/AdminPricingRulesExtra.tsx` | 135줄 (manualDiscountMax) | 180줄 |
| `customer-home/client/src/components/admin/AdminDiscountSettings.tsx` | 158줄 (affiliateDiscountAmount) | 163줄 |
| `customer-home/client/src/pages/AdminPartnerSiteSettings.tsx` | 131줄 (supportMaxAmount, label 안 input 뒤) | 175줄 |
| `customer-home/client/src/components/admin/AdminProductFormPricingAndSpecs.tsx` | 77줄 (monthlyFee), 89줄 (plan3), 102줄 (plan5), 114줄 (plan6), 126줄 (plan7) | 155줄 |
| `customer-home/client/src/components/admin/AdminCommissionTableCard.tsx` | 82줄 (perUnitKrw, commission-card-input 닫는 태그 다음) | 95줄 |
| `customer-home/client/src/lib/adminHelp/screens/operations.ts` | 93-94줄 (sourceHash 및 reviewedAt 갱신) | 153줄 |

## 2. 관리자 도움말 해시 갱신
- 대상 라우트: `/pricing-rules`
- 변경 전 해시: `493c91fb4390`
- 변경 후 해시: `60978f027f4d`
- `node scripts/check-admin-help.mjs` 실행 결과: PASS (exit 0)

## 3. 검증 결과 요약
- **단일 Vitest 시험 전건 통과**:
  - `client/src/components/admin/won1.amountHint.test.tsx` (4 passed)
  - `client/src/components/admin/pricing/AdminPricingRulesExtra.test.tsx`
  - `client/src/components/admin/AdminPartnerOw1.test.tsx`
  - `client/src/components/admin/AdminPartnerHub.test.tsx`
  - `client/src/components/admin/AdminReferralPerformance.test.tsx`
  - `client/src/components/admin/AdminShellIntegration.test.tsx`
  - `server/uxStatic.test.ts`
  - `client/src/lib/formatMoney.test.ts`
  (총 49 tests 통과)
- **TypeScript 타입 체크 (`npx tsc --noEmit -p .`)**: exit 0 (에러 0건)
- **전체 하네스 (`HARNESS_SKIP_FACTS=1 npm run harness`)**: 63/63 게이트 PASS (exit 0)

## 4. verify (하네스) 끝 30줄 출력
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
📊  검증 결과: 총 63개 게이트 중 63개 통과 / 0개 실패 (소요 시간: 323.36초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

## 5. Git 커밋 정보
- 커밋 해시: `3617596`
- 커밋 메시지: `fix(coway): PL-WON1 금액 입력칸 아래 한글 금액 표시(가격 규칙·할인·지원금·제품 요금·지급 단가)`
- 수정 파일 9건 모두 `owns` 범위 내에 정확히 일치함.

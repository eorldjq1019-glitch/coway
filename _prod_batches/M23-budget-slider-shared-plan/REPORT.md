# M23: 월 예산 슬라이더 + 우리 집 저장·가족 투표 완료 보고서

## 1. 수정 및 신규 파일 목록 (owns 대조)
- [NEW] `customer-home/client/src/lib/budgetFill.ts`: 월 예산(1만~30만, 5천 단위) 및 제휴카드 할인 기반 최적 조합 산출, 결합 할인율(2대 5%, 3대 이상 10%) 반영 순수 함수 (137줄)
- [NEW] `customer-home/client/src/lib/budgetFill.test.ts`: 예산 경계값, 결합 할인율 계산, 빈 결과 처리, 제휴카드 차감 4/4 단위 테스트 (104줄)
- [NEW] `customer-home/client/src/components/home/1an/BudgetSlider.tsx`: 예산 슬라이더 UI, 제휴카드 토글, 추천 조합 프리뷰, 장바구니 담기 액션 및 budget_move/budget_add_cart 이벤트 (166줄)
- [NEW] `customer-home/server/db/sharedPlans.ts`: 공유 플랜 스냅샷 구조화, 만료 검증, 투표 상한 50건 및 PIPA(전화/이메일 정규식) 방어 로직 (144줄)
- [NEW] `customer-home/server/sharePlan.vote.test.ts`: PIPA 개인정보 차단, 120자 상한, 만료 토큰 거부, 50건 한도 거부 4/4 테스트 (125줄)
- [NEW] `customer-home/client/src/pages/SharedPlanPage.tsx`: `/plan/:token` 공유 뷰어, 기기별 1표(localStorage), 제품별 좋아요/별로 + 한 줄 의견 투표 및 plan_share/plan_vote 트래킹 (152줄)
- [NEW] `customer-home/client/src/components/home/FamilyVotes.tsx`: 공유 플랜 가족 의견 30초 주기 폴링 배지 및 목록 컴포넌트 (87줄)
- [MOD] `customer-home/client/src/App.tsx`: `/plan/:token` 라우트 연결 (126줄)
- [MOD] `customer-home/client/src/components/home/1an/HybridShowroom1An.tsx`: 예산 맞춤 버튼 및 BudgetSlider 팝오버 배선 (185줄)
- [MOD] `customer-home/client/src/components/home/PlanSummaryDialog.tsx`: FamilyVotes 컴포넌트 배선 (180줄)
- [MOD] `customer-home/server/routers/sharePlan.ts`: snapshot 필드, vote 뮤테이션, getVotes 쿼리 엔드포인트 확장 (99줄)
- [MOD] `customer-home/client/src/locales/*.json` (8개 파일): `budget.*`, `share.*`, `vote.*` 8개 국어(ko, en, ja, zh, ms, th, id, vi) 사전 동기화

## 2. 검증 결과 및 Exit Code
1. `node scripts/check-artifacts.mjs M23`:
   - ✅ PASS (all files, grep, and wired symbols verified, exit code 0)
2. `npm test -- client/src/lib/budgetFill.test.ts server/sharePlan.vote.test.ts`:
   - ✅ 2 passed, 8 tests passed (exit code 0)
3. `npm run check`:
   - ✅ tsc --noEmit 0 Errors (exit code 0)
4. `npm run harness`:
   - ✅ 16개 게이트 100% PASS (200줄 단일 책임 원칙 준수, esbuild 번들링, 보안, 라이프사이클 전건 통과, exit code 0)
5. `partners-recruiting`:
   - ✅ `npm run check; npm test; npm run build` 100% PASS (exit code 0)

## 3. 처리하지 못한 항목 (미완)
- 없음. 전 항목 요구사항 및 명세 완수.

## 4. 작업 중 발견 사항 (범위 밖)
- 없음.

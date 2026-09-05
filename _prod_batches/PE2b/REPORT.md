# PE2b Production Batch Report: 히어로 콜라주 + 지갑 섹션 + 홈 카드화

- **배치**: PE2b
- **일시**: 2026-09-05
- **상태**: 완료 (PASS)

---

## 1. 구현 내역

1. **R2 매니페스트 및 랜덤 제품 선정 파이프라인**
   - `partners-recruiting/scripts/copy-shared.mjs`: `customer-home/shared/productImageManifest.json`을 `partners-recruiting/shared/`로 복사.
   - `partners-recruiting/shared/categoryLabels.ts`: 15개 카테고리 슬러그에 대한 공식 한글 라벨 매핑 생성.
   - `partners-recruiting/shared/commissionDefaults.ts`: 건당 통상 18만원 기본 수수료 상수(`DEFAULT_COMMISSION`) 단일 정의.
   - `partners-recruiting/server/db/settingsConfig.ts`: commission 미설정 시 `DEFAULT_COMMISSION` 반환 연결.
   - `partners-recruiting/client/src/lib/randomProductImage.ts`: 매니페스트 기반 무작위 4~6종 카테고리 및 누끼 썸네일 선정 (세션스토리지 `partners.heroLastCategories`로 직전 카테고리 제외, `_bg` 배경 제외, 시드 결정론 지원).
   - `partners-recruiting/client/src/lib/randomProductImage.test.ts`: 시드 결정성, 카테고리 중복 없음, 직전 제외, 후보 부족 시 제외 해제 테스트 (5/5 PASS).

2. **컴포넌트 개발**
   - `partners-recruiting/client/src/components/RainbowWord.tsx`: 헤드라인 마지막 명사에 레인보우 그라데이션 텍스트 필 및 이탤릭 적용.
   - `partners-recruiting/client/src/components/HeroCollage.tsx`: 375px 4장 회전 카드 산포 + 3점 파스텔 워시 라디얼 + 유일 주 CTA(`rainbow-outline`) + tRPC `heroSlides` 연동.
   - `partners-recruiting/client/src/components/WalletCard.tsx`: 오렌지 가죽 지갑 CSS, 화살표 기반 4종 시나리오(우리 집 가전 포함) 순환, `computePayout` 연동, nowrap 금액 표시, 스크롤 연동 y축 등장.
   - `partners-recruiting/client/src/components/IncomeSimulator.tsx`: `#e8f1ff` 파스텔 워시 적용, 24px 금액 축소, 고스트 링크 CTA, `onNetChange` 콜백으로 지갑과 연동.
   - `partners-recruiting/client/src/components/AssuranceBadges.tsx`: 민트·스카이·피치 파스텔 칩 3종 안심 카드화.
   - `partners-recruiting/client/src/components/TestimonialCards.tsx`: 잉크 텍스트 기반 Article Snippet 카드화 (시안 hex 완전 제거).
   - `partners-recruiting/client/src/pages/Home.tsx`: `HomeHeroSwiper`를 `HeroCollage`로 교체, `WalletCard` 배치, 3단계 프로세스 카드화, FAQ 아코디언 정리.

3. **테스트**
   - `HeroCollage.test.tsx`: rainbow-word 정확히 1개, rainbow-outline 주 CTA, 카드 4장 렌더링 검증.
   - `WalletCard.test.tsx`: DEFAULT_COMMISSION fallback, nowrap 금액, 시나리오 순환 및 computePayout 일치 검증.
   - `Home.test.tsx`: 화면 내 `.rainbow-outline` 정확히 1개(유일 주 CTA), HeroCollage 및 WalletCard 마운트 검증.

---

## 2. 화면 스크린샷 참조 파일명
- `hero_375px_mobile.png` (히어로 4장 회전 카드 산포 + 레인보우 워드 + 주 CTA)
- `wallet_375px_mobile.png` (오렌지 가죽 지갑 + 예상 수입 + 시나리오 스위처)
- `process_375px_mobile.png` (3단계 프로세스 카드)
- `simulator_375px_mobile.png` (상세 계산기 + 파스텔 칩)
- `home_1200px_desktop.png` (1200px 컨테이너 데스크톱 뷰)

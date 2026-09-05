# FIX-C: PE2 정정: 히어로 사진 미표시·지갑 시퀀스·기능 삭제 복구 완료 보고서

> **실행 일시**: 2026-09-05  
> **기준 뷰포트**: 375px 모바일 우선, 1200px 데스크톱

---

## 1. 개요 및 구현 상세

### 1.1 히어로 폴라로이드 카드 z-index 및 6장 레이아웃 (`HeroCollage.tsx`)
- 카드 컨테이너 `-z-10` 제거, 헤드라인 아래이되 배경 위인 `z-0`으로 승격하여 카드 미표시 결함 수정.
- 모바일 4장 누끼 카드 (`w-24 h-32`, padding 14px), 데스크톱(sm 이상) 6장 누끼 카드 확장 (`w-36 h-48`, `hidden sm:flex`).
- `randomProductImage.ts`의 `FALLBACK_HERO_ITEMS`에 5, 6번째 아이템(전기레인지, 매트리스)을 추가하여 매니페스트 부재 시에도 데스크톱 6장 유지.
- 캠페인 착륙 페이지 재사용을 위한 prop(`eyebrow`, `headline`, `statLine`, `ctaHref`, `ctaText`) 지원.
- 파일 라인 수: **142줄** (제한 <= 260줄 엄격 준수).

### 1.2 지갑 스크롤 시퀀스 및 소득 인터랙션 (`WalletCard.tsx`)
- `useScroll` + `useTransform` 기반으로 히어로 하단~지갑 상단 구간에서 4장의 누끼 카드가 슬롯으로 순차 낙하(scale down, fade out).
- 각 카드 진입 시 `+{단가}원` 스카이 칩 팝 애니메이션 및 `AnimatedNumber` 실시간 누적 카운트업 적용.
- `calculateSequenceAmounts(net, 4)` 유틸을 통해 4장 카드의 합계가 첫 시나리오 실수령액과 1원 단위까지 완벽 일치하도록 분배.
- `source: "scenario" | "simulator"` 상태 체계를 도입하여, 시뮬레이터 조작 후 지갑 화살표 클릭 시 시나리오 금액이 다시 우선 반영되도록 수정.
- `prefers-reduced-motion` 모드 지원: 불필요한 시퀀스 애니메이션을 즉시 건너뛰고 최종 금액 렌더 및 화살표 조작 즉시 활성화.
- `shadow-[var(--shadow-subtle-3)]` 토큰 그림자 적용.
- 파일 라인 수: **273줄** (제한 <= 320줄 엄격 준수).

### 1.3 기능 삭제 복구 및 Portrait 디자인 토큰 정상화
- **TextSizeControl**: `SiteFooter.tsx` 상단에 모바일 전용(`<div className="flex justify-center mb-4 sm:hidden">`)으로 배치하여 모바일 접근성 복구.
- **공유 버튼 복구**: `Home.tsx` 히어로 직하단에 고스트 아이콘 버튼(`id="share-button"`) 복구 및 `track("share_click")`, `share()` 기존 함수 바인딩.
- **채운 버튼 및 카카오 CTA 수정**: `#fee500` 노란 배경을 완전 제거하고, 잉크 아웃라인 고스트 + 카카오 브랜드 아이콘 조합으로 변경. FAQ 활성 탭 `#e8f1ff` 워시 + 잉크 텍스트 적용.
- **760px / f8f9fa 하드코딩 제거**: `Home.tsx`, `CampaignLanding.tsx`, `index.css` 전반에서 `760px` -> `max-w-[1200px]`, 배경 `#f8f9fa` -> `#ffffff` 흰 배경으로 통일. `.coway-page` 셀렉터 삭제.
- **LeadSurvey.tsx**: Portrait 디자인 시스템 `#08304c`, `rainbow-outline`, `shadow-[var(--shadow-subtle)]` 적용.
- **NotFound.tsx**: 기존 영문 원본 카피 복구 ("Page Not Found", "Sorry, the page you are looking for doesn't exist...", "Go Home").
- **문구 정제**: `SIMPLE PROCESS` -> `활동 절차` 등 기존 문구로 복구. `Strength.tsx` 및 `WalletCard.tsx`에서 "벌기" 단어 0건 유지.
- **빌드 설정**: `partners-recruiting/package.json`의 `prebuild`에 `node scripts/copy-shared.mjs` 연결, 미사용 `vite-plugin-manus-runtime` 패키지 제거.

---

## 2. 테스트 및 정적 검증

### 2.1 partners-recruiting 단위 테스트 (28개 파일, 102개 테스트 100% 통과)
```text
✓ client/src/styles.portrait.test.ts (9 tests)
✓ client/src/lib/partnerContract.test.ts (5 tests)
✓ client/src/lib/partnerOnboardingQuestCalc.test.ts (6 tests)
✓ server/partnersSchemas.test.ts (6 tests)
✓ client/src/lib/consultationForm.test.ts (3 tests)
✓ client/src/lib/share.test.ts (3 tests)
✓ client/src/lib/privacyConsent.test.ts (3 tests)
✓ client/src/lib/randomProductImage.test.ts (5 tests)
✓ client/src/lib/leadFilters.test.ts (2 tests)
✓ client/src/lib/customerJourney.test.ts (3 tests)
✓ client/src/lib/consultationCompletion.test.ts (2 tests)
✓ server/redirect.test.ts (1 test)
✓ server/idempotency.test.ts (3 tests)
✓ server/content.test.ts (3 tests)
✓ server/rateLimit.test.ts (2 tests)
✓ server/operations.test.ts (5 tests)
✓ server/frontendContent.test.ts (4 tests)
✓ server/adminRemoval.test.ts (3 tests)
✓ server/bodyLimit.test.ts (1 test)
✓ client/src/pages/Strength.test.tsx (2 tests)
✓ client/src/components/SiteFooter.test.tsx (2 tests)
✓ client/src/components/SiteHeader.test.tsx (2 tests)
✓ client/src/components/PrivacyConsentDialog.test.tsx (3 tests)
✓ client/src/components/HomeHeroSwiper.fallback.test.tsx (8 tests)
✓ client/src/components/IncomeSimulator.test.tsx (2 tests)
✓ client/src/components/WalletCard.test.tsx (5 tests)
✓ client/src/components/HeroCollage.test.tsx (5 tests)
✓ client/src/pages/Home.test.tsx (4 tests)

Test Files  28 passed (28)
     Tests  102 passed (102)
```

### 2.2 TypeScript 및 프로덕션 번들 빌드
- `npm run check` (`tsc --noEmit`): **0 Errors (Exit Code 0)**
- `npm run build`: **Exit Code 0 (Client & Server dist generated)**

### 2.3 check-artifacts FIX-C 게이트
```text
node scripts/check-artifacts.mjs FIX-C
✅ [check-artifacts] Batch FIX-C: PASS (files, grep, wired, absent, maxLines, minCount verified)
```

---

## 3. 실물 스크린샷 산출물 (헤드리스 브라우저 실측 캡처)

1. `_prod_batches/FIX-C/hero_375.png` (40,714 bytes): 375x812 뷰포트, 히어로 4장 누끼 카드 정상 렌더링.
2. `_prod_batches/FIX-C/hero_1200.png` (141,625 bytes): 1200x800 뷰포트, 데스크톱 6장 누끼 카드 정상 렌더링.
3. `_prod_batches/FIX-C/wallet_375.png` (40,711 bytes): 375x812 뷰포트, 스크롤 위치 지갑 카드 및 시나리오 금액 표시.

---
intent: PL-PX1 — 전체 실검수 1차(_prod_batches/AUDIT_VISUAL_20261023.md PX1) 고객 사이트 화면 결함 + 사장님 10-23 "상담 시 안내로 일단 달아두고" 광고 문구 각주. **prelaunch 브랜치 전용(사장님 미리보기 확인 후 공개).**
risk: medium
owns:
  - customer-home/client/src/store/StoreHeader.tsx
  - customer-home/client/src/store/storeQaFixes.test.ts
  - customer-home/client/src/store/storeA11y.b8b.test.ts
  - customer-home/client/src/pages/ConfirmIntake.tsx
  - customer-home/client/src/pages/ConfirmIntake.consent.test.tsx
  - customer-home/server/d2Static.test.ts
  - customer-home/client/src/locales/ko.json
  - customer-home/client/src/locales/en.json
  - customer-home/client/src/store/pages/StoreBenefits.tsx
  - customer-home/client/src/store/storeTexts.ts
  - customer-home/shared/displayModel.ts
  - customer-home/shared/displayModel.test.ts
  - customer-home/client/src/store/sections/homeTopLogic.ts
  - customer-home/client/src/store/sections/homeTopLogic.test.ts
  - customer-home/client/src/store/sections/HomeHeroSection.tsx
  - customer-home/client/src/store/StoreProductCard.tsx
  - customer-home/client/src/store/product/StoreProductBody.tsx
  - customer-home/client/src/components/home/SiteFooter.tsx
  - customer-home/client/src/components/home/SiteFooter.test.tsx
  - customer-home/client/src/store/StoreFloatingContact.tsx
  - customer-home/client/src/pages/NotFound.tsx
  - customer-home/client/src/CustomerApp.gaPageView.test.tsx
  - customer-home/client/src/store/storeRoutes.test.ts
  - customer-home/client/src/pages/Promo.tsx
  - customer-home/client/src/lib/copyGuard.test.ts
  - customer-home/client/src/store/px1.test.tsx
  - _prod_batches/REPORT_PL-PX1.md
owns_source: 클로드 확인(prelaunch 05754d2, 서브 조사) — ① PC 분류 메뉴: client/src/store/StoreHeader.tsx:118 nav, :119 `… h-12 flex items-center gap-8 relative`, :122 Link(줄바꿈 금지 없음), :123 `<span>{cat.name}</span>`, :140 ml-auto 혜택/후기(드롭다운이 absolute 라 overflow-x-auto 금지). 원문 검사 시험 storeQaFixes.test.ts:15-16(StoreHeader 에 `absolute right-0 top-0` 0회) ② 접수 확인: client/src/pages/ConfirmIntake.tsx:73 `bg-slate-950 text-slate-100` 고정(+:74·:117·:139 slate), 문구 locales/ko.json:1312 `confirmIntake.subtitle`("AI 에이전트를 통해 대리 접수된…", 사용 :80)·:1316 `confirmIntake.missingToken`("확인 토큰이 제공되지 않았습니다.", 사용 :30), en.json:1249·:1253, 시험 ConfirmIntake.consent.test.tsx·server/d2Static.test.ts:31-35 ③ 혜택 빈 탭: client/src/store/pages/StoreBenefits.tsx:64(프로모션)·:88(사은품) `{STORE_TEXT.reviewsEmpty}`(storeTexts.ts:94 "후기 준비 중입니다" — 후기용 사용처 StoreReviewSection.tsx:28·ProductReviews.tsx:83 은 그대로) ④ 모델 코드: homeTopLogic.ts:165 `model: product.modelCode || product.model || ""`, HomeHeroSection.tsx:91 `{p.model}`, StoreProductCard.tsx:49·StoreProductBody.tsx:138 `{product.modelCode || product.model || ""}`, 원본 예 "CHPI-620L_BLACKV2"(표시용 필드 없음), 검색 storePageLogic.ts:64 는 원본 유지 ⑤ 푸터 아이콘: components/home/SiteFooter.tsx:31 `bg-slate-950`, :52 `<PhoneCall … text-primary />`(라이트 --primary #111), :78·:82·:86 `hover:text-primary` ⑥ 우측 위젯: store/StoreFloatingContact.tsx:26 `hidden md:flex fixed right-4 top-1/2 …`(본문 max-w 1200 이라 1280 화면에서 약 72px 겹침) ⑦ 404: pages/NotFound.tsx:12~ 카드만(머리·바닥 없음), CustomerApp.tsx:96·:99 fallback, store/StoreNotFound.tsx 는 StoreLayout 안용, 시험 CustomerApp.gaPageView.test.tsx:33-34(NotFound mock)·storeRoutes.test.ts:48 ⑧ 프로모: pages/Promo.tsx:79 `pb-24 md:pb-32`(PC 고정 폼 바 약 140px+), 각주 기존 ko.json:1633 `promo.benefits.note` "프로모션 기간·조건은 상담 시 안내드립니다."(PromoBenefits.tsx:26), 문구 :1638 freeMonths "렌탈료 면제 프로모션"·:1634 support "최대 지원 혜택", copyGuard.test.ts(금지 문구 검사).
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-PX1 — 고객 사이트 화면 정리

owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. 한글은 파일 편집 도구로, 커밋 전 diff 에 `??` 없는지 확인. 200줄 규칙. **실패하는 시험 먼저**(px1.test.tsx·displayModel.test.ts). 하네스 포그라운드. 커밋 항목별 `fix(coway): PL-PX1-<번호> …` + REPORT(verify 원문 끝 30줄).

## 할 일
1. **PC 분류 메뉴**: StoreHeader.tsx:122 Link 에 `whitespace-nowrap`, :119 를 `max-w-[1200px] … min-h-12 flex flex-wrap items-center gap-x-5 xl:gap-x-8 relative`(h-12 → min-h-12, overflow 금지). 시험: 메뉴 Link 클래스에 whitespace-nowrap.
2. **접수 확인 화면**: ConfirmIntake.tsx 의 slate 고정색을 테마 토큰(bg-background·text-foreground·bg-card·border-border·text-muted-foreground)으로. ko.json `confirmIntake.subtitle` → "상담원이 대신 접수한 상담 내용을 확인해 주세요.", `confirmIntake.missingToken` → "링크가 올바르지 않거나 만료되었습니다. 문자로 받은 링크를 다시 눌러 주세요."(en.json 도 같은 뜻으로). 'AI 에이전트'·'토큰' 단어가 ko.json 의 confirmIntake.* 값에 없음을 시험.
3. **혜택 빈 탭**: storeTexts.ts 에 `benefitsPromotionEmpty: "지금 진행 중인 프로모션이 없습니다"`, `benefitsGiftEmpty: "지금 준비된 사은품이 없습니다"` 추가, StoreBenefits.tsx:64·:88 만 교체.
4. **모델 표시**: shared/displayModel.ts `displayModel(raw)` — 문자열 앞뒤 공백 제거 후 `_` 앞부분만(없으면 그대로, 빈 값 ""). 시험: "CHPI-620L_BLACKV2"→"CHPI-620L", "CHP-7211N"→그대로, ""·null→"". homeTopLogic.ts:165·HomeHeroSection.tsx:91·StoreProductCard.tsx:49·StoreProductBody.tsx:138 에 적용(검색 로직은 원본 유지).
5. **푸터 아이콘**: SiteFooter.tsx:52 `text-primary` → `text-slate-300`, :78·:82·:86 `hover:text-primary` → `hover:text-white`.
6. **우측 위젯**: StoreFloatingContact.tsx:26 `md:flex` → `min-[1440px]:flex`(그보다 좁은 PC 는 위젯 숨김 — 머리의 상담 버튼이 있다).
7. **404**: NotFound.tsx 반환을 StoreLayout 으로 감싸고 `min-h-screen` → `min-h-[60vh]`. 기존 시험(CustomerApp.gaPageView.test.tsx·storeRoutes.test.ts)이 깨지면 새 사실로 갱신.
8. **프로모**: Promo.tsx:79 `pb-24 md:pb-32` → `pb-24 lg:pb-48`. ko.json `promo.benefits.note` 값을 "자세한 조건은 상담 시 안내"로. 같은 각주를 PromoHero 아래에 하나 더 두려면 owns 밖이므로 하지 마라(REPORT 에 적기). copyGuard.test.ts 통과 유지.

## 하지 마라 / 해도 된다
- 하지 마라: 상품 데이터·검색 로직 변경, 프로모 문구 본문 변경(각주만), 다른 언어 파일(ko·en 외) 수정, 머리 드롭다운 구조 변경.
- 해도 된다: 새 시험 파일, 기존 시험 기대값을 새 사실로 갱신.

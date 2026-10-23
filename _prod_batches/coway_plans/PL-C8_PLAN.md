---
intent: PL-C8 — 출시 전 점검 14·11·12·19. 정보성 이미지의 빈 alt(상세 이미지·배너·후기 사진)와 영문 aria-label, 어디서도 링크되지 않는 /guide, 파트너스 사이트맵의 없는 경로(/features)·상대 URL·누락(/strength), 제품·카테고리 화면의 현재 위치(브레드크럼) 부재, 자체 후기의 작성 시기·게시 방식 표시 부재를 고친다. **prelaunch 브랜치 전용 — 사장님 확인 전 운영 공개 금지.** 사장님: "가져온 리뷰 전부 실제야".
risk: low
owns:
  - customer-home/client/src/store/product/ProductDetailImages.tsx
  - customer-home/client/src/store/sections/HomeHeroSection.tsx
  - customer-home/client/src/store/StoreReviewSection.tsx
  - customer-home/client/src/store/sections/HomeReviewSection.tsx
  - customer-home/client/src/locales/*.json
  - customer-home/client/src/store/product/ProductGallery.tsx
  - customer-home/client/src/store/storeTexts.ts
  - customer-home/client/src/store/StoreBreadcrumb.tsx
  - customer-home/client/src/store/pages/StoreProductBody.tsx
  - customer-home/client/src/store/pages/StoreCategory.tsx
  - customer-home/client/src/components/home/SiteFooter.tsx
  - customer-home/client/src/components/home/SiteFooter.test.tsx
  - customer-home/client/src/store/storeA11y.c8.test.tsx
  - partners-recruiting/client/public/sitemap.xml
  - partners-recruiting/client/src/components/ManusDialog.tsx
  - partners-recruiting/server/sitemap.c8.test.ts
  - _prod_batches/REPORT_PL-C8.md
owns_source: 클로드 확인(서브 조사, main e45fb46 = prelaunch 기준) — 빈 alt: customer-home/client/src/store/product/ProductDetailImages.tsx:37·42(상세 이미지 alt=""), store/sections/HomeHeroSection.tsx:113(배너 `alt={b.title || ""}`, 부모 a 에 텍스트 없음), store/StoreReviewSection.tsx(97줄):83(`alt={r.productCategory || ""}`), store/product/ProductGallery.tsx:40 aria-label `Thumbnail ${n}`(영문)·:42 / partners-recruiting/client/src/components/ManusDialog.tsx:58 alt="Dialog graphic"(영문) / 고아: /guide(고객 CustomerApp.tsx 라우트, 헤더·푸터·홈 링크 0 — 푸터 customer-home/client/src/components/home/SiteFooter.tsx(101줄):78·82 는 /privacy·/terms 만) / 파트너스 partners-recruiting/client/public/sitemap.xml: <loc> 가 상대 경로("/"), 라우터(partners-recruiting/client/src/App.tsx:41-52)에 없는 /features 포함, /strength 누락 / 브레드크럼 패턴 customer-home/client/src/store/pages/StoreGuide.tsx:80-85(nav + Link + "/" 구분자), 제품 store/pages/StoreProductBody.tsx(192줄)·카테고리 store/pages/StoreCategory.tsx(176줄)엔 없음 / 후기 카드 StoreReviewSection.tsx: source==="coway.com" 일 때만 출처 배지(storeTexts.ts:112-113), 자체 후기(source "own")는 표시 없음, createdAt 미표시.
verify: cd partners-recruiting && npm run check && npm run harness && npm test && npm run build && cd ../customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-C8 — 접근성·내부 링크·현재 위치·후기 표시

## 공통 규칙
1. 재해석 금지. owns 밖 수정 금지. push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. 디자인 변경 금지 — 브레드크럼은 StoreGuide 의 기존 모양 그대로, 후기 표시는 기존 카드의 보조 글씨 스타일 그대로.
2. 모든 명령은 동기로 끝까지. 시작 전 기준선 하네스 금지.
3. **실패하는 시험 먼저**. 200줄 규칙(StoreProductBody.tsx 192줄 — 브레드크럼은 새 컴포넌트로).
4. 커밋은 항목별(`feat(coway): PL-C8-<번호> …`), 마지막 REPORT(verify 출력 원문 끝 30줄).
5. 한글은 파일 편집 도구로 쓰고 셸로 쓰지 마라. 문구는 storeTexts.ts 에 상수로(하드코딩 금지). 커밋 전 diff 에 `??` 없는지 확인.

## 할 일
1. **이미지 이름**: ProductDetailImages 상세 이미지 alt = `${제품명} 상세 이미지 ${순번}`(제품명은 그 컴포넌트가 받는 값 — 없으면 prop 추가, 호출부가 owns 밖이면 "상세 이미지 ${순번}"), HomeHeroSection 배너 alt = `b.title.trim()` 이 비면(공백만 포함) "프로모션 배너", 배너 링크 a 에 aria-label = 같은 값, 후기 사진 alt = `${r.productCategory || "제품"} 후기 사진`, ProductGallery 썸네일 버튼 aria-label = `썸네일 ${n}`(영문 제거), 파트너스 ManusDialog alt="" + aria-hidden(장식이면 — 원문으로 장식인지 판단해 REPORT 에, 정보성이면 한국어 설명).
2. **고아 /guide 연결**: 고객 SiteFooter 의 /privacy·/terms 링크 줄에 같은 스타일로 /guide 링크 추가 — 문구는 기존 푸터처럼 `t("footer.guide")` 로, 지원 언어 locale JSON 8개 전부에 키 추가(ko "이용 가이드", en "Guide", ja "ご利用ガイド", zh "使用指南", vi "Hướng dẫn", th "คู่มือการใช้งาน", id "Panduan", ms "Panduan"). SiteFooter.test.tsx 기존 단언 유지 + 링크 존재 단언.
3. **파트너스 사이트맵**: client/public/sitemap.xml 의 <loc> 를 절대 URL(`https://good.cowaygoodlife.kr` + 경로)로, 목록은 `/`, `/strength`, `/tools`, `/apply`, `/privacy`, `/terms`(/features 제거 — 라우터에 없음). /survey·/customer·/campaign 은 넣지 마라(토큰·개인 화면·광고 전용). 시험 `server/sitemap.c8.test.ts`: 파일의 모든 <loc> 가 https://good.cowaygoodlife.kr 로 시작, 경로 집합이 위 6개와 같고, 각 경로가 App.tsx 라우트 목록에 있다(정규식으로 Route path 추출).
4. **현재 위치 표시**: 새 store/StoreBreadcrumb.tsx(StoreGuide.tsx:80-85 와 같은 마크업·클래스, `items: {label, href?}[]`, nav 에 aria-label="현재 위치") — 제품 상세: 홈 / {카테고리 이름 → /c/{slug}} / {제품명}, 카테고리: 홈 / {카테고리 이름}. 제품이 여러 카테고리 노드에 속하면(shared/storeCategoryResolve.ts:29 — 하위 노드 제품이 상위에도 합쳐짐) **그 제품을 직접 포함하는 가장 깊은(최하위) 노드**, 같은 깊이가 여럿이면 트리 순서 첫 항목. 카테고리 정보가 없으면 그 칸 생략. 선택 규칙은 순수 함수로 StoreBreadcrumb.tsx 에 두고 시험. StoreGuide 는 바꾸지 마라.
5. **후기 표시**: 자체 후기(source 가 "coway.com" 아님) 카드 아래에 보조 글씨 한 줄 "고객 작성 후기 · 관리자 확인 후 게시"(storeTexts.ts 상수), 모든 후기 카드에 작성 시기 `YYYY.MM`(createdAt — KST 기준). createdAt 이 없거나 유효하지 않은 날짜이거나 **epoch(1970-01-01T00:00:00.000Z — server/db/storeReviews.ts:10 의 누락 대체값)** 이면 생략. 같은 표시를 홈 HomeReviewSection.tsx(:80 카드) 에도 적용(공용 함수로). "구매 인증"·"실구매" 같은 확인 안 된 단정 문구 금지.
   - 시험 `client/src/store/storeA11y.c8.test.tsx`: 상세 이미지 alt 비어 있지 않음 / 배너 title ""·"   " 이면 alt·aria-label "프로모션 배너" / createdAt epoch·"bad" → 작성 시기 미표시 / 홈 후기 카드에도 안내·작성 시기 / 하위·상위 카테고리 둘 다에 속한 제품 → 브레드크럼은 하위 / 썸네일 aria-label 한국어 / 브레드크럼 nav aria-label·링크 / 자체 후기에 안내 문구·작성 시기, coway.com 후기엔 기존 출처 배지(자체 안내 문구 없음).

## 하지 마라 / 해도 된다
- 하지 마라: 후기 데이터·정렬·대체 로직(storeReviews.ts) 수정, 고객 사이트맵(서버 storeSitemap·build-sitemap) 수정(C0/C4 범위), 새 라우트, 디자인 변경.
- 해도 된다: 새 시험 파일, 컴포넌트에 표시용 prop 추가(호출부가 owns 안일 때).

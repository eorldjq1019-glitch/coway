---
intent: PL-B8b — 고객 사이트 화면 보정(항목별 판정). 조회 실패가 '상품 없음'으로 보이는 문제, 장바구니·모바일 메뉴 대화상자의 포커스 가둠·이름 누락, 입력칸 label 연결 누락, 검색·프로모 페이지 색인 허용, 카테고리 대체 링크 404, 고객에게 보이는 내부 용어·사실 아닌 문구("법무팀 관리", "5년 법정보관 규격 준수", "공식 파트너", "약정 조건 없이"), 고객이 고르지 않은 희망 시간을 시각으로 표시.
risk: medium
owns:
  - customer-home/client/src/store/StoreQueryError.tsx
  - customer-home/client/src/store/StoreQueryError.test.tsx
  - customer-home/client/src/store/StoreQueryError.screens.test.tsx
  - customer-home/client/src/store/pages/StoreProductBody.tsx
  - customer-home/client/src/store/pages/StoreCategory.tsx
  - customer-home/client/src/store/pages/StoreSearch.tsx
  - customer-home/client/src/store/StoreCartDrawer.tsx
  - customer-home/client/src/store/StoreMobileMenu.tsx
  - customer-home/client/src/store/StoreConsultModal.tsx
  - customer-home/client/src/store/StoreHeader.tsx
  - customer-home/client/src/store/storeA11y.b8b.test.ts
  - customer-home/client/src/pages/Promo.tsx
  - customer-home/client/src/components/home/SiteFooter.tsx
  - customer-home/client/src/components/home/SiteFooter.test.tsx
  - customer-home/client/src/pages/LegalPage.tsx
  - customer-home/client/src/pages/LegalPage.test.tsx
  - customer-home/client/src/pages/CustomerPortal.tsx
  - customer-home/client/src/pages/CustomerPortal.preferredUnset.test.tsx
  - customer-home/client/src/components/promo/promoContent.ts
  - customer-home/client/src/components/promo/PromoWhy.tsx
  - customer-home/client/src/components/promo/promo.test.ts
  - customer-home/client/src/locales/*.json
  - customer-home/client/src/store/hd2.test.ts
  - customer-home/client/src/store/hd3.test.ts
  - customer-home/client/src/store/cart1.test.ts
  - customer-home/client/src/store/storeStructure.test.ts
  - customer-home/client/src/store/storeQaFixes.test.ts
  - customer-home/client/src/store/storePageLogic.test.ts
  - _prod_batches/REPORT_PL-B8b.md
owns_source: 클로드 확인(main 028fcbf) — 조회 실패 무표시: client/src/store/pages/StoreProductBody.tsx:34·107(isLoading 만, 실패 시 StoreNotFound), StoreCategory.tsx:21-23·81, StoreSearch.tsx:30-32 / 재시도 UI 원형 client/src/store/sections/HomeHeroSection.tsx:61-67 + sections/homeTopTexts.ts:5-7(generalError·retry 한글) / 포커스 가둠 훅 client/src/store/useSheetFocusTrap.ts:3-8(수정 금지 — hd2b.test.ts:29-31 원문 검사), 사용처 StoreConsultModal.tsx:7·28 뿐, StoreCartDrawer.tsx:71·StoreMobileMenu.tsx:29 는 role="dialog" aria-modal 에 ref·훅·aria-label 없음(StoreMobileMenu.tsx:20 조건 반환 → 훅은 그 위에서 호출) / StoreConsultModal.tsx:114·120 label htmlFor·input id 없음, StoreSearch.tsx:61-67 input 이름 없음 / 라우트 client/src/CustomerApp.tsx:81 /search·:90 /p/:slug(Promo, 상품 상세 아님 — /product/:id 는 SSR 이라 noindex 금지), 기존 noindex 방식 CustomerPortal.tsx:84 `<meta name="robots" content="noindex" />`(React 19 호이스팅) / StoreHeader.tsx:28-31 카테고리 조회 실패 시 상품 category 한글을 slug 로 써서 `/c/<한글>` 링크 / SiteFooter.tsx:87 "개인정보보호법 및 5년 법정보관 규격 준수"(하드코딩), :70 `footer.officialPartnerBadge` 기본값 "공식 파트너", LegalPage.tsx:120 "코웨이 공식대리점 법무팀 관리"(하드코딩) / ko.json footer.officialPartnerBadge "공식 파트너"·legal.consent.marketing.body "공식 파트너 지점", 다른 7개 언어 같은 키 / ko.json promo.why.p2 "복잡한 약정 조건 없이 …", 사용 promoContent.ts:49-53 why 배열 → PromoWhy.tsx:17-23 / CustomerPortal.tsx:104-106 희망 시간 표시, 포털 응답 planJson 포함(server/routers/consultationPortal.ts:39). 원문 검사 시험은 `grep -rlE "StoreCartDrawer|StoreMobileMenu|StoreConsultModal|StoreSearch|StoreCategory|StoreProductBody|StoreHeader|SiteFooter|LegalPage|CustomerPortal|promoContent|PromoWhy|pages/Promo" --include=*.test.* client` 로 열거해 store 쪽을 owns 에 넣었다 — 그 밖의 시험이 깨지면 고치지 말고 멈춰라.
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-B8b — 고객 사이트 화면 보정

## 공통 규칙
1. 재해석 금지. owns 밖 수정 금지. 미커밋 변경 원복 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. **디자인(색·간격·배치) 변경 금지** — 기존 클래스 재사용.
2. **명령 실행**: 시작 전 기준선 하네스를 돌리지 마라. 모든 명령은 동기로 끝까지 기다린다 — 백그라운드로 넘어가면 command_status 로 끝날 때까지 확인. "기다리는 중"으로 끝내기 금지.
3. **실패하는 시험 먼저**. 새 고객 문구는 **한글**(uxPublic '영어문구' 점검), 다국어 키는 **로케일 8개 전부**.
4. 커밋은 항목별(`fix(coway): PL-B8b-<번호> …`), 마지막 REPORT(verify 출력 원문 끝 30줄·항목별 판정·200줄 근접 파일 줄 수).
5. 시험을 속이지 마라: 기존 expect 삭제 금지(문구가 바뀌어 기대값이 바뀌면 고치되 REPORT 에 전후 표기), 문자열 쪼개기 금지, 목에 맞춘 존재 분기 금지. 200줄 넘는 파일이 생기면 하위 컴포넌트로 분리.

## 할 일
1. **조회 실패 재시도**: 새 `StoreQueryError.tsx`(props: onRetry) — HomeHeroSection.tsx:61-67 의 마크업·클래스를 그대로 옮기고 문구는 homeTopTexts 의 generalError·retry 재사용. 화면별 쿼리(main 기준): StoreProductBody.tsx:34-35 = `store.product`·`pricingRules.get` / StoreCategory.tsx:21-23 = `store.categories`·`products.published`·`pricingRules.get` / StoreSearch.tsx:30-32 = `products.published`·`store.categories`·`pricingRules.get`. 규칙: 그 화면의 쿼리 중 **하나라도** `isError` 면(가격 규칙 실패도 포함 — 틀린 가격 표시 방지) StoreNotFound·빈 결과·상품 목록 대신 `<StoreQueryError onRetry={...} />` 를 렌더하고, onRetry 는 `isError` 인 쿼리 **전부**의 `refetch()` 를 부른다(useQuery 결과 객체를 변수로 받아 쓰도록 구조 분해를 바꾼다). 오류 중에는 useStoreTitle 에 STORE_NOT_FOUND_TITLE 대신 일반 제목(기존 상수 중 홈/스토어 제목 — 없으면 빈 값으로 기존 제목 유지)을 넘긴다. 데이터가 정상으로 비었을 때의 기존 표시(StoreNotFound·빈 검색 결과)는 그대로.
   - 시험 `StoreQueryError.test.tsx`: 문구·버튼 클릭 시 onRetry 1회 / 세 화면 **렌더 시험**(같은 파일 또는 새 `StoreQueryError.screens.test.tsx` — owns 에 추가한 것으로 본다): trpc 목으로 각 쿼리를 하나씩 실패시켜 오류 상자 표시·재시도 클릭 시 실패한 쿼리 refetch 호출, 모든 쿼리 성공 + 빈 데이터면 StoreNotFound(상품·카테고리)·빈 결과(검색) 표시, 오류 중 제목이 STORE_NOT_FOUND_TITLE 이 아님.
2. **대화상자·입력칸 접근성**: StoreCartDrawer·StoreMobileMenu 에 `const sheetRef = useRef<HTMLDivElement>(null)` + `useSheetFocusTrap(open, sheetRef, onClose)`(MobileMenu 는 조건 반환 **위**에서 호출), dialog 루트에 `ref={sheetRef}` 와 `aria-label`(장바구니: "장바구니", 메뉴: "메뉴"). 훅은 열릴 때 초점을 옮기지 않으므로(useSheetFocusTrap.ts:11) 각 컴포넌트에서 열림이 true 가 되면 내부 닫기 버튼으로 `focus()`(닫기 버튼에 ref, useEffect 정리 함수 포함). StoreConsultModal.tsx:114·120 label 에 htmlFor·input 에 id(`store-consult-name`·`store-consult-phone`). StoreSearch.tsx:61-67 input 에 `aria-label="상품 검색"`. useSheetFocusTrap.ts 수정 금지.
   - 시험(storeA11y.b8b.test.ts — **렌더 시험**): 장바구니·메뉴를 열면 document.activeElement 가 내부 닫기 버튼, Esc 로 닫힘, 루트 aria-label 존재 / 상담 모달 이름·전화 input 이 label 로 찾아짐(getByLabelText) / 검색 input 이 getByLabelText("상품 검색") 로 찾아짐.
3. **noindex**: StoreSearch.tsx 와 Promo.tsx 의 렌더 결과에 `<meta name="robots" content="noindex" />` (CustomerPortal.tsx:84 방식). /product/:id·/c/:slug 에는 넣지 마라.
   - 시험(렌더): StoreSearch·Promo 를 렌더하면 `document.querySelector('meta[name="robots"][content="noindex"]')` 존재, StoreProductBody·StoreCategory 렌더 결과에는 없음.
4. **카테고리 대체 링크**: StoreHeader.tsx:28-31 대체 목록의 링크를 `/c/<한글>` 대신 `/search?q=<encodeURIComponent(이름)>` 로(정상 categories 경로는 그대로). 대체 목록 구분이 필요하면 항목에 `href` 필드를 두고 렌더부에서 `cat.href ?? \`/c/${cat.slug}\``.
   - 시험: 대체 항목 href 가 /search?q= 로 시작(순수 함수로 떼어 내 시험해도 된다 — 같은 파일 안 export).
5. **내부 용어·사실 아닌 문구 삭제**: SiteFooter.tsx:87 의 span(과 감싼 div 가 그것만 담으면 div 까지) 삭제, LegalPage.tsx:120 의 "코웨이 공식대리점 법무팀 관리" span 삭제(최종 수정 날짜 span 은 유지). 새 문구로 바꾸지 마라.
   - 시험: SiteFooter.test.tsx 에 "법정보관" 부재, LegalPage.test.tsx 에 "법무팀" 부재.
6. **"공식 파트너" → "공식대리점"**: SiteFooter.tsx:70 기본값을 "공식대리점" 으로, ko.json `footer.officialPartnerBadge` = "공식대리점", `legal.consent.marketing.body` 안 "공식 파트너 지점" → "공식대리점". 다른 7개 언어의 `footer.officialPartnerBadge` 값은 정확히 en "Official Dealer"·id "Dealer Resmi"·ja "公式代理店"·ms "Pengedar Rasmi"·th "ตัวแทนจำหน่ายอย่างเป็นทางการ"·vi "Đại lý chính thức"·zh "官方代理商", `legal.consent.marketing.body` 는 각 언어 문장 안의 '공식 파트너' 에 해당하는 말을 같은 단어로 바꾼다. 키 이름은 바꾸지 마라. ReferralBanner.tsx 는 대상 아님.
   - 시험: SiteFooter.test.tsx 에 "공식 파트너" 부재 / 8개 로케일 `footer.officialPartnerBadge` 가 위 값과 **정확히 일치**, `legal.consent.marketing.body` 에 그 언어 값이 포함되고 옛 단어(파트너·Partner·Mitra·パートナー·Rakan Kongsi·พันธมิตร·Đối tác·合作伙伴)가 없음(storeA11y.b8b.test.ts 에 두어도 된다).
7. **프로모 "약정 조건 없이" 삭제**: promoContent.ts:49-53 why 배열에서 p2 항목 제거, 8개 로케일의 `promo.why.p2` 키 제거. PromoWhy.tsx 가 개수에 의존하면 맞춘다. `promo.priceNote`(면책)는 유지.
   - 시험: promo.test.ts 에 why 키에 p2 없음, 8개 로케일에 promo.why.p2 없음.
8. **희망 시간 미선택 표시**: CustomerPortal.tsx:104-106 — `planJson?.preferredTimeUnset === true` 면 시각 대신 `t("portal.preferredTimeUnset")` 표시(ko "상담 시 담당자와 정해요", 7개 언어 같은 뜻). 플래그가 없으면 지금과 같다. 저장·타입(server/db/crmTypes.ts 의 `preferredTimeUnset?: boolean`)·재선택 시 플래그 제거는 PL-B8a(이 계약보다 먼저 main 합류) — 이 계약은 표시만. 레인 시작 시 `grep -n preferredTimeUnset customer-home/server/db/crmTypes.ts` 가 1줄 이상인지 확인하고, 0줄이면 실행하지 말고 "PL-B8a 미합류" 로 보고하고 멈춰라.
   - 시험 `CustomerPortal.preferredUnset.test.tsx`(CustomerPortal.cancellation.test.tsx 의 목 방식 복사): 플래그 true → 안내 문구·시각 문자열 없음 / 없음 → 시각 표시.

## 하지 마라 / 해도 된다
- 하지 마라: 전화번호 출처 통일(사장님 확인 항목), FAQ 문구, 서버·vercel.json·CSP·금지어 스크립트 수정(PL-B8a), useSheetFocusTrap.ts·HomeHeroSection.tsx 수정, 관리자 화면 수정.
- 해도 된다: 새 컴포넌트·시험 파일 생성, 위 owns 시험의 바뀐 문구 기대값 갱신, 로케일 키 추가·삭제.

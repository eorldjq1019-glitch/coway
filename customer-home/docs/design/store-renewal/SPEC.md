# 기능명세 v3 — 코웨이 고객 사이트 개편 · 2026-10-15

> 6단계 설계 선행 2/4. **이 문서 한 벌이 정본**(v1·v2 는 `_history/`). 코덱스 적대 검수 1차(20개)·2차(25개) 반영.
> 사장님 결정: `00_설계초안_v1.md` §0 + 10-15 추가 — 본사 자료 사용 허락(조건: 고객 화면에 **"파트너스" 단어 금지**).
> 짝 문서: PRD.md, FLOW.md, WIREFRAME.md, DESIGN_STORE.md. 충돌 시 이 문서가 우선.

## 0. 결정 요약 (D=흐름, W=화면, S=디자인, V=검수)
| 영역 | 결정 |
|---|---|
| 관리자 범위 | "고객 사이트 관리" 1개 화면, 탭 3개: 메뉴 카테고리(추가·수정·삭제·순서·보임·제품 규칙) / 배너·혜택(kind 5종) / 리뷰(**목록·미리보기·삭제만**). 제품 상세 이미지·스펙은 **스크래핑으로만** 채움(관리자 입력 칸 없음). |
| 접수 | 기존 `consultations.create` + 입력 3개 추가(intakeIntent·planJson.interestCategories·contactPreference.note 사용) + 추천 코드 fail-closed. 완료는 신청 창 안 상태(D1). |
| 추천 | `/m/:code` 유효 → 저장 + 가림 이름 띠, 무효 → **저장된 코드 삭제**(본사 귀속), 네트워크 실패 → 아무것도 안 바꿈. 마지막 유효 링크 우선(D3). |
| 가격 | 목록·정렬·SEO = `storeMinMonthly`(없으면 null → "상담 시 안내"), 상세 = `computeRentalQuote`(카드 적용가 포함), 프로모션 = 이름·내용 배지만(계산가 표시 없음), 장바구니 = `storeCart`(계산 가능한 줄만 합계 + "외 n개 상담 시 안내"). |
| 관리자 주소 | 고객 앱과 관리자 앱을 **파일 그래프 수준으로 분리**. 관리자 HTML 은 비밀 이름 `ops-f4zbc3ay.html`. 고객 쪽 모든 JS 에 비밀 문자열 0건. |
| 검색 노출 | 서버 함수가 최종 `dist/index.html` 템플릿의 머리말·JSON-LD·본문을 **교체**(추가 아님). 정상/404/장애 캐시 분리. 동적 사이트맵. |
| 금지어 | 고객이 보는 모든 문구·메타·llms.txt·JSON-LD 에 "파트너스"·"공식파트너" 0건(게이트). |
| 다국어 | 마지막 단계. 새 화면 문구는 `client/src/store/storeTexts.ts`(ko) 에만. `/:lang…` 은 그때까지 옛 화면. |
| 세부 화면 결정 | D2 가림 이름 · D4 신청 성공 시 장바구니 비움 · D5 같은 (제품·색·약정·관리) 중복 담기 막음, 수량 없음 · D7 검색 20·리뷰 12개씩 더 보기 · D9 새 카테고리 기본 숨김 · D10 하위 있는 대분류 삭제 막음 · D11 임시 리뷰는 실제로 바꿀 수 없음 · D12 가격 없는 제품 맨 뒤 · D13 접수 제한 안내 "잠시 후(최대 15분)" + 전화 · D14 장바구니 localStorage `store_cart_v1` 7일 · W1 메뉴 실패 시 제품 category 로 1단 메뉴 · W4 홈 대분류 가로 스크롤(첫 제품 thumb) · W5 PC 선택부 sticky · W6 상세 탭 앵커 · W7 상세 이미지 1200px 접힘 · W8 하단 바 [담기][제품 상담 문의][렌탈 신청] + 구매 상담은 선택부 보조 버튼(PC 동일) · W11 `/m` 띠 36px 자리 · W13 로딩은 테두리 칸 · S1 Pretendard 만 · S2 Pretendard 600·700 자체 호스팅 · S5 배너 mobileImageUrl · S6 PC 상담 칸 1440px↑, 768~1439px 동그란 버튼 2개 · 홈 ⑥ 번호 세로 목록(문구에 "파트너스" 금지 — "코웨이 공식 판매처 혜택" 류) · `--accent-orange-strong #c2410c` 글자용. |

## 1. 앱 구조
### 1-1. 고객 앱 / 관리자 앱 분리 (V10~V12, 2차 치명 3건)
- **고객**: `client/index.html` → `client/src/main.tsx` → `client/src/CustomerApp.tsx`(고객 라우터). 관리자 페이지·`AdminProtected`·`adminPath`·`ADMIN_BASE`·관리자 전용 훅을 **직접·간접 import 0**.
- **관리자**: `client/ops-f4zbc3ay.html`(원본, 고객 index.html 복제 후 manifest·hreflang·canonical·JSON-LD·고객 메타 제거, `<meta name="robots" content="noindex,nofollow">`) → `client/src/admin-main.tsx` → `client/src/AdminApp.tsx`(지금 App.tsx 의 관리자 라우트 전부, 경로는 `adminPath(...)`).
- **공용 클라이언트**: 지금 main.tsx 의 QueryClient·trpc 클라이언트·Firebase Bearer 헤더·401 처리를 `client/src/lib/createAppClient.ts` 로 옮기고 `mode: "customer" | "admin"` 인자. 관리자 모드만 Bearer 헤더·401 로그아웃 처리. 고객 모드는 지금 고객 동작 그대로.
- vite.config.ts `build.rollupOptions.input = { main: client/index.html, ops: client/ops-f4zbc3ay.html }`. 산출 `dist/public/ops-f4zbc3ay.html`(+ copy-dist 로 `dist/ops-f4zbc3ay.html`).
- vercel.json: rewrites 맨 앞에 `/ops-f4zbc3ay` 와 `/ops-f4zbc3ay/(.*)` → `/ops-f4zbc3ay.html`. headers: `/ops-f4zbc3ay(.*)`·`/ops-f4zbc3ay.html`·`/public/(.*)` 에 `X-Robots-Tag: noindex, nofollow` + `Cache-Control: no-store`. (dist/public 사본은 express serveStatic 이 쓰므로 지우지 않고 헤더로 막음.)
- 개발·express 서버(server/_core/vite.ts): `vite.middlewares` 와 serveStatic 의 SPA 대체 **앞에** `GET /ops-f4zbc3ay`, `/ops-f4zbc3ay/*` → ops HTML(개발은 transformIndexHtml). 시험 1건.
- 서비스워커: 현행 없음 — **추가 금지**. PWA manifest 는 고객 HTML 에만.
- 고객 라우트(CustomerApp): `/`·`/m/:code` → StoreHome, `/r/:token`·`/:lang/r/:token` → 옛 Home(공유 견적 복원 기능 유지), `/c/:slug`, `/product/:id`, `/benefits`·`/benefits/:tab`, `/reviews`, `/search`, `/showroom-<무작위8>`(상수 `LEGACY_SHOWROOM_PATH` in `client/src/store/legacyPath.ts`) → 옛 Home, 그 외 기존 고객 경로(`/p/:slug`, `/promo`, `/plan/:token`, `/confirm…`, `/my-consultation/:token`, `/partner/p/:token`, `/privacy`, `/terms`, `/:lang…`, `/404`) 그대로. 새 경로는 `/:lang` 보다 위.
- 숨은 옛 3D 주소(비밀 아님 — 사장님 요구는 '검색 안 되게'. 고객 번들에 경로 문자열이 있어도 됨): vercel.json headers 에 `X-Robots-Tag: noindex, nofollow`, 사이트맵·robots·llms 미기재.

## 2. 데이터와 서버 API
### 2-1. storeCategories
- 문서 `{ name(1~20), slug, parentId|null, order, visible, productCategories: string[], includeProductIds[], excludeProductIds[], createdAt, updatedAt }`. slug `^[a-z0-9]+(?:-[a-z0-9]+)*$` 2~40자, 전역 유일, **생성 뒤 변경 불가**. parentId 는 대분류만(2단까지).
- 공개 `store.categories()`: visible 만, order 정렬 트리, 칸마다 `productIds`(규칙 = productCategories 에 걸리는 공개 제품 ∪ include − exclude, 대분류 = 하위 합집합). **서버 메모리 캐시 없음**(Vercel 인스턴스마다 달라짐 — 문서 수가 적어 매번 읽음).
- 관리자(manager+, 감사 `store.category_upsert|delete|reorder`): upsert / delete(하위 있으면 PRECONDITION_FAILED) / **reorder 는 한 트랜잭션**(입력 = 같은 부모의 id 전체 순서 배열, 서버가 현재 형제 집합과 같은지 검사 후 order 0..n-1 일괄 쓰기, 다르면 CONFLICT). (캐시가 없으므로 저장 즉시 고객 앱에 반영. SEO 서버 렌더 HTML 은 CDN 600초 — 최대 10분 지연, 관리자 화면 안내 문구에 적음.)
### 2-2. storeBanners
- `{ kind: hero|benefit|recommend|video|gift, title(≤60), subtitle?(≤120), imageUrl, mobileImageUrl?, linkUrl, videoUrl?, order, visible, startAt?, endAt?, updatedAt }`. imageUrl https 또는 `/assets/` · linkUrl `/` 시작 또는 https · videoUrl 은 video 만, `https://www.youtube.com/` 또는 `https://youtu.be/` 만.
- 공개 `store.banners()`(visible·기간 안, kind 별 order, 캐시 없음) / 관리자 upsert·delete·reorder(같은 kind 안, 트랜잭션) . 이미지 업로드 = 기존 `adminAssets.upload`(assetType 에 `"store"` 추가).
### 2-3. storeReviews
- `{ productCategory, productId?, rating 1~5, authorMasked, body ≤500, imageUrl?, isSample, visible, createdAt }`.
- 공개 `store.reviews({ category?, cursor? })`: **isSample === false && visible** 만, 최신순 12개. 관리자 `list`(전부, 임시 표시) · `delete`. **작성·수정 API 없음.** 리뷰 칸은 공개 리뷰 1건 이상일 때만 보임.
### 2-4. 제품
- products 에 `detailImages?: string[]`(≤30, https), `specsTable?: {label≤40, value≤200}[]`(≤60). 스크래핑 적용 스크립트만 씀. productUpsertInput 은 이 두 필드를 **보존**(관리자 제품 저장이 지우지 않게 — 시험).
- 공개 `store.product({ id })`: published 와 같은 가공 + detailImages·specsTable·priceTable·promotions. 없거나 비공개 → NOT_FOUND.
### 2-5. 접수 (V2~V6, 2차 치명 1건)
- LeadInputSchema: `intakeIntent?: enum(consult|apply|purchase)`, `planJson.interestCategories?: string[]`(slug, ≤5). 메모는 기존 `contactPreference.note`(화면 40자). source 는 **객체** `{ ...extractLeadSource("form"), channel: "store", intent, path }`.
- 문서 저장: `server/db/autoAssign.ts` 문서 생성 객체에 intakeIntent·interestCategories 저장(note 는 기존 경로로 이미 저장되는지 확인 후 아니면 추가).
- 추천 코드 **fail-closed**: `effectiveReferralCode` 를 처음부터 undefined 로 두고 검증 성공 때만 정식 코드로 설정. 검증 예외·무효·중복 처리(`?? input.referralCode` 제거)·usage 기록·문서 저장 모두 같은 값.
- 관리자 상담 목록·상세에 버튼 종류(intakeIntent)·관심 품목·메모 표시. 보상 승인 창 purchase 라벨 "구매 상담 문의".
- 통합 시험: create → 저장 문서에 세 값 / 꺼진 코드 → 문서 referralCode null·referralUsages 0 / 검증 예외 → 같음.
### 2-6. 시드 (2차 중대)
- `scripts/seed-store-categories.mjs`·`scripts/seed-store-sample-reviews.mjs`: 기존 시드의 `assertSeedTarget`(scripts/seed-catalog-from-manifest.mjs) 재사용 — `--project` 명시, 운영은 `--allow-prod` 없으면 거부, 기본 dry-run, **결정적 문서 ID**(카테고리 = slug, 리뷰 = `sample-01..20`), create-only(이미 있으면 그 문서 건너뜀·덮어쓰기 금지), 적용 전 해당 컬렉션 JSON 백업 파일, 적용 후 재조회 건수 출력.
- 실행은 클로드가: 에뮬레이터 → 운영 dry-run → 운영 apply → 재조회(사장님 10-15 "완성되면 바로 교체" 승인 범위).

- 시드 slug(10-15 계약 ST2 확정): 대분류 water-care·air-care·body-care·sleep-care·kitchen-life, 소분류 = shared/categoryLabels.ts CATEGORY_LABELS 15개 키(의류관리기는 별칭 해소로 style 에 포함). 공개 리뷰는 visible === true 만, 복합 커서 {createdAt,id}. 서버 메모리 캐시 없음.

## 3. 추천 링크 (V5, 2차 중대)
- 저장소는 `useReferralAttribution.ts` 하나(쿠키 `cw_ref_code`·localStorage `cw_referral_code`). 이 파일에 `saveReferralCode(code)`·`clearReferralCode()` 를 노출.
- 전역 훅은 경로가 `/m/` 로 시작하면 **아무것도 하지 않는다**(경합 방지). `/m/:code` 화면이 `products.validateReferralCode` 결과로 save/clear(네트워크 실패는 그대로). `?ref`/`?rc` 는 지금처럼 전역 훅(서버가 접수 때 fail-closed 로 다시 검증).
- 띠: 가림 이름 "○○○ 매니저가 안내합니다".

## 4. 가격
- `client/src/store/storePrice.ts`: `storeMinMonthly(priceTable, channel="general"): number | null`(셀 없으면 null), `storeCardBest(product, rules)`(카드 규칙 중 최대 할인 적용 computeRentalQuote 결과 또는 null), `promotionBadges(product)`(kind 별 고정 문장 — 계산 없음).
- `client/src/store/storeCart.ts`: 줄마다 computeRentalQuote(bundleCount = 계산 가능한 줄 수), 반환 `{ lines[{…, monthly: number|null}], knownTotal, unknownCount }`. 신청 시 planJson.monthlyTotal = knownTotal(정수), 계산 불가 제품도 productIds·items 에는 포함.
- 기존 minMonthlyFee·computeCartTotals·cartQuote 는 **건드리지 않음**(옛 화면용). 새 store 코드에서 import 금지(게이트).

## 5. 화면 (상세는 WIREFRAME.md)
- 공통 틀 · 홈 ①~⑨ · 목록 `/c/:slug`(정렬 추천순·낮은순·높은순) · 상세 `/product/:id`(사진 = variants full, 선택 = 색·관리 방식·약정·카드, 탭 = 상세 설명(detailImages)·스펙(specsTable→specs→숨김)·가격표·카드 혜택) · 장바구니 서랍 · `/benefits/:tab`(promotion·card·gift) · `/reviews` · `/search`(q 2자↑, 이름·모델·카테고리 부분 일치) · `/m/:code` 띠.
- 상담 신청 창: 이름(1~20)·휴대폰·관심 품목(대분류 다중)·메모(≤40)·개인정보 동의(필수, 기존 legal 문서)·마케팅 동의(선택)·허니팟. 전화는 systemConfigs `contact` 또는 기본값(없으면 버튼 숨김). 푸터는 기존 SiteFooter(사업자 정보 기본값 있음).

## 6. 관리자 "고객 사이트 관리"
- 경로 `adminPath("/store-site")`(메뉴 href·도움말 키·QA 모두 같은 값), 메뉴 그룹 "제품·쇼룸", manager+. 탭: 메뉴 카테고리(왼쪽 트리·오른쪽 편집, 순서 위/아래 → reorder) / 배너·혜택 / 리뷰(목록·미리보기·삭제). 삭제는 ConfirmActionDialog. 도움말 SCREEN_HELP 등록. QA 시나리오: category upsert·delete·reorder, banner upsert, 공개 리뷰 임시 0건.

## 7. 검색 노출 (V13~V16, 2차 치명 1·중대 2)
- 템플릿 정본 = 빌드 최종 `dist/index.html`(build-i18n-shells 후처리까지 끝난 것). vercel.json `functions["api/seo-page.ts"].includeFiles = "dist/index.html"`. 함수는 그 파일을 읽고, 못 읽으면 함수에 내장한 최소 HTML(진입 스크립트 경로는 쓰지 않음 — 이 경우 302 로 `/?_seo=fallback` 대신 **정적 `/index.html` 내용을 fetch 해서** 그대로 반환, 실패하면 503 대신 최소 HTML + no-store). 빌드 시험: 함수 번들에 템플릿 포함 확인은 배포 뒤 응답으로.
- **교체 규칙**: `<title>`, meta description, canonical, og:*, twitter:* 는 기존 태그를 정규식으로 **치환**. 기존 `<script type="application/ld+json">` 블록은 **전부 제거 후** 새로 넣음. `#root` 안쪽은 build-i18n-shells 가 넣는 **명시 마커 `<!--store-root:start-->` … `<!--store-root:end-->` 사이만 교체**(중첩 div 를 정규식으로 파싱하지 않음 — 마커가 없으면 대체 응답). 마커 추가는 ST7 이 build-i18n-shells 에. 시험: h1 1개, JSON-LD 타입별 1개, 같은 meta 중복 0.
- 페이지별 내용: 홈(Organization·WebSite·ItemList(대분류)) / 카테고리(BreadcrumbList·ItemList) / 상세(BreadcrumbList·Product+AggregateOffer(lowPrice = storeMinMonthly, priceCurrency KRW, description 에 "월 렌탈료")·FAQPage 3문항(고정 문장 + 데이터 값)) / 혜택·리뷰(WebPage). 가격 null 이면 Offer 생략.
- 캐시: 정상 200 `public, s-maxage=600, stale-while-revalidate=3600` / 없는 제품·카테고리 404 + `s-maxage=60` / 대체 응답 200 `no-store` + captureServerError.
- vercel.json rewrites 순서: ① 관리자 ② `/sitemap.xml` → `/api/sitemap` ③ `/`, `/c/:slug`, `/product/:id`, `/benefits`, `/benefits/:tab`, `/reviews` → `/api/seo-page?path=…` ④ 기존 `/api/(.*)`, `/manus-storage/(.*)` ⑤ 언어 경로·`/promo` ⑥ `/(.*)` → `/index.html`. 함수 파일 `api/seo-page.ts`·`api/sitemap.ts`.
- 사이트맵: 홈·혜택·리뷰·보이는 카테고리·공개 제품(lastmod updatedAt) + 언어 홈 8개. robots.txt `Sitemap:` 절대 주소. llms.txt 에 사이트 구조·상담 방법·가격 안내("월 렌탈료, 조건별 상이") 추가 — "파트너스" 금지.
- JSON-LD 와 CSP: 지금 운영 홈이 inline ld+json 을 쓰고 콘솔 오류 0 — 유지. 배포 확인에 CSP 콘솔 오류 0.
- 정적 셸(build-i18n-shells ko): 새 홈 문구(h1 1개, JSON-LD 2+) — check-static-shell 유지.

## 8. 게이트·완료 조건 (V18~V20)
- 하네스(scripts/harness.mjs) 는 **조건 없이 `npm run build` 전체**를 실행(dist 가 있어도), 그 뒤 `dist/index.html` 과 `dist/public/index.html` 내용 해시가 같은지 검사. 새 게이트 이름들이 하네스 게이트 목록에 실제로 있는지 하네스 시작 때 검사(배선 누락 = FAIL).
- Express·개발 서버의 관리자 응답(라우트·직접 `.html`)에도 `X-Robots-Tag: noindex, nofollow`·`Cache-Control: no-store`.
- 새 게이트: `check-admin-path-leak`(고객 index.html 에서 도달하는 정적 import·modulepreload·동적 import 청크 재귀 + 고객 HTML 들에 비밀 문자열 0, dist 에 `admin.html` 0 — self-test 로 일부러 넣으면 FAIL) · `check-store-forbidden-words`(고객 HTML·고객 JS·storeTexts·llms.txt·SEO 함수 출력 표본에 "파트너스"·"공식파트너" 0) · `check-store-imports`(client/src/store/** 가 minMonthlyFee·computeCartTotals·cartQuote import 0).
- 확장: check-home-contrast 대상에 store CSS · check-hardcoded-money·check-null-money 대상에 `client/src/store/**` · check-public-ux 키에 `/c/<시드 slug>`·`/product/<시드 id>`·`/benefits`·`/reviews`(PC·375, 라이트) — 각 self-test.
- check-public-artifacts: `dist/**/admin.html` 금지.
- Firestore 규칙: `../firestore.rules` 29~30행 전체 거부 확인 — 새 컬렉션 match 추가 안 함, 규칙 에뮬레이터 시험에 세 컬렉션 클라이언트 읽기·쓰기 거부.
- 완료(교체 전): 하네스 exit 0 · 관리자 QA 레인 결함 0 · 미리보기에서 FLOW F1·F2·F3 끝까지(375·1280 스크린샷) · `/product/<id>` HTML 원문에 제품명·월 렌탈료 문장·Product JSON-LD 1개.
- 완료(교체 후): `/api/health` 200 · 홈 콘솔 오류 0(CSP 포함) · `/sitemap.xml` 제품 주소 · 관리자 주소 접속·로그인·`auth.me` Bearer 정상 · 옛 3D 주소 noindex 헤더 · `/m/<꺼진 코드>` 접수에 referralCode 없음.

## 9. 양쪽 정렬 (customer-home ↔ partners-recruiting)
- 새 컬렉션 3개 = customer-home 만. consultationRequests 의 새 선택 필드·products 새 필드 — 계약 전 partners 코드에서 해당 컬렉션 읽기 grep, 읽어도 추가 필드라 호환(계약 사실 절에 결과 기록).

## 10. 배치 순서 (계약 ID)
1. **ST1 접수**(V2~V6: 스키마·docData·fail-closed·관리자 표시·보상 라벨·통합 시험) — 독립.
2. **ST2 데이터**(컬렉션 3·공개/관리자 API·원자적 reorder·캐시 무효화·제품 필드 보존·시드 스크립트) — 독립(ST1 과 병렬).
3. **ST3 앱 분리**(CustomerApp/AdminApp·createAppClient·ops HTML·vite input·vercel 관리자 규칙·개발 서버) — App.tsx·main.tsx·vite.config·vercel.json 독점.
4. **ST4 화면 1**(storePrice·storeCart·공통 틀·신청 창·장바구니·추천 save/clear) — ST1·ST3 뒤.
5. **ST5 화면 2**(홈·목록·상세·혜택·리뷰·검색·`/m`, **리뷰 섹션 컴포넌트 `StoreReviewSection`(props: reviews 배열) 확정**) — ST2·ST4 뒤.
6. **ST6 관리자 화면**(고객 사이트 관리·메뉴·도움말·QA 시나리오, 리뷰 미리보기는 ST5 의 StoreReviewSection 사용) — **ST5 뒤**(직렬).
7. **ST7 검색 노출**(seo-page·sitemap·robots·llms·정적 셸·vercel rewrites) — ST3 뒤(vercel.json 직렬), ST5 뒤.
9. **SX2 자료 적용**(스크래핑 결과 → R2 업로드 → detailImages·specsTable 적용 스크립트, dry-run → apply → 재조회) — ST2 뒤.
10. **ST9 교체**(라우트 전환·옛 3D 숨은 주소·index.html 문구) .
11. **ST8 게이트**(하네스 전체 빌드·index 해시·새 게이트 3·확장·배선 검사·self-test) — **ST9·SX2 뒤 맨 마지막**.
12. 클로드: 시드 운영 적용(dry-run → apply → 재조회) → 하네스 전체 → 관리자 QA 레인 → 미리보기 F1~F3 → 배포 → 운영 확인.
- 계약마다 코덱스 적대 검수 후 디스패치.

## 추가 (10-15 ST4 계약 검수 결정)
- 전화번호가 없을 때(운영 현재): 모바일 하단 바 가운데 버튼은 숨기지 않고 **상담 신청 창**을 연다. 768~1439px 동그란 버튼은 [전화][상담](전화 없으면 [상담] 하나), 맨 위로 없음.

## 추가 (10-15 사장님 지시 — 레퍼런스 우선)
- 기준은 레퍼런스 그대로. 고급화·장식은 사장님과 상의 후에만.
- PC(768px 이상) 오른쪽 상담 칸은 항상 표시(1440 분기·동그란 버튼 폐기). 홈 ⑥ 혜택 3가지는 레퍼런스처럼 항목 목록 + 마우스 올림/누름에 따라 오른쪽 그림 교체(번호 세로 목록 결정 폐기).

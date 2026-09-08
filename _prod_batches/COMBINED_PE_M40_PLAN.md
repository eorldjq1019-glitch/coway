# 통합 실행 플랜 — P-E1~E4(파트너스 랜딩) → M40a~b(제품 사진 R2) (2026-09-04)

> **M35f가 커밋된 뒤에만 시작한다.** 시작 전 `git log --oneline -3`에 `M35f` 커밋이 있는지 확인하고, 없으면 멈추고 "M35f 미완"이라고만 보고한다.
> 순서 고정: **P-E1 → P-E2 → P-E3 → P-E4 → M40a → M40b**. 6개 배치 전부 독립 커밋. 하나가 verify를 통과하지 못하면 그 배치에서 멈추고 다음으로 넘어가지 않는다. 끝나면 멈춘다(push 금지).
> 공통: 재해석 금지, owns 밖 금지, 미커밋 변경 원복 금지(`git checkout -- .`·`stash`·`restore`), ARTIFACTS.json 수정 금지, 세컨드브레인 접근 금지. 모든 화면 작업은 **375px 모바일 기준**.
> 아래 두 원문은 그대로 이어붙인 것이다. 각 배치 시작 시 해당 절을 다시 읽는다.

---

# [1부] 파트너스 랜딩 고도화

# P-E — 파트너스 리크루팅 랜딩 고도화 (partners-recruiting, 2026-09-04 조사 기준)

> **M35가 끝난 뒤** 실행한다(같은 저장소에서 두 작업이 겹치면 커밋이 서로를 덮는다). 이 파일 경로만 agy에게 전달. 순서: **P-E1 → P-E2 → P-E3 → P-E4**. 각 배치 독립 커밋, push 금지.
> 브랜드: 파트너스는 **고객용 사이트(초록)와 별개 브랜드**로 유지한다(사장님 결정 2026-09-04). 시안 블루·ChosunGu·760px 고정폭을 바꾸지 않는다. 이 플랜은 색·폰트를 건드리지 않는다.
> 기준 문서: `partners-recruiting/PRD.md` §F1(공개 랜딩)·§N1·§N2. 이미 끝난 것(P-A~P-D: 포털 분리·계약·추천코드 검증·온보딩 퀘스트)은 다시 하지 않는다.

## 공통 규칙
- 미커밋 변경 되돌리기 금지. owns 밖 금지. 커밋은 `git add -- <owns>`. verify 전부 `&&`, exit≠0이면 커밋 금지.
- `ARTIFACTS.json` 수정 금지. 세컨드브레인 접근 금지. 하드코딩 수치 금지(PRD F1-2) — 숫자는 전부 CMS/설정값 + 기준 시점 각주.
- 각 배치 `_prod_batches/<ID>/REPORT.md` + `PROGRESS_ADMIN_2.md` 한 줄.

## 조사 사실 (2026-09-04, 클로드가 코드로 확인)
1. `client/src/pages/Home.tsx:175`, `Strength.tsx:112` 푸터: `<button>개인정보처리방침</button>`이 **핸들러 없음**, 문구 `Copyright © Coway Co.Ltd.` — 우리는 코웨이 본사가 아니라 지점 파트너 모집 사이트. 본사 저작권 표기는 오인 소지. `Apply.tsx:117-119`는 이미 `VITE_CUSTOMER_SITE_URL + /privacy|/terms` 링크를 쓴다.
2. `Strength.tsx:37` "최대 **300만원**의 활동지원금", `:38` "* 내부기준 충족시 지급" — 금액이 코드 하드코딩, 기준 시점·지급 조건 출처 없음(PRD N2 광고 규제 리스크, F1-2 위반).
3. PRD F1-8 **수입 시뮬레이터 없음**, F1-9 **안심 배지 없음**, F1-3 **후기 카드 없음**. FAQ 4개는 `Home.tsx:10-15` 하드코딩(CMS `public.content`의 `contentTypeSchema`는 `education|resource|notice|event|region|product|comparison` — faq·testimonial 타입 없음).
4. F1-6 공유: `Home.tsx:101-105` `navigator.share`에 **현재 URL 그대로** — 추천 코드(`?ref=`) 미부착, 경제적 이해관계 고지 문구 없음. `attribution.ts:22`는 `ref` 파라미터를 읽는다. `client/index.html`에 `og:image` 없음.
5. `index.css:27` `body { user-select: none }` — 고객이 전화번호·문구를 복사할 수 없다(접근성·공유 저해). 이미지: `rental-guide-logo.webp` 320KB(로고인데 4장의 사진보다 크다), merit 사진 4장 각 140~175KB.
6. `AIChatBox.tsx`는 존재하지만 어디에도 마운트되지 않음(F1-10 챗봇). LLM 비용·응대 책임이 걸려 **이 플랜에서 제외**, 카카오 채널 링크만 유지.
7. 하네스: `npm run check && npm test && npm run build`(M34c에서 `bodyLimit.test.ts` 추가됨). i18n 없음(한국어 단일, PRD 범위 내).

---

## P-E1 — 법·신뢰 정정 (N1·N2, 출시 전 필수)
1. 푸터 공용 컴포넌트 `client/src/components/SiteFooter.tsx` 신설: `개인정보처리방침`·`이용약관` 링크(`VITE_CUSTOMER_SITE_URL` 기반, Apply.tsx와 동일), 사업자 표기는 `public.config`의 `businessInfo`(companyName·bizNumber·address·csPhone) **값이 있을 때만 줄 렌더**, 저작권은 `© {companyName || "코웨이 파트너스 지점 운영"}`. "Coway Co.Ltd" 문자열 제거. Home·Strength·Apply·PartnerTools·CustomerPortal에 적용.
2. `public.config`에 `recruitingClaims: { supportMaxAmount: number|null, supportCondition: string, asOf: "YYYY-MM" }` 추가(관리자 CMS `settings`에서 편집, 없으면 null). `Strength.tsx` 4번 블록은 `supportMaxAmount`가 있을 때만 금액을 보이고 각주에 `supportCondition`과 `기준: {asOf}`를 **항상** 표기. 값 없으면 "활동지원금 제도 운영(세부 기준은 상담 시 안내)"로 대체. 하드코딩 `300만원` 삭제.
3. FAQ 중 법령·보험 문구(`Home.tsx:14` 특수형태근로종사자 산재·고용보험)는 그대로 두되 각주 "※ 관련 법령 및 코웨이 파트너스 운영 기준에 따름(기준: {asOf})" 추가.
4. `index.css` `body { user-select: none }` 제거(입력 요소 규칙도 함께 정리).
5. 테스트 `client/src/components/SiteFooter.test.tsx`(businessInfo 없으면 사업자 줄 미렌더, "Coway Co.Ltd" 부재), `client/src/pages/Strength.test.tsx`(claims null이면 "300" 문자열 부재).
**owns**: `partners-recruiting/client/src/components/SiteFooter.tsx`, `partners-recruiting/client/src/components/SiteFooter.test.tsx`, `partners-recruiting/client/src/pages/{Home,Strength,Apply,PartnerTools,CustomerPortal}.tsx`, `partners-recruiting/client/src/pages/Strength.test.tsx`, `partners-recruiting/client/src/index.css`, `partners-recruiting/server/routers.ts`, `partners-recruiting/server/db/settings*.ts`, `partners-recruiting/server/partnersSchemas.ts`, `_prod_batches/P-E1/**`
**verify**: `cd partners-recruiting && npm run check && npm test && npm run build && cd ../customer-home && node scripts/check-artifacts.mjs P-E1`

## 디자인 레퍼런스 (사장님 제공 2026-09-04): `C:/Users/cs376/Downloads/DESIGN.md`(Portrait 스타일 가이드) + `렌탈.mp4`(같은 사이트 녹화)
- **가져오는 것(형식·질감)**: ① "지갑 카드" 모티프 — 큼직한 잔액 숫자(`$4,950.80` 식) 위에 이번 달 증가분 배지(`+$18 this month`), 아래에 항목별 내역 리스트, 옆에 달마다 쌓이는 초록 막대 그래프. ② 색은 표면 워시로만(민트·스카이·피치 파스텔), 텍스트·선은 진한 잉크 1색. ③ 그림자는 8% 이하 다층(6겹 3% 등), 카드 24px·버튼 28px 라운드, 칩 9999px. ④ 헤드라인 1개 단어에만 강조(이탤릭+색). ⑤ 페이지는 흰 캔버스 하나, 섹션 배경 띠 없음, 80px 간격. ⑥ **토큰 문서 형식**: 색·타입·간격·라운드·그림자·Do/Don't·컴포넌트 프롬프트 표 — 이 형식으로 `partners-recruiting/DESIGN.md`를 P-E2 산출물에 포함한다.
- **가져오지 않는 것**: 네이비 잉크·레인보우 그라데이션·Switzer/Basier 폰트. 파트너스 브랜드(시안 `#26a9e0`, ChosunGu)는 유지. 레인보우 자리에는 **시안 단색 1.5px 아웃라인** 1곳(CTA)만.

## P-E2 — 수입 시뮬레이터 "지갑 카드" + 안심 배지 (F1-8·F1-9, 전환 핵심)
1. `public.config`에 `commission: { perUnitKrw: number|null, byCategory?: { [category: string]: number }, withholdingRate: 0.033, asOf: "YYYY-MM" }` 추가(CMS 편집). `shared/referralPayout.ts` 신설: `computePayout(items: {category, units}[], rates)` → `{ gross, withholding, net, lines: {category, units, amount}[] }`(정수 곱셈 후 `Math.floor`, customer-home `computeReferralPayout`와 같은 산식). 테스트 `shared/referralPayout.test.ts`(0건·10건·카테고리 혼합·반올림·rate null → null).
2. `client/src/components/IncomeSimulator.tsx` — **지갑 카드 구성(렌탈.mp4 참조)**:
   - 상단: 눈썹 라벨 "이번 달 예상 수입" → 큰 잔액 숫자(`net`, 카운트업, `framer-motion` 사용, 새 패키지 금지) → 배지 `+{증가분} 이번 달`(슬라이더를 올릴 때 직전 값과 차이).
   - 중단: 제품군별 스텝퍼(정수기·공기청정기·비데·매트리스·연수기, 0~10대) — 각 행에 `{units}대 × {단가}` = 금액. `byCategory` 없으면 `perUnitKrw` 단일 단가로 모든 행 계산.
   - 하단: 12개월 누적 막대 그래프(월 net × n, CSS만으로, 라이브러리 금지), 마지막 막대 위에 `12개월 누적 {금액}`.
   - 카드 스타일: 흰 표면, 24px 라운드, 1px 헤어라인 + 다층 그림자(각 3% 이하), 잔액 영역은 민트 워시(`#d7ffe2` 계열을 시안 브랜드에 맞춰 `#e6f7fd` 스카이 워시로 치환), 텍스트는 `#151515` 단색.
   - `perUnitKrw`·`byCategory` 둘 다 없으면 컴포넌트 자체를 렌더하지 않음. 고정 각주(PRD 원문 그대로): "※ 본 시뮬레이션은 기본 수수료 기준 예시이며, 실제 지급액은 제품군, 렌탈 약정 조건 및 원천징수(3.3%)에 따라 달라질 수 있습니다." + `기준: {asOf}`. CTA `이 예상 수입으로 파트너스 시작하기`(시안 1.5px 아웃라인 필 버튼, 28px) → `/apply` (track `simulator_cta_click`, lines 포함).
   - `partners-recruiting/DESIGN.md` 작성: DESIGN.md(Portrait) 형식을 그대로 따르되 값은 파트너스 실제 토큰(시안·ChosunGu·760px·라운드 4단·그림자 3단·Do/Don't·컴포넌트 프롬프트 5개). 이후 P-E3·E4는 이 문서를 기준으로 한다.
3. `client/src/components/AssuranceBadges.tsx`: 3배지 `회사 통보 없음(3.3% 사업소득)` `4대보험 영향 없음` `자유로운 활동` + 각 배지 클릭 시 FAQ 해당 항목으로 스크롤. FAQ 카테고리에 `직장인` 추가, 질문 3개 추가(PRD F1-9). FAQ 데이터는 P-E3에서 CMS로 옮기므로 이 배치에서는 `Home.tsx` 배열에 추가만.
4. `Home.tsx` 배치: 프로세스 섹션 다음에 시뮬레이터, 그 아래 배지.
5. 테스트 `client/src/components/IncomeSimulator.test.tsx`(perUnit null → null 렌더, 5건 net 값 = computePayout 결과 문자열 포함, 각주 문구 존재).
**owns**: `partners-recruiting/shared/referralPayout.ts`, `partners-recruiting/shared/referralPayout.test.ts`, `partners-recruiting/client/src/components/{IncomeSimulator,AssuranceBadges}.tsx`, `partners-recruiting/client/src/components/IncomeSimulator.test.tsx`, `partners-recruiting/client/src/pages/Home.tsx`, `partners-recruiting/client/src/index.css`, `partners-recruiting/server/routers.ts`, `partners-recruiting/server/db/settings*.ts`, `partners-recruiting/server/partnersSchemas.ts`, `_prod_batches/P-E2/**`
**verify**: `cd partners-recruiting && npm run check && npm test && npm run build && cd ../customer-home && node scripts/check-artifacts.mjs P-E2`

## P-E3 — FAQ·후기 CMS화 + 공유 고지 (F1-3·F1-6)
1. `contentTypeSchema`에 `faq`·`testimonial` 추가. `listContent`가 그대로 서빙. FAQ 항목 필드 `{ category, question, answer, order }`, 후기 `{ name(가명 허용), role, quote, asOf, consentRecordedAt }` — **후기는 `consentRecordedAt`이 없으면 공개 API에서 제외**(광고성 후기 동의 근거, N1).
2. `Home.tsx` FAQ를 `public.content({type:"faq"})`로, 비었으면 기존 하드코딩 배열 폴백(폴백은 `client/src/data/faqFallback.ts`로 분리). 후기 섹션 `TestimonialCards.tsx`: 데이터 0건이면 섹션 자체 미렌더(가짜 후기 금지).
3. 공유(F1-6): `share()`가 URL에 `?ref=<현재 attribution.referralCode>`를 부착(없으면 미부착), 공유 텍스트 끝에 고지 "※ 본 링크를 통한 파트너스 가입 시 추천인에게 수수료가 발생할 수 있습니다." 클립보드 폴백도 동일 텍스트. `client/index.html`에 `og:image`(1200×630, `client/public/og-partners.png` — 기존 merit 사진 중 1장을 리사이즈해 생성, 새 에셋 제작 금지) + `twitter:card`.
4. 관리자 편집 화면: 기존 콘텐츠 관리 UI(customer-home 관리자에 파트너 콘텐츠 편집이 있으면 그곳, 없으면 partners 관리 라우터)에서 `faq`·`testimonial` 타입이 목록·생성·수정 가능해야 한다. 어디에 있는지 먼저 grep으로 확인해 REPORT에 경로를 적는다.
5. 테스트 `client/src/lib/share.test.ts`(ref 부착·고지 포함), `server/content.test.ts`(consent 없는 testimonial 공개 제외).
**owns**: `partners-recruiting/server/partnersSchemas.ts`, `partners-recruiting/server/db/content*.ts`, `partners-recruiting/server/routers.ts`, `partners-recruiting/server/content.test.ts`, `partners-recruiting/client/src/pages/Home.tsx`, `partners-recruiting/client/src/data/faqFallback.ts`, `partners-recruiting/client/src/components/TestimonialCards.tsx`, `partners-recruiting/client/src/lib/share.ts`, `partners-recruiting/client/src/lib/share.test.ts`, `partners-recruiting/client/index.html`, `partners-recruiting/client/public/og-partners.png`, `customer-home/client/src/pages/Admin*Partner*.tsx`(편집 UI가 거기 있을 때만), `_prod_batches/P-E3/**`
**verify**: `cd partners-recruiting && npm run check && npm test && npm run build && cd ../customer-home && node scripts/check-artifacts.mjs P-E3`

## P-E4 — 성능·접근성 마감
1. `rental-guide-logo.webp` 320KB → 로고 표시 높이 24px이므로 2x(48px 높이) webp로 재생성(≤10KB). merit 사진 4장은 760px 폭 webp로 변환(각 ≤60KB), `<img>`에 `width/height` 속성과 `srcset` 없이 단일 소스 유지(고정폭 사이트).
2. hero 첫 슬라이드 이미지 `loading="eager" fetchpriority="high"`, 나머지 lazy. `prefers-reduced-motion`은 Strength에 이미 있음 → 시뮬레이터 카운트업에도 적용.
3. 접근성: 탭 nav `aria-current`, FAQ 아코디언 키보드(Enter/Space) 확인, 하단 고정 CTA `safe-area-inset-bottom`(PRD F1-5) 확인 후 없으면 추가, 포커스 링 제거된 곳 복원.
4. `scripts/check-assets.mjs`(partners): `client/public/**` 이미지 중 200KB 초과 파일이 있으면 exit 1 → `npm test` 앞에 `npm run check:assets`로 연결(package.json scripts).
**owns**: `partners-recruiting/client/public/**`, `partners-recruiting/client/src/components/HomeHeroSwiper.tsx`, `partners-recruiting/client/src/pages/{Home,Strength}.tsx`, `partners-recruiting/client/src/index.css`, `partners-recruiting/scripts/check-assets.mjs`, `partners-recruiting/package.json`, `_prod_batches/P-E4/**`
**verify**: `cd partners-recruiting && node scripts/check-assets.mjs && npm run check && npm test && npm run build && cd ../customer-home && node scripts/check-artifacts.mjs P-E4`

## 완료 후
`PROGRESS_ADMIN_2.md` 4줄, REPORT 4개, push 금지. 클로드 검수: 375px 스크린샷(홈·특장점·신청), 시뮬레이터 값 = `computePayout` 대조, 공유 텍스트 실측, Lighthouse 모바일 성능 점수 REPORT 대조.


---

# [2부] 제품 사진 R2 정리 + 랜덤 노출

# M40 — 제품 사진 R2 정리 + 랜덤 노출 (customer-home, 2026-09-04)

> 실행 순서: **M35f → P-E1~E4 → M40a → M40b**(같은 저장소, 동시 실행 금지). 이 파일 경로만 agy에게 전달. 재해석 금지, 배치별 독립 커밋, push 금지, ARTIFACTS.json 수정 금지, 미커밋 변경 원복 금지.
> 사장님 지시: "제품 사진은 종류별로 다 있으니 **랜덤으로** 나오게, 그리고 **R2에 넣어서 정리**".

## 원본 사진 (클로드 조사)
- 폴더: `C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/제품 총정리`
- PNG **469장**(750×750, 장당 60~120KB, 총 70MB) + 메타 JSON 6개. 카테고리 폴더 15개: 정수기 104·공기청정기 68·매트리스 42·안마의자 27·비데 20·안마베드_의료기기 16·전기레인지_인덕션 13·제습기 11·음식물처리기 6·가습기 5·연수기 5·일체형_원바디 5·의류청정기 2·에어컨 1·**프레임 144**(BEREX 침대 프레임, 18개 제품).
- 구조: `<카테고리>/<하위형(선택, 예: 정수기/스탠드형)>/<제품명>/<색상명>_<모델코드>.png`. 예: `정수기/스탠드형/아이스 스탠드 3.0/페블 그레이_CHPI-5820L_GR.png`.
- 메타: `coway_<군>_metadata.json`(`prdno, product_name, raw_category, big_category, folder_name, variants[{color_code, color_name, model_code, img_url}]`), 카테고리별 `classification_summary.json`(`name, code, folder, image_count, colors`). → **모델코드·색상명으로 우리 `Variant`(`colorName`, `productImage`)와 매칭 가능**.
- 현재 코드: 제품 이미지는 `Variant.productImage`(문자열 URL) 1장 + `sceneImages`(주거별 합성 이미지). 정적 서빙은 `/manus-storage/*` → 로컬 public 우선, 없으면 **forge presign 프록시**(`server/_core/storageProxy.ts:33-56`). R2 자격증명(`R2_ACCOUNT_ID/ACCESS_KEY_ID/SECRET_ACCESS_KEY/BUCKET_NAME/PUBLIC_URL`)은 env에 있고 `@aws-sdk/client-s3`·`sharp`가 이미 의존성에 있으나 **R2에 직접 쓰는 코드는 없다**. 카테고리 매핑은 `shared/applianceCategoryMap.json`(8개 appliance: purifier·air·bidet·softener·mattress·style·induction·massage).

---

## M40a — R2 업로드 스크립트 + 이미지 매니페스트
1. `scripts/r2-upload-products.mjs` (기본 **dry-run**, `--apply`로 실제 업로드):
   - 입력 폴더는 인자(`--src "<경로>"`), 위 폴더가 기본값. 재귀로 PNG를 읽어 폴더 구조에서 `category / subtype / product / colorName / modelCode`를 파싱(파일명 `색상명_모델코드.png`, 모델코드는 마지막 `_` 뒤 토큰이 색상 약어(`GR|WT|SL|BG|BK|…`)면 그 앞까지). 파싱 실패 파일은 `MANIFEST_ERRORS.txt`에 기록하고 건너뛴다(추측 금지).
   - `sharp`로 **webp 2종** 생성: `full`(750px, q80)·`thumb`(320px, q75). 배경 투명 유지.
   - R2 키: `products/<categorySlug>/<productSlug>/<modelCode>_<colorSlug>.<size>.webp`. slug는 한글 유지 금지 → `shared/productImageSlug.ts` `toSlug()`(NFC 정규화 후 한글은 그대로 두지 말고 **모델코드 우선**, 제품명은 로마자 변환 없이 `encodeURIComponent` 회피용으로 `p-<sha1(제품명) 앞 8자>` 사용). 카테고리 slug는 `applianceCategoryMap.json`의 appliance 키를 쓰고, 맵에 없는 카테고리(가습기·제습기·에어컨·음식물처리기·일체형_원바디·안마베드_의료기기·프레임)는 **맵에 추가**(`humidifier, dehumidifier, aircon, food-waste, onebody, massage-bed, bed-frame`).
   - 업로드는 `@aws-sdk/client-s3` `PutObject`(endpoint `https://<R2_ACCOUNT_ID>.r2.cloudflarestorage.com`), `Cache-Control: public, max-age=31536000, immutable`, `ContentType: image/webp`. 이미 같은 키에 같은 sha1 메타(`x-amz-meta-sha1`)가 있으면 스킵(재실행 멱등).
   - 산출: `shared/productImageManifest.json` = `{ generatedAt, baseUrl: "<R2_PUBLIC_URL>", categories: { <appliance>: { products: [{ name, subtype, modelCodes: [..], images: [{ modelCode, colorName, colorCode?, full, thumb }] }] } } }`. URL은 baseUrl 기준 상대 키만 저장(도메인 바뀌어도 매니페스트 유지).
   - 메타 JSON(`coway_*_metadata.json`)이 있으면 `prdno`·`color_code`를 매니페스트에 병합(모델코드 일치 기준). 불일치는 `MANIFEST_ERRORS.txt`.
   - dry-run 출력: 카테고리별 파일 수·업로드 예정 키 수·에러 수 표. **REPORT에 dry-run 전문 + `--apply` 전문**(업로드 건수, 스킵 건수, 총 바이트).
2. 서빙: `R2_PUBLIC_URL`이 있으면 `products/*` 키는 **프록시 없이 공개 URL 직접 사용**. `client/src/lib/productImageUrl.ts` `imageUrl(key, size)` = `${VITE_R2_PUBLIC_URL}/${key}`(클라이언트 env `VITE_R2_PUBLIC_URL` 추가, `.env.example`). 공개 URL이 없으면 `/manus-storage/<key>`로 폴백(기존 프록시).
3. 테스트: `scripts/r2-upload-products.test.mjs`(node:test) — 파일명 파서 8케이스(색상 약어 유무·공백·괄호·`_V2/WT` 같은 슬래시), slug 안정성(같은 입력 → 같은 키), 매니페스트 스키마 검증(zod `shared/productImageManifest.schema.ts`).
4. `scripts/check-product-images.mjs`(기존)를 확장: 매니페스트의 모든 `full` 키에 대해 `HEAD` 요청 200 확인(`--remote` 옵션, 네트워크 불가 시 SKIP 표시). 하네스 게이트로 넣지 않는다(외부 네트워크 의존).
**owns**: `customer-home/scripts/r2-upload-products.mjs`, `customer-home/scripts/r2-upload-products.test.mjs`, `customer-home/scripts/check-product-images.mjs`, `customer-home/shared/{productImageSlug,productImageManifest.schema}.ts`, `customer-home/shared/productImageManifest.json`, `customer-home/shared/applianceCategoryMap.json`, `customer-home/client/src/lib/productImageUrl.ts`, `customer-home/.env.example`, `_prod_batches/M40a/**`
**verify**: `cd customer-home && node --test scripts/r2-upload-products.test.mjs && node scripts/r2-upload-products.mjs --src "C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/제품 총정리" && npm run check && node scripts/check-artifacts.mjs M40a && npm run harness`
**env 로딩 주의(2026-09-04 확인)**: R2 키 5개는 `customer-home/.env`가 아니라 **`customer-home/.env.local`**에 있다. 서버는 `dotenv/config`(`server/_core/index.ts:10`)라 `.env`만 읽고, Vite만 `.env.local`을 읽는다. 따라서 스크립트는 `dotenv.config({ path: ".env" })` 뒤에 `dotenv.config({ path: ".env.local", override: true })`를 **둘 다** 호출한다(키를 옮기거나 복사하지 않는다). 새 변수 `VITE_R2_PUBLIC_URL`은 `.env.local`에 사장님이 추가(값 = `R2_PUBLIC_URL`과 동일).
(`--apply`는 verify가 아니라 **할 일**이다. `.env`+`.env.local` 로딩 후에도 R2 키 4개가 없으면 `--apply`는 변수명을 찍고 exit 1 — 그 경우 REPORT에 "R2 자격증명 없음, dry-run만 완료"라고 적고 멈춘다. 추측으로 채우지 않는다.)

## M40b — 랜덤 노출 + 관리자 이미지 라이브러리 + 자동 매칭
1. `client/src/lib/randomProductImage.ts`: `pickProductImage(appliance, opts)` — 매니페스트에서 해당 카테고리 이미지 풀을 만들고 **세션 시드**(sessionStorage `coway.imgSeed`, 없으면 생성)로 결정적 선택. 같은 방문 중에는 같은 그림, 다음 방문엔 다른 그림. `opts.exclude`(이미 화면에 있는 키) 지원, `opts.preferColor`(선택한 색상명이 있으면 그 색 우선). 풀이 비면 `null`.
2. 적용 위치(전수, 이 외는 건드리지 않음):
   - 주거 선택 카드·쇼룸 하단 가전 바·카테고리 칩의 **대표 썸네일**: 카테고리 랜덤(`thumb`).
   - 제품 카드/상세에서 `Variant.productImage`가 비었거나 404 폴백 필요할 때: 그 제품의 모델코드로 매니페스트 매칭 → 있으면 해당 색상, 없으면 카테고리 랜덤(`full`). 기존 4단계 대체 체인(`resolveProductSceneImage`)의 **마지막 단계**로 붙인다(앞 단계 우선순위 변경 금지).
   - 빈 카탈로그 안내(`EmptyCatalogNotice`)의 장식 이미지: 카테고리 랜덤 3장.
   - `<img>`에는 `width/height`·`loading="lazy"`·`alt="{제품명} {색상}"`.
3. 관리자 제품 폼(`AdminProductImageUpload.tsx` 옆): **"이미지 라이브러리에서 선택"** 버튼 → 매니페스트를 카테고리·제품·색상으로 탐색해 `productImage`에 키를 넣는 피커(`AdminProductImagePicker.tsx`, 200줄 이하). 업로드 중복을 줄이는 목적.
4. `products.autoMatchImages`(presidentProcedure, 감사로그): 모든 상품의 variants를 순회해 `productImage`가 비었고 매니페스트에 모델코드(또는 제품명+색상명) 일치가 있으면 채운다. **dry-run 기본**, `{ matched, ambiguous, unmatched }` 리스트 반환, `apply: true`일 때만 저장. 관리자 화면 버튼 + 결과 표.
5. 테스트: `client/src/lib/randomProductImage.test.ts`(같은 시드 → 같은 결과, 다른 시드 → 분포가 1개 값에 고정되지 않음(100회 중 ≥2종), exclude 존중, 빈 풀 null), `server/products.autoMatch.test.ts`(모델코드 일치·모호(2개)·불일치 분류, dry-run이 저장 안 함).
**owns**: `customer-home/client/src/lib/{randomProductImage,randomProductImage.test}.ts`, `customer-home/client/src/components/home/1an/{HousingSelectionScreen,ShowroomBottomApplianceBar,EmptyCatalogNotice,realsceneTypes}.tsx`(realsceneTypes는 .ts), `customer-home/client/src/components/admin/{AdminProductImageUpload,AdminProductImagePicker,AdminProductForm}.tsx`, `customer-home/server/routers/products.ts`, `customer-home/server/db/catalogMutations.ts`, `customer-home/server/products.autoMatch.test.ts`, `customer-home/client/src/locales/*.json`, `_prod_batches/M40b/**`
**verify**: `cd customer-home && npm run check && npx vitest run && npm run build && node scripts/check-artifacts.mjs M40b && npm run harness`

## 완료 후
`PROGRESS_ADMIN_2.md` 2줄, REPORT 2개, push 금지. 클로드 검수: R2 콘솔 객체 수 = 매니페스트 이미지 수 × 2(full·thumb), 375px 스크린샷에서 새로고침 2회 간 썸네일이 바뀌는지(세션 시드는 탭 닫고 열어야 바뀜), 관리자 자동 매칭 dry-run 결과의 `ambiguous` 목록 확인.

## 모바일 기준 (사장님 확인 2026-09-04: 모바일로 본다)
- 모든 노출 위치는 **375px 폭 기준**으로 만든다. 카테고리 썸네일은 `thumb`(320px)만 쓰고 `full`(750px)은 제품 상세·확대에서만. 화면에 동시에 뜨는 이미지가 8장을 넘으면 뒤쪽은 `loading="lazy"`.
- 랜덤 썸네일이 바뀌어도 카드 높이가 흔들리지 않게 `aspect-ratio: 1/1` + `object-fit: contain` 고정(사진이 전부 750×750 정방형이라 잘림 없음).
- 검수는 클로드가 375px 스크린샷으로 한다: 주거 선택·하단 가전 바·빈 카탈로그·제품 상세 4화면, 새 탭에서 다시 열었을 때 썸네일이 바뀌는지.


---

## 전체 완료 후 보고
`PROGRESS_ADMIN_2.md`에 P-E1~E4·M40a·M40b 6줄, REPORT 6개. 마지막에 `git log --oneline -8` 출력과 `npm run harness`(customer-home) 마지막 6줄, `npm test`(partners-recruiting) 마지막 3줄을 붙인다. push 금지.

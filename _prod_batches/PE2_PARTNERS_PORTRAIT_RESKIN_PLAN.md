---
intent: 사장님이 2026-09-04 제공한 Portrait 스타일 가이드(`C:/Users/cs376/Downloads/DESIGN.md` + `렌탈.mp4`)로 파트너스 모집 사이트의 껍데기 전체(색·폰트·레이아웃·컴포넌트)를 재설계한다. P-E1~E4는 콘텐츠만 바꿨고 시안 블루 껍데기는 그대로였다(클로드 오독 정정)
risk: medium
owns:
  - partners-recruiting/client/src/index.css
  - partners-recruiting/client/src/quality.css
  - partners-recruiting/client/src/tokens.portrait.css
  - partners-recruiting/client/index.html
  - partners-recruiting/client/public/fonts/**
  - partners-recruiting/scripts/copy-fonts.mjs
  - partners-recruiting/scripts/copy-shared.mjs
  - partners-recruiting/shared/productImageManifest.json
  - partners-recruiting/shared/categoryLabels.ts
  - partners-recruiting/shared/commissionDefaults.ts
  - partners-recruiting/server/db/settingsConfig.ts
  - partners-recruiting/client/src/lib/randomProductImage.ts
  - partners-recruiting/client/src/lib/randomProductImage.test.ts
  - partners-recruiting/client/src/App.tsx
  - partners-recruiting/client/src/components/{SiteHeader,SiteFooter,HeroCollage,WalletCard,ConsultBar,RainbowWord,HomeHeroSwiper,IncomeSimulator,AssuranceBadges,TestimonialCards,TextSizeControl,PageTransition,LoadingSkeleton,PrivacyConsentDialog}.tsx
  - partners-recruiting/client/src/components/*.test.tsx
  - partners-recruiting/client/src/pages/{Home,Strength,Apply,ApplyComplete,CampaignLanding,LeadSurvey,NotFound,PartnerTools}.tsx
  - partners-recruiting/client/src/pages/*.test.tsx
  - partners-recruiting/client/src/styles.portrait.test.ts
  - partners-recruiting/package.json
  - partners-recruiting/package-lock.json
  - partners-recruiting/DESIGN.md
  - _prod_batches/PE2a/**
  - _prod_batches/PE2b/**
  - _prod_batches/PE2c/**
verify: cd partners-recruiting && npm run check && npm test && npm run build && cd ../customer-home && node scripts/check-artifacts.mjs PE2a && node scripts/check-artifacts.mjs PE2b && node scripts/check-artifacts.mjs PE2c
attempt: 1
prior_failure:
  - P-E 플랜이 DESIGN.md에서 "지갑 카드"만 가져오고 네이비 잉크·레인보우·폰트를 "가져오지 않는 것"으로 명시해 껍데기가 바뀌지 않았다(클로드가 사장님 의도를 오독). 이번엔 DESIGN.md를 전면 적용한다
open:
  - none
---

# PE2 — 파트너스 사이트 Portrait 껍데기 전면 재설계 (2026-09-05, **M50 커밋 이후** 실행)

## 공통 규칙
- 재해석 금지. 미커밋 변경 원복 금지. **push 금지.** 세컨드브레인(`second-brain`) 접근 금지.
- **선행 조건**: M50 커밋이 존재해야 한다(`git log --oneline -20 | grep M50`). 없으면 중단·보고. M50이 `partners-recruiting/client/src/pages/{Home,Strength}.tsx`·`SiteFooter.tsx`·`index.html`을 먼저 고치므로 순서가 바뀌면 충돌한다.
- 기준 화면 **375px**(iPhone safe-area 포함). 데스크톱은 1200px 컨테이너. 760px 고정폭은 폐기한다.
- 기능·문구·라우트·tRPC 호출·`track()` 이벤트·테스트 대상 동작은 **전부 그대로**. 바꾸는 것은 스타일·마크업 구조·폰트만. 텍스트 하드코딩 신설 금지(기존 문구 이동만 허용).
- 배치별 독립 커밋(`PE2a: …`, `PE2b: …`, `PE2c: …`). 각 REPORT는 명령 출력 원문 + 375px·1200px 스크린샷 파일명.
- **금지·허용 짝**: 새 npm 의존성 금지 — **단, 폰트 패키지 `pretendard`와 `@fontsource/plus-jakarta-sans` 2개는 허용**(웹에서 파일 다운로드 금지, 이 두 npm 패키지에서 woff2를 `client/public/fonts/`로 복사). 새 색상 금지 — **단, DESIGN.md 토큰 표의 색은 전부 허용**. 이미지 신규 생성·스톡 사진 금지 — **단, `client/public/manus-storage/*.webp` 기존 4장과 `og-partners.png`는 콜라주에 재사용 허용**.

## 사실(클로드 확인)
- `partners-recruiting/client/src/index.css:13-30` `@theme inline` 토큰: `--font-sans: ChosunGu`, `--color-primary: #26a9e0`, 배경 `#eeeeee`, `--radius: .25rem`. `.coway-page` 760px 고정(`index.css:32`), `.consult-bar`·`.to-top`가 `calc((100vw - 760px)/2)`로 위치(`:175-176`). `#26a9e0`류 하드코딩 9곳.
- `client/index.html:14-16` Google Fonts(Noto Sans KR) 로드 — `vercel.json:30` CSP `font-src 'self' data:`·`style-src 'self' 'unsafe-inline'`이라 외부 폰트 CSS는 강제 전환 시 깨진다 → 셀프호스팅으로 바꾼다.
- 히어로는 `HomeHeroSwiper.tsx`(tRPC `public.heroSlides` + config 폴백, 이미지 4장 `manus-storage/coway-merit-*.webp`). `Home.tsx:110-157`에서 `IncomeSimulator`·`AssuranceBadges`·`TestimonialCards` 사용. 하단 고정 CTA `.consult-bar`는 `Home.tsx:187`·`Strength.tsx:135`.
- 의존성에 `framer-motion`·`lucide-react`·Radix·Tailwind v4(`@tailwindcss/vite`) 있음. 라우트 9개(`App.tsx:34-43`).
- DESIGN.md 원문: `C:/Users/cs376/Downloads/DESIGN.md`(29.6KB). agy는 이 파일을 **읽기만** 한다. 참고 영상 `C:/Users/cs376/Downloads/렌탈.mp4`는 사람 참고용(agy는 열지 않는다).

## 디자인 결정(클로드 확정 — 고르지 말고 이대로)
1. **캔버스** 순백 `#ffffff`. 회색 `#eeeeee` 바탕·760px 카드 프레임 폐기. 섹션 배경 띠 없음, 섹션 간격 80px(375px에서는 56px).
2. **잉크 1색** `#08304c`(Portrait Ink)가 텍스트·헤딩·아웃라인·아이콘 전부. 본문은 `#2c2c2c`(파스텔 위에서만). 보조 `#797979`. 헤어라인 `oklab(0 0 0 / 0.06) 0 0 0 1px`. 시안 `#26a9e0`·`#22a9df`·`#1ca6de`·`#28abe0` 등 **파랑 계열 전부 제거**.
3. **레인보우** `linear-gradient(90deg,#26c0ff,#e600c2 20%,#ff4940 40%,#ffa130 60%,#ffc837 80%,#00cc3d)`는 **정확히 3용도**: ① 주 CTA 1.5px 아웃라인(화면당 1개) ② 히어로 헤드라인의 이탤릭 단어 1개 텍스트 필 ③ 내비 워드마크 옆 10px 정사각 마크. 그 외 사용 금지(테스트로 고정).
4. **버튼**: 채운 컬러 버튼 금지. 주 CTA = 투명 배경 + 레인보우 1.5px 아웃라인 필(28px; `border: 1.5px solid transparent; background: linear-gradient(#fff,#fff) padding-box, var(--gradient-rainbow-spectrum) border-box`). 보조 = 고스트 텍스트(잉크). 파스텔 칩은 `#d7ffe2`·`#e8f1ff`·`#ffebd6` 워시 배경 + 10~11px 600(라틴 대문자 자간 0.14em, 한글 자간 0.06em).
5. **라운드** 카드 24 / 버튼·내비 28 / 입력 16 / 칩 9999. **그림자** DESIGN.md `--shadow-md`(6층 3%)·`--shadow-subtle`(헤어라인+6층)·`--shadow-subtle-3`(강조 카드)만. 8% 초과 단일 그림자 금지.
6. **폰트**(Switzer·Basier Circle은 상용 → 대체 확정): UI·본문 = **Pretendard Variable**(npm `pretendard`, `PretendardVariable.woff2` 1파일, 400~700). 디스플레이(31px 이상) = Pretendard 700에 **Plus Jakarta Sans 600**(npm `@fontsource/plus-jakarta-sans`, latin woff2)을 `unicode-range: U+0000-00FF`로 라틴·숫자에만 얹는다(한글 디스플레이는 Pretendard). 자간은 한글 특성상 DESIGN.md의 절반 — display -0.03em, heading -0.025em, heading-sm -0.015em, body 0. ChosunGu `@font-face`·`/fonts/ChosunGu/**`·Google Fonts `<link>` 제거. `font-display: swap`, `<link rel="preload" as="font">` 2개.
7. **타입 스케일**(clamp): display 375px 40px / ≥768px 56px / ≥1200px 76px, heading 28/36/44, heading-sm 24/28/31, body 16/1.5, body-lg 18/1.45, caption 10~11.
8. **플로팅 필 내비**(`SiteHeader.tsx` 신설, 기존 `.coway-header/.coway-topbar/.coway-tabs` 대체): 상단 12px 띄운 흰 필 56px, 28px 라운드, `--shadow-md`. 왼쪽 [레인보우 10px 마크 + 워드마크(M50이 넣은 로고 이미지가 있으면 그 이미지, 없으면 "코웨이 파트너스" 텍스트)], 가운데 탭 칩 2개("파트너스란"·"특장점" — 현재 라우트는 `#e8f1ff` 워시 + 잉크 텍스트, `aria-current="page"`), 오른쪽 `TextSizeControl` + 고스트 "신청하기". 375px: 워드마크 + 탭 칩 2개 + 신청 고스트만, 글자 크기 컨트롤은 푸터 위로 이동.
9. **히어로 = 렌탈.mp4 0~6초 그대로**(`HeroCollage.tsx` 신설; `HomeHeroSwiper.tsx`는 **삭제 금지**, `CampaignLanding`이 쓰면 유지): 헤드라인 뒤에 파스텔 워시 라디얼(라벤더 `rgba(142,81,255,.12)` + 스카이 `rgba(38,192,255,.10)` + 피치 `rgba(255,161,48,.10)` 3점, 여기 한 번만). 중앙 스택 — 눈썹 칩(`#e8f1ff`, 기존 슬라이드 eyebrow 문구) → display 헤드라인 2줄(첫 슬라이드 제목, **이탤릭 레인보우 단어 1개** = 마지막 명사, `RainbowWord.tsx`) → 18px 서브텍스트(기존 `hero-slide-stat` 첫 문구) → 주 CTA "파트너스 신청하기"(레인보우 아웃라인, `/apply`, 기존 `track` 그대로) → 고스트 "이미 파트너인가요? 포털 →"(기존 포털 링크). **사진 카드는 헤드라인 주변 가장자리에 흩어진다 — 모바일도 마찬가지**: 375px에서 4장을 좌상(-8도, 30% 뷰포트 밖으로 잘림)·우상(+6도)·좌중(-4도)·우하(+5도)에 absolute 배치, 폭 96~128px, 24px 라운드, 1px 헤어라인, 그림자 없음, 헤드라인과 겹치지 않게 `z-index` 아래. ≥1024px에서는 폭 160~220px로 6장(4장 + `og-partners.png` + 첫 merit 사진 재사용)이 좌우로 산포. **사진 소스 = R2 제품 사진 랜덤(사장님 지시 2026-09-05)**: `customer-home/shared/productImageManifest.json`(M40a가 R2에 올린 469제품·15카테고리, `baseUrl` 포함이라 env 불필요)을 `scripts/copy-fonts.mjs`와 같은 prebuild 단계(`scripts/copy-shared.mjs`)로 `partners-recruiting/shared/productImageManifest.json`에 복사한다(원본 수정 금지, 복사본은 git 추적). `client/src/lib/randomProductImage.ts`를 customer-home의 같은 파일에서 **순수 함수 부분만** 옮겨(`CATEGORY_TO_APPLIANCE` 의존 제거) **새로고침마다 전부 새로 랜덤**(사장님 지시 2026-09-05 — 세션 고정 아님): 페이지 로드마다 `crypto.getRandomValues` 시드로 **카테고리 4개(≥1024px는 6개)를 서로 다르게** 뽑고 각 카테고리에서 이미지 1장(색상도 랜덤)을 고른다. 직전 로드에서 나온 카테고리는 제외한다(`sessionStorage` 키 `partners.heroLastCategories`에 직전 배열 저장 → 다음 로드에서 그 카테고리들을 후보에서 뺀 뒤 뽑기. 15개 중 4~6개를 빼도 후보가 충분하다). 같은 로드 안에서는 리렌더돼도 바뀌지 않게 `useMemo`/`useRef`로 고정. 카드 이미지는 `thumb`(320px) 사용, `baseUrl + "/" + thumb`. 캡션은 카테고리 한글명(정수기·공기청정기·비데·매트리스·연수기·안마의자·정수기 얼음·의류청정기·음식물처리기·인덕션·가습기·제습기·에어컨·침대프레임·안마베드 — `shared/categoryLabels.ts` 신설). **합성 없이 누끼만 띄운다**(사장님 결정 2026-09-05 — 469장 장면 합성은 무리): R2 썸네일은 RGBA 투명 배경(클로드 확인: 모서리 알파 0)이므로 폴라로이드 카드 안에 `object-fit: contain; padding: 14px`로 놓고 카드 배경은 파스텔 워시 3색을 카드 순서대로 순환(`#e8f1ff`→`#d7ffe2`→`#ffebd6`→`#e8f1ff`). 이미지 아래 6px 타원 그림자(`rgba(8,48,76,.08)`, blur 6px)로 바닥에 놓인 느낌만 준다. 파일명에 `_bg`가 붙은 78장은 배경이 포함된 사진이므로 **후보에서 제외**(카테고리에 `_bg`가 아닌 이미지가 하나도 없을 때만 허용). 지갑으로 날아가는 시퀀스(9b)에서도 카드 전체가 아니라 **누끼 제품만** 떼어져 날아가고 파스텔 카드는 제자리에서 흐려진다. 이미지 로드 실패나 매니페스트 부재 시 폴백은 기존 `manus-storage/coway-merit-*.webp` 4장. tRPC `public.heroSlides`는 헤드라인·서브텍스트 문구 소스로만 계속 쓴다(사진 소스 아님).
9b. **지갑 섹션 = 렌탈.mp4 6~9초 그대로**(`WalletCard.tsx` 신설, 히어로 **바로 아래**, 시뮬레이터 카드보다 위): 스카이 워시 라디얼 배경 위에 **오렌지 가죽 지갑**을 CSS로 그린다 — 폭 `min(88vw, 420px)`, 비율 5:3, 라운드 28px, 배경 `linear-gradient(165deg,#e8893a,#c9641d)`, 가죽 스티치는 안쪽 `border: 1.5px dashed rgba(255,255,255,.35)` inset 10px, 하단 중앙에 카드 슬롯(흰 반원 `#e8f1ff`, 폭 56px). 지갑 정면 중앙에 **흰색 큰 금액**(Plus Jakarta Sans 600, 375px에서 40px, 숫자와 "원"은 `white-space: nowrap` 한 줄) + 아래 12px 라벨 "이번 달 예상 수입". 좌우 `‹ ›` 고스트 화살표(흰색)로 **시나리오 3개** 순환: "정수기 3대", "정수기 3대 + 공기청정기 2대", "월 10대" — 금액은 기존 `shared/referralPayout.ts computePayout`과 `public.config.commission`으로 계산. **관리자가 아직 저장하지 않았을 때의 기본값(사장님 확인 2026-09-05: 계약 1건당 통상 18만원)**: `partners-recruiting/shared/commissionDefaults.ts`에 `DEFAULT_COMMISSION = { perUnitKrw: 180000, byCategory: {}, withholdingRate: 0.033, asOf: "2026-09", selfRentalAllowed: true, isDefault: true }` 한 곳에만 두고 `getCommissionConfig()`가 설정 부재 시 이를 반환한다(컴포넌트에 숫자 직접 쓰기 금지 — 테스트로 `180000` 리터럴이 `commissionDefaults.ts` 밖에 없는지 확인). `isDefault`가 true면 캡션에 "기본 단가(건당 18만원) 기준 예시"를 덧붙인다. 관리자가 M50 UI에서 저장하면 그 값이 우선, 금액 전환은 카운트업(`framer-motion`, reduced-motion이면 즉시). 지갑은 처음 뷰포트에 들어올 때 **아래에서 위로 40px 밀려 올라오며**(y 40→0, opacity 0→1, 0.6s) 등장. **이어서 "제품이 지갑에 쏙 들어가고 돈이 들어오는" 시퀀스(사장님 아이디어 2026-09-05)**: 히어로의 폴라로이드 제품 카드 4장이 스크롤 진행(`framer-motion useScroll` + `useTransform`, 히어로 하단→지갑 상단 구간)에 따라 **지갑 카드 슬롯 위치로 날아가며 축소**(scale 1→0.15, 슬롯 좌표로 x/y 보간, 도착 시 opacity 0) — 카드마다 60ms 시차. 카드 하나가 슬롯에 닿을 때마다 지갑 옆에 스카이 워시 칩 `+{그 제품군 단가}원`이 튀어오르고(위로 12px, 0.4s, 사라짐) 지갑 금액이 **그 금액만큼 누적 카운트업**한다(0원에서 시작해 4장 합계 = 첫 시나리오 금액. 단가는 `computePayout`의 `lines`에서 가져오며, 히어로에 뽑힌 카테고리가 `byCategory`에 없으면 `perUnitKrw`). 시퀀스가 끝난 뒤에만 좌우 화살표 시나리오 전환이 활성화된다. **시나리오 4번째 "우리 집 가전부터 바꾸면"(사장님 아이디어 2026-09-05, 아정당식 훅)**: 파트너 본인이 자기 집 가전을 렌탈할 때 수수료가 본인에게 귀속되는 효과를 예시 계산으로 보여준다 — 히어로에 뽑힌 카테고리 중 가정용 3개(정수기·공기청정기·비데·매트리스·연수기 우선)로 `computePayout`을 돌려 "우리 집 가전 3대 바꾸면 예시 {합계}원이 내 수입으로". 문구는 **"최대"를 쓰되 반드시 계산 근거가 따라온다**: "최대 {합계}원 (정수기·공기청정기·비데 각 1대 기준 예시)" — 근거 없는 "최대 ○○만원" 단독 표기 금지. 이 시나리오는 관리자 설정 `commission.selfRentalAllowed`가 true일 때 노출 — **기본 true**(사장님 확인 2026-09-05: 코웨이에 본인 계약·모집 문구를 금지하는 조항 없음). 관리자가 끌 수 있다. `commissionConfigSchema`에 `selfRentalAllowed: boolean().default(true)` 추가(M50 추가 항목의 관리자 UI에 체크박스). 사은품·캐시백 표현은 쓰지 않는다(방문판매 사은품 규제·본사 정책 미확인). 스크롤을 되감으면 역재생. `prefers-reduced-motion`이면 날아가는 동작 없이 카드는 그대로 두고 금액만 최종값으로 즉시 표시. 사진이 폴백(merit 4장)이어도 같은 시퀀스로 동작. 이 시퀀스는 `HeroCollage`와 `WalletCard`가 같은 부모(`Home.tsx`)에서 `heroCategories`(뽑힌 카테고리 배열)와 `sequenceDone` 상태를 공유해 구현한다. 지갑 아래: 얇은 12px 캡션 "기본 수수료 기준 예시 · 원천징수 3.3% 별도"(기존 각주 문구 그대로) + 고스트 텍스트 "내 조건으로 계산해 보기 ↓"(스크롤 앵커 → 시뮬레이터 카드). 오렌지는 DESIGN.md가 유일하게 허용한 제품 비주얼 색이므로 **지갑에만** 쓴다(다른 곳 오렌지 금지, 테스트로 고정).
10. **섹션 카드화**: 3단계 프로세스 → 흰 카드 3장(24px, `--shadow-subtle`), 아이콘은 `lucide-react` 1.5px 스트로크 잉크색(`coway-title-icon-*.svg` 사용 중단), 원형 파스텔 배경 `#e8f1ff`. FAQ 아코디언(Radix) → 헤어라인 구분 + 잉크 텍스트 + lucide chevron. 후기 카드(`TestimonialCards`) → Article Snippet Card(날짜 12px `#797979` + 2줄 인용 16px 500 잉크). 안심 배지(`AssuranceBadges`) → 파스텔 칩 3개(민트·스카이·피치 각 1). 수입 시뮬레이터(`IncomeSimulator`) → 지갑 섹션(9b) 아래의 **상세 계산 카드**로 역할 변경: 제품군 스텝퍼·내역 리스트·각주 유지, 큼직한 금액은 지갑이 보여주므로 카드 상단 금액은 24px로 축소, 워시 `#e6f7fd` → `#e8f1ff`, CTA는 **고스트 텍스트 + 화살표**. 스텝퍼 값이 바뀌면 지갑 금액도 같은 값으로 동기화(상태를 `Home.tsx`로 올린다).
11. **하단 고정 바**(`ConsultBar.tsx` 신설, `.consult-bar` 대체): 하단 16px 띄운 흰 필(28px, `--shadow-md`, 좌우 16px, 최대 560px 중앙), 왼쪽 12px 안내 문구(기존 문구) + 오른쪽 레인보우 아웃라인 CTA. **히어로 CTA가 뷰포트에 보이는 동안 숨김**(`IntersectionObserver`, 훅 `useHeroCtaVisible`), 지나가면 표시. `.to-top` 제거(워드마크 클릭이 최상단 이동).
12. **폼(Apply·LeadSurvey)**: 입력 16px 라운드 흰 배경 헤어라인, 포커스 링 `#08304c` 2px(`:focus-visible` 색 교체). 제출 버튼 = 레인보우 아웃라인(그 화면의 유일 CTA; Apply에서 하단 바 렌더 안 함 — 기존과 동일). `PrivacyConsentDialog`는 카드 24px·헤어라인(스타일만).
13. **푸터**(`SiteFooter.tsx`): 최소 링크형 — 상단 헤어라인, 12px `#797979` 사업자 정보(M50 표기 "코웨이 공식대리점"·businessInfo 없으면 줄 숨김 로직 **그대로**), 링크는 잉크 고스트. 파랑 0.
14. **접근성**: 텍스트 대비 4.5:1 이상(`#797979`는 12px 이상에서만), 터치 타깃 44px 유지(PLAN_TOUCH_TARGET_44PX 준수), `prefers-reduced-motion`에서 회전·카운트업 정지.

## 배치
### PE2a — 토큰·폰트·셸(내비·푸터·하단 바·컨테이너)
1. `client/src/tokens.portrait.css` 신설: DESIGN.md "Quick Start → Tailwind v4 `@theme`" 블록을 그대로 옮기고(색·간격·라운드·그림자) `--gradient-rainbow-spectrum`을 추가, 폰트 변수만 6항 결정값으로. `index.css`는 이 파일을 `@import`하고 `@theme inline`의 `--color-primary`를 `#08304c`, `--color-background` `#ffffff`, `--radius` `24px`로 교체. **시안 hex 전부 제거**(완료 조건: `grep -rniE "26a9e0|22a9df|1ca6de|28abe0|28a9df|68c8ef|e6f7fd|d7edf6" partners-recruiting/client/src` 0건).
2. 폰트: `npm i pretendard @fontsource/plus-jakarta-sans` → `scripts/copy-fonts.mjs`가 `node_modules/pretendard/dist/web/variable/woff2/PretendardVariable.woff2`와 Plus Jakarta Sans latin 600 woff2를 `client/public/fonts/`로 복사(`package.json` `prebuild`에 연결, `postinstall` 아님). `@font-face` 2개(6항 unicode-range). ChosunGu 삭제(`public/fonts/ChosunGu/**`; `PLAN_FONT_CHOSUNGU.md`는 문서라 그대로). `index.html` Google Fonts 3줄 제거 + preload 2개.
3. `SiteHeader.tsx`(8항)·`ConsultBar.tsx`(11항)·`SiteFooter.tsx`(13항) 구현, `App.tsx`에서 `SiteHeader` 전역 마운트(`/apply*`는 헤더 CTA 숨김). `.coway-page` → `.page`(max-width 1200, padding 0 16px), `.section-pad` 34px → 16px(≥768: 24px).
4. 테스트 `client/src/styles.portrait.test.ts`(정적, `fs`로 css·tsx 읽기): (a) 시안 hex 0건 (b) `--gradient-rainbow-spectrum` 참조가 정확히 `.rainbow-outline`·`.rainbow-word`·`.rainbow-mark` 3개 셀렉터에만 (c) `ChosunGu`·`fonts.googleapis` 0건 (d) `760px` 0건 (e) `box-shadow` 값에 `rgba(0,0,0,0.` 뒤 소수가 `.1` 초과 0건 (f) 오렌지 hex(`#e8893a`·`#c9641d`)는 `WalletCard.tsx`·`.wallet-*` 셀렉터 밖에서 0건. `components/SiteHeader.test.tsx`: CTA 링크 `/apply` 존재·현재 라우트 칩 `aria-current="page"`.
**owns**: `index.css`, `quality.css`, `tokens.portrait.css`, `index.html`, `public/fonts/**`, `scripts/copy-fonts.mjs`, `package.json`, `package-lock.json`, `App.tsx`, `components/{SiteHeader,ConsultBar,SiteFooter,TextSizeControl}.tsx`, `components/SiteHeader.test.tsx`, `styles.portrait.test.ts`, `_prod_batches/PE2a/**`
**verify**: `cd partners-recruiting && npm run check && npm test && npm run build && cd ../customer-home && node scripts/check-artifacts.mjs PE2a`

### PE2b — 홈: 히어로 콜라주 + 섹션 카드화
1. `HeroCollage.tsx`·`RainbowWord.tsx`(9항)·`WalletCard.tsx`(9b항). `Home.tsx`에서 `HomeHeroSwiper` → `HeroCollage`, 그 바로 아래 `WalletCard`. 프로세스·FAQ·후기·배지·시뮬레이터 재스타일(10항). `useHeroCtaVisible` 훅으로 `ConsultBar` 표시 제어.
2. 카운트업·회전은 `framer-motion`(이미 있음), `useReducedMotion` 존중.
3. 테스트: `components/HeroCollage.test.tsx`(매니페스트 있으면 서로 다른 카테고리 4장, 매니페스트 없으면 폴백 4장, `.rainbow-word` 정확히 1개), `lib/randomProductImage.test.ts`(시드 결정성·카테고리 중복 없음·직전 카테고리 제외·후보 부족 시 제외 해제), `components/WalletCard.test.tsx`(commission 설정 부재 시 DEFAULT_COMMISSION 18만원으로 렌더, 시나리오 3개 순환 금액이 `computePayout` 결과와 일치, 금액 요소 `white-space: nowrap`, 4장 누적 합계 = 첫 시나리오 금액, reduced-motion이면 즉시 최종값), `pages/Home.test.tsx`(렌더에서 `.rainbow-outline` **정확히 1개**, 하단 바 숨김 상태). 기존 `IncomeSimulator.test.tsx`·`HomeHeroSwiper.fallback.test.tsx` 유지·통과.
4. REPORT에 375px·1200px 스크린샷 파일명(히어로·프로세스·시뮬레이터·푸터 4장).
**owns**: `scripts/copy-shared.mjs`, `shared/productImageManifest.json`, `shared/categoryLabels.ts`, `shared/commissionDefaults.ts`, `server/db/settingsConfig.ts`, `client/src/lib/randomProductImage.ts`, `client/src/lib/randomProductImage.test.ts`, `components/{HeroCollage,RainbowWord,WalletCard,HomeHeroSwiper,IncomeSimulator,AssuranceBadges,TestimonialCards,PageTransition,LoadingSkeleton}.tsx`, `components/{HeroCollage,WalletCard}.test.tsx`, `pages/Home.tsx`, `pages/Home.test.tsx`, `index.css`(홈 섹션 규칙만), `_prod_batches/PE2b/**`
**verify**: `cd partners-recruiting && npm run check && npm test && npm run build && cd ../customer-home && node scripts/check-artifacts.mjs PE2b`

### PE2c — 나머지 페이지 + DESIGN.md 교체 + 잔여 청소
1. `Strength`(merit 사진은 24px 폴라로이드 카드 `.polaroid`, 번갈아 ±3도), `Apply`·`LeadSurvey`(12항), `ApplyComplete`(민트 칩 "접수 완료" + 고스트 링크), `CampaignLanding`(히어로 콜라주 재사용, 캠페인 문구 유지), `NotFound`, `PartnerTools`(내부 도구 — 토큰만 적용, 레이아웃 변경 없음).
2. `partners-recruiting/DESIGN.md`를 **Portrait-Korean 판으로 전면 교체**: 원문 구조(Tokens/Components/Do·Don't/Surfaces/Elevation/Layout/Agent Prompt Guide) 유지, 값은 6~7항 확정 폰트·스케일, 컴포넌트는 우리 것(SiteHeader·HeroCollage·ConsultBar·지갑 카드·파스텔 칩·폼). 상단에 `> 원본: Portrait Style Reference (사장님 제공 2026-09-04). 대체 폰트·한글 자간 조정은 PE2 플랜 6~7항.`
3. `.coway-*`·`.intro`·`.hero-swiper-*`·`.process-*`·`.merit-*` 중 미사용 CSS 삭제(완료 조건: `index.css` 250줄 이하, tsx에 없는 클래스 0건 — REPORT에 검사 명령과 출력).
4. `styles.portrait.test.ts` 추가 케이스: 모든 `pages/*.tsx` 렌더에서 `.rainbow-outline` ≤ 1.
**owns**: `pages/{Strength,Apply,ApplyComplete,CampaignLanding,LeadSurvey,NotFound,PartnerTools}.tsx`, `pages/*.test.tsx`, `components/PrivacyConsentDialog.tsx`(스타일만), `index.css`, `styles.portrait.test.ts`, `DESIGN.md`, `_prod_batches/PE2c/**`
**verify**: `cd partners-recruiting && npm run check && npm test && npm run build && cd ../customer-home && node scripts/check-artifacts.mjs PE2c`

## 완료 후
`git log --oneline -4`, partners `npm test` 마지막 3줄, `npm run build` 마지막 3줄, 375px 스크린샷 4장 + 1200px 2장 파일명을 `_prod_batches/PE2c/REPORT.md`에. push는 클로드 검수 후 N2.

## 참고 산출물(2026-09-05, Stitch)
- Stitch 프로젝트 `projects/18256201818829406989`(디자인 시스템 `assets/bb77ee24bcdb44cf8124a61935390405`, DESIGN.md 원문 기반). 생성 홈 화면: `_prod_batches/PE2_stitch/home_mobile.png`(780×7520) + 소스 `home_mobile_source.txt`(Tailwind HTML). **참고용이다** — 구조·간격·타이포 비율은 따르되, 사진 카드가 같은 콜라주 4장 반복인 것과 큰 숫자 줄바꿈("1,247,000 / 원")은 결함이니 따르지 마라. 상단 플로팅 내비가 빠져 있으니 8항대로 넣는다. 소스의 Tailwind 클래스를 그대로 복사하지 말고 우리 토큰(`tokens.portrait.css`)으로 옮긴다.

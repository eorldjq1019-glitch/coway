---
intent: PL-LP1 — 사장님 10-30 "렌탈부업_랜딩페이지_코드.zip 이걸로 세컨드잡 프론트 변경 + 관리자 연결" + "그대로 디자인md 수정". 세컨드잡 홈(/) 을 새 랜딩 디자인의 셸로 교체한다 — 스타일·헤더·히어로(패럴랙스)·정적 섹션·하단 바·DESIGN.md. 데이터 섹션(계산기·후기·FAQ·신청·문의 시트)은 LP2, 푸터는 LP3 가 따로 만들고 LPW 가 붙인다. 설계 _prod_batches/landing_v2/LANDING_V2_DESIGN.md.
risk: medium
owns:
  - partners-recruiting/client/src/styles/landing.css
  - partners-recruiting/client/src/pages/Home.tsx
  - partners-recruiting/client/src/pages/Home.test.tsx
  - partners-recruiting/client/src/pages/Home.faq.test.tsx
  - partners-recruiting/client/src/App.tsx
  - partners-recruiting/client/src/components/landing/LandingHeader.tsx
  - partners-recruiting/client/src/components/landing/LandingHero.tsx
  - partners-recruiting/client/src/components/landing/LandingWhat.tsx
  - partners-recruiting/client/src/components/landing/LandingSteps.tsx
  - partners-recruiting/client/src/components/landing/LandingVs.tsx
  - partners-recruiting/client/src/components/landing/LandingCompare.tsx
  - partners-recruiting/client/src/components/landing/LandingFine.tsx
  - partners-recruiting/client/src/components/landing/LandingBar.tsx
  - partners-recruiting/client/src/components/landing/lp1.shell.test.tsx
  - partners-recruiting/client/src/components/useHeroCopy.ts
  - partners-recruiting/client/src/components/useHeroCopy.test.ts
  - partners-recruiting/client/src/components/heroCopy.ts
  - partners-recruiting/client/src/components/heroCopy.test.ts
  - partners-recruiting/client/public/landing/hero-person.webp
  - partners-recruiting/client/public/landing/logo.png
  - partners-recruiting/DESIGN.md
  - _prod_batches/REPORT_PL-LP1.md
owns_source: 클로드 확인(main f25af83). 원본 A:/안티그래비티/코웨이/_prod_batches/landing_v2/landing_v2_src.zip(git 무시 파일 — 절대 경로로 읽어라. 레인 밖 C:/tmp/lp1_src 에 풀어서 본다) — index.html :11-669 `<style>`(:13 `:root` 토큰), :672-690 헤더, :700-730 히어로(data-parallax-layer 1~4, 배지 3개, mh__after 리드·CTA), "하는 일"·"주변에 필요한 집"·"문의 한 번이면"·"같은 정수기인데"·"다른 부업 모집과"·"유의사항" 섹션, :945-946 하단 바 `.bar`·맨 위로 `.top`. components/ui/parallax-scrolling.tsx(4층 yPercent 70/55/40/10). 지금 홈 client/src/pages/Home.tsx(149줄, page_view 추적 :46-49·track/gaCtaClick). App.tsx:45 `{!isApply && <SiteHeader />}`·:62 `{!isApply && <ConsultBar />}`. 첫 화면 문구 훅 client/src/components/useHeroCopy.ts(STORAGE_KEY "partners_hero_copy_v1", 호출부 HeroCollage.tsx:108·HeroScrollSequence.tsx:143)·heroCopy.ts(DEFAULT_HERO_* 와 resolveHeroCopy). 글꼴 자체 호스팅 client/public/fonts/PretendardVariable.woff2. CSP vercel.json script-src 'self'(인라인 스크립트 불가)·style-src 'unsafe-inline' 허용.
verify: cd partners-recruiting && npm run check && npm run harness && npm test && npm run build
attempt: 1
open:
  - none
---

# PL-LP1 — 세컨드잡 홈 랜딩 v2 셸

이 레인에서 실행. owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지(새 의존성 금지 — gsap·lenis 를 넣지 마라). **모든 명령은 포그라운드로 끝날 때까지 기다려라.** 한글은 파일 편집 도구로(셸로 쓰면 ?? 로 깨진다). 모든 .ts/.tsx 200줄 이하. 빌드가 다시 만든 partners-recruiting/shared/productImageManifest.json 은 커밋하지 마라. 커밋 `feat(coway): PL-LP1 세컨드잡 홈 랜딩 v2 셸(스타일·헤더·히어로·정적 섹션·하단 바)` + REPORT.

## 할 일 (순서대로)
1. 원본 풀기: `mkdir -p /c/tmp/lp1_src && cd /c/tmp/lp1_src && unzip -o "A:/안티그래비티/코웨이/_prod_batches/landing_v2/landing_v2_src.zip"`. 레인 안에 풀지 마라.
2. 시험 먼저 — 새 `components/landing/lp1.shell.test.tsx`(기존 Home.test.tsx 의 trpc 목 방식을 따른다): Home 렌더 시 (a) 최상위에 `.lp` 래퍼 (b) h1 이 config.heroCopy.headline "가\n나" 이면 "가" 와 `.gold` 안 "나" (c) heroCopy 가 없으면 h1 텍스트에 "약정 끝난 정수기," 와 "소개만 해도" (d) 섹션 id what·steps(새로 붙인다)·compare 존재 (e) 하단 바 `.bar` 가 처음 렌더 직후 보인다(hidden 아님) (f) page_view track 1회. App 렌더 시 `/` 에서 SiteHeader·ConsultBar 가 없고 `/privacy` 에서는 있다. 실패 확인.
3. `styles/landing.css`: 원본 :11-669 `<style>` 내용을 옮기되 **모든 선택자 앞에 `.lp ` 를 붙인다**(`:root{…}` → `.lp{…}`, `html`/`body` 규칙 → `.lp`, `@media` 안쪽도). 네이티브 CSS 중첩 금지. `@import`·외부 글꼴 URL 금지 — font-family 의 Pretendard 는 이미 자체 호스팅된 "Pretendard Variable" 이름을 쓴다. `.lp{color-scheme:light}` 추가. `body.sheet-open` 류 스크롤 잠금은 `.lp` 접두의 **유일한 예외**로 전역 규칙 `html.lp-lock, html.lp-lock body { overflow: hidden; }` 하나로 바꾼다(.lp 만 잠그면 모바일에서 뒤 배경이 스크롤된다 — 코덱스 검수). 시트·딤·완료 모달 스타일은 `.lp` 아래 그대로(LP2 가 시트를 포털 없이 `.lp` 안에 렌더한다). Home.tsx 에서만 import.
4. 이미지: 원본 assets/hero-person.webp·logo.png 를 `client/public/landing/` 로 복사(png 원본 hero-person.png 는 넣지 마라 — 200KB 게이트).
5. `heroCopy.ts`·`useHeroCopy.ts`: 입력에 `defaults?: Partial<ResolvedHeroCopy>` 추가 — 주면 최종 기본값(DEFAULT_HERO_*) 대신 이 값을 쓰고, 캐시 키를 `partners_hero_copy_v1:lp` 로 분리. 안 주면 지금 동작 그대로(기존 호출부 두 곳·기존 시험 그대로 통과). 시험 2개 추가(기본값 대체, 캐시 키 분리).
6. 컴포넌트(원본 마크업·클래스명 그대로 JSX 로, 인라인 이벤트·`<script>` 없이):
   - `LandingHeader`: 원본 헤더(로고 `/landing/logo.png`, 앵커 #what #calc #compare #reviews #faq #apply, 모바일 메뉴 토글은 useState). props `hide?: { calc?: boolean; reviews?: boolean }` 로 해당 링크 숨김(LPW 가 쓴다).
   - `LandingHero`: 히어로 섹션 + mh__after. 문구는 `useHeroCopy({ defaults: { eyebrow: "가전렌탈 세컨드잡", headline: "약정 끝난 정수기,\n소개만 해도 수수료.", statLine: "" } })` — eyebrow → `.px__kick span`, headline 은 `\n` 기준 첫 줄 + `<br>` + 둘째 줄을 `<span class="gold">`(셋째 줄 이후는 둘째 줄에 붙인다), statLine 이 비어 있지 않으면 mh__lead 아래 `<p class="mh__stat">`. `ready` 가 false 면 h1 에 `visibility:hidden`(HF1 과 같은 깜빡임 방지). 패럴랙스: `framer-motion` 의 `useScroll({ target, offset: ["start start","end start"] })` + `useTransform` 으로 layer 1~4 를 y 0→70%/55%/40%/10%. `useReducedMotion()` 이면 변환 없음. "1분 무료 상담 문의" 버튼은 `onInquiry` prop 호출(없으면 `#apply` 로 스크롤), "예상 수입 계산" 은 #calc 앵커. CTA 클릭 시 `track({eventType:"cta_click"…})` + `gaCtaClick("hero")`.
   - `LandingWhat`(하는 일 + 주변에 필요한 집), `LandingSteps`(문의 한 번이면 4단계, section id="steps"), `LandingVs`(같은 정수기인데), `LandingCompare`(다른 부업 모집과, id="compare"), `LandingFine`(유의사항): 원본 문구·구조 그대로.
   - `LandingBar`: 하단 바 `.bar`(처음부터 보임 — 스크롤 조건 없음, input/textarea 포커스 중에만 숨김은 ConsultBar 와 같은 규칙) + 맨 위로 `.top`. 바 클릭은 `onInquiry` prop(없으면 #apply 스크롤). `.bar-space` 여백 div 포함.
7. `Home.tsx` 를 교체: `<div className="lp">` 안에 LandingHeader → main(id="main") 안에 LandingHero, LandingWhat, LandingSteps, LandingVs, LandingCompare, LandingFine → LandingBar. 기존 page_view 추적(:46-49) 유지. 기존 데이터 섹션(IncomeSimulator·TestimonialCards·FaqSection·ContactSections·SiteFooter)은 **이번 계약에서는 Home 에서 빼되 파일은 지우지 마라**(LPW 가 새 섹션을 붙인다). 옛 홈 전용 import 정리.
8. `App.tsx`: `const isHome = location === "/";` 추가, `{!isApply && !isHome && <SiteHeader />}`, `{!isApply && !isHome && <ConsultBar />}`. 그 외 그대로.
9. `Home.test.tsx`·`Home.faq.test.tsx`: 옛 홈 구조(HeroCollage·WalletCard·#share-button·rainbow-outline·evidenceNote 배너·FAQ 4개)를 단언하던 것을 새 셸 단언으로 **교체**(FAQ·배너 단언은 LPW 에서 다시 붙는다 — REPORT 에 교체 전·후 expect 개수와 옮겨 간 단언 목록). 다른 시험 파일은 손대지 마라(옛 컴포넌트 단독 시험은 파일이 남아 있어 그대로 통과해야 한다).
10. `DESIGN.md`: 맨 위에 "## 0. 랜딩 v2 (2026-10-30, 홈 `/` 적용)" 절 추가 — 원본 :13 `:root` 토큰 표(색·반경·그림자·이징), 글꼴(Pretendard Variable 자체 호스팅), 컴포넌트(.btn--primary/.btn--line·.ch 섹션·.bar 하단 바·.sheet 시트), 범위 규칙(모든 랜딩 스타일은 `.lp` 아래, 라이트 고정), 금지(외부 CDN 글꼴·인라인 스크립트·gsap/lenis). 기존 1~ 절 제목 바로 아래에 `> status: 대체됨 → 0절(홈) — 홈 외 경로(/apply·/privacy·/terms 등)는 계속 이 절을 따른다` 한 줄.
11. 단일 vitest(lp1.shell·Home·Home.faq·useHeroCopy·heroCopy·ConsultBar·MaintenanceScreen) → verify 포그라운드 끝까지 exit 0 → 커밋. REPORT 에 파일별 줄 수, .lp 접두 누락 검사(`grep -nE '^[a-z.#:*\[]' styles/landing.css | grep -v '^[0-9]*:\.lp' | grep -v '@'` 결과 0줄), verify 끝 30줄.

## 하지 마라 / 해도 된다
- 하지 마라: 새 의존성, 외부 CDN, 인라인 `<script>`·dangerouslySetInnerHTML, 원본의 예시 후기·하드코딩 단가표 옮기기(LP2 몫), 옛 홈 컴포넌트 파일 삭제, vercel.json·index.html 수정, 다른 시험 수정·단언 삭제.
- 해도 된다: 원본 문구 그대로 옮기기, landing/ 아래 새 파일, Home·App 교체, 시험 교체(위 2개 파일만).

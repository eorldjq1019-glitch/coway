---
intent: PL-C7 — 출시 전 점검 C7(첫 화면 행동 버튼). 사장님 10-23 결정 — 고객 사이트 첫 화면 주 버튼 문구 "내 가전제품", 세컨드잡 첫 화면 주 버튼 문구 "내가 신청하고 수수료 받아가자". 세컨드잡 주 버튼 높이가 42px 라 기준 44px 미만(실측 PRELAUNCH_C7_CTA_CANDIDATES.md). **prelaunch 브랜치 전용.**
risk: low
owns:
  - customer-home/client/src/store/sections/homeTopTexts.ts
  - customer-home/client/src/store/sections/HomeHeroSection.tsx
  - customer-home/client/src/store/sections/HomeHeroSection.c7.test.tsx
  - partners-recruiting/client/src/components/HeroScrollSequence.tsx
  - partners-recruiting/client/src/components/HeroCollage.tsx
  - partners-recruiting/client/src/components/HeroCollage.test.tsx
  - partners-recruiting/client/src/pages/Home.test.tsx
  - partners-recruiting/client/src/components/HeroCta.c7.test.tsx
  - _prod_batches/REPORT_PL-C7.md
owns_source: 클로드 확인(prelaunch e4816d1) — customer-home/client/src/store/sections/homeTopTexts.ts:2 `rentalApply: "렌탈 신청"`(HomeBestCard.tsx:159 제품 카드도 같은 키를 쓴다 — 카드는 바꾸지 않는다) / HomeHeroSection.tsx:80·:146 첫 화면 주 버튼 두 곳이 `{HOME_TOP_TEXT.rentalApply}` / partners-recruiting/client/src/components/HeroScrollSequence.tsx:76 `ctaText = "신청하기"` 기본값, :174 `<Link id="hero-cta" … className="rainbow-outline inline-flex items-center justify-center px-6 py-2.5 sm:px-8 sm:py-3.5 text-sm sm:text-base …">` / HeroCollage.tsx:79 같은 hero-cta(px-8 py-3.5), :93 `ctaText = "신청하기"` 기본값 / Home.tsx:71 은 ctaText 를 넘기지 않는다(기본값이 화면 문구) / 시험 HeroCollage.test.tsx:42 `getByText("신청하기")`, Home.test.tsx:90·:143 `toContain("신청하기")`.
verify: cd customer-home && npx tsc --noEmit -p . && npx vitest run client/src/store/sections --testTimeout=20000 && cd ../partners-recruiting && npm run check && npx vitest run client/src/components client/src/pages/Home.test.tsx --testTimeout=20000
attempt: 1
open:
  - none
---

# PL-C7 — 첫 화면 주 버튼 문구·높이

owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지, 하네스 금지(같은 PC 에서 관리자 QA 레인이 돈다 — verify 명령만). 한글은 파일 편집 도구로(셸 금지), 커밋 전 diff 에 `??` 없는지 확인. 커밋 항목별 `feat(coway): PL-C7-<번호> …` + REPORT(verify 출력 원문 끝 30줄).

## 할 일
1. **실패하는 시험 먼저**: `HomeHeroSection.c7.test.tsx` — 첫 화면 주 버튼(두 곳) 글자가 "내 가전제품". `HeroCta.c7.test.tsx` — HeroScrollSequence·HeroCollage 의 `#hero-cta` 기본 글자가 "내가 신청하고 수수료 받아가자"이고 className 에 `min-h-[44px]` 와 `whitespace-nowrap` 이 있다.
2. **고객**: homeTopTexts.ts 에 `heroApply: "내 가전제품"` 키를 새로 넣고 HomeHeroSection.tsx:80·:146 두 곳만 `HOME_TOP_TEXT.heroApply` 로 바꾼다. `rentalApply` 값과 HomeBestCard 는 그대로.
3. **세컨드잡**: HeroScrollSequence.tsx:76·HeroCollage.tsx:93 기본값을 "내가 신청하고 수수료 받아가자"로. 두 파일의 `#hero-cta` className 에 `min-h-[44px] whitespace-nowrap` 추가(다른 클래스 유지). 기존 시험(HeroCollage.test.tsx:42, Home.test.tsx:90·:143)의 "신청하기" 기대값을 새 문구로 바꾼다 — 단언을 지우거나 약하게 하지 마라.

## 하지 마라 / 해도 된다
- 하지 마라: SiteHeader·ConsultBar·Apply 의 "신청하기"(머리 메뉴·하단 막대·신청서 버튼) 변경, 관리자 '첫 화면 문구'(heroCopy) 로직 변경, 버튼 색·모양 변경.
- 해도 된다: 새 시험 파일.

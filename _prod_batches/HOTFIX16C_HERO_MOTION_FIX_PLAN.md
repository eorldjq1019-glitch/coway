---
intent: 프로덕션 실측(실제 크롬 Playwright, _prod_batches/HOTFIX16/prod_check/*.png)에서 HOTFIX16 시퀀스가 레퍼런스(렌탈.mp4)와 다름 — 카드가 제목·CTA를 덮음(모바일 "쌓이는" 끝글자 가림), 제목이 카드 모이기 전에 사라짐, 보드가 위로 빠지지 않고 제자리에서 지갑과 반투명 겹침, 지갑이 이미지 없는 주황 사각형에 슬롯 진입 장면 없음, 시퀀스 후 약 1,000px 죽은 스크롤, 모바일 상단에 "본문으로 바로가기" 상시 노출. 사장님 지시 "지갑 이미지를 안티로 만들어, 카드 위치 모바일도 잘 보이게"
risk: medium
owns:
  - partners-recruiting/client/src/components/HeroScrollSequence.tsx
  - partners-recruiting/client/src/components/HeroScrollSequence.test.tsx
  - partners-recruiting/client/src/components/WalletCard.tsx
  - partners-recruiting/client/src/components/WalletCard.test.tsx
  - partners-recruiting/client/src/components/WalletArt.tsx
  - partners-recruiting/client/src/components/WalletArt.test.tsx
  - partners-recruiting/client/src/components/heroLayout.ts
  - partners-recruiting/client/src/components/heroLayout.test.ts
  - partners-recruiting/client/src/pages/Home.tsx
  - partners-recruiting/client/src/pages/Home.test.tsx
  - partners-recruiting/client/src/index.css
  - partners-recruiting/client/src/tokens.portrait.css
  - _prod_batches/HOTFIX16-C/**
verify: cd partners-recruiting && node ../customer-home/scripts/check-artifacts.mjs HOTFIX16-C && npm test && npm run build && python ../_prod_batches/HOTFIX16-C/check_layout.py
attempt: 1
prior_failure:
  - HOTFIX16은 "카드가 보드로 모인다"를 좌표 6개만 주고 맡겼더니 카드 시작 위치가 제목 위였고, 제목 페이드가 카드 이동과 동시에 시작해 레퍼런스의 "모인 뒤 밀려남" 순서가 깨졌다. 이번엔 (a) 겹침 금지를 Playwright 실측 게이트로 강제하고 (b) 구간을 겹치지 않게 숫자로 고정한다
open:
  - none
---

# HOTFIX16-C — 히어로 시퀀스 정정 + 지갑 아트 (2026-09-07)

## 0. 사실(클로드 실측, HEAD 8b14d8f, 프로덕션)
- 375×812 progress 0: "파트너스" 카드가 CTA 버튼 위, "비데" 카드가 부제목 위, 제목 "쌓이는" 마지막 글자가 카드에 가림. 1280×800: "파트너스" 카드가 CTA 위.
- scrollY 250(progress≈0.19)에 제목 opacity 0.62 — 카드는 아직 흩어져 있음.
- progress 0.55~0.62: 보드 opacity 0.13, 지갑 0.50 — 둘이 반투명으로 겹침. 보드 y 이동은 눈에 띄기 전에 사라짐.
- 지갑: `WalletCard.tsx` 주황 rounded-rect + 점선. 이미지·슬롯·카드 진입 없음. 카운트업이 지갑 opacity 0.5일 때 이미 진행(137,399 표시).
- 시퀀스는 scrollY≈750에 끝나고 트랙(260vh)의 나머지 ≈1,000px는 정지 화면.
- `App.tsx:36` `.skip-link`에 CSS가 전혀 없어 모바일 첫 화면 맨 위에 "본문으로 바로가기" 상시 노출.
- 이미지 생성 API 키(GEMINI/FORGE)가 이 환경에 없다 → 지갑은 **SVG 벡터 아트로 그린다**(래스터 생성 금지).

## 1. 카드 레이아웃(`heroLayout.ts` 신설, 순수 함수 + 테스트)
`getHeroCardSlots(vw, vh): Slot[6]` — 각 슬롯 `{ x, y, rot, w }`(px). 규칙:
- 제목 블록(eyebrow+h1+부제+CTA+포털 링크)의 예상 사각형 `H`를 뷰포트별로 계산해 **카드 사각형이 H를 8px 여유 포함해 침범하지 않게** 배치. H는 실제 DOM에서 측정한 값을 쓴다(컴포넌트가 `ResizeObserver`로 제목 블록 rect를 재고 슬롯을 재계산, 초기 렌더는 표 값).
- **모바일(vw < 640)**: 카드 폭 `min(24vw, 96px)`. 슬롯은 제목 블록 **위 2장·아래 2장·좌우 가장자리 2장**. 좌우 2장은 카드 폭의 최대 35%까지 화면 밖으로 나가도 된다(overflow-hidden이 자름). 위·아래 카드는 화면 안에 완전히 들어온다. 시작 표(375×812 기준, 중심 기준 px): TL(-105,-300) TR(110,-310) L(-165,-20) R(168,10) BL(-100,300) BR(112,290), rot ±4~8°.
- **데스크톱(vw ≥ 1024)**: 카드 폭 `min(14vw, 180px)`. 좌 3장·우 3장을 제목 블록 양옆 세로 열로. 시작 표(1280×800): L1(-470,-230) L2(-520,20) L3(-450,260) R1(470,-240) R2(520,10) R3(455,265).
- **태블릿(640~1023)**: 모바일 규칙에 카드 폭 `min(18vw, 140px)`.
- 보드 슬롯(모임 후): 3열×2행 그리드, 슬롯 폭 = 카드 폭, 보드 전체 폭 ≤ 92vw(모바일)/640px(데스크톱). 현재 구현 유지.
- 테스트(`heroLayout.test.ts`): 375×812·768×1024·1280×800 각각에서 슬롯 사각형과 H(표 값)가 교차하지 않음, 위·아래 카드는 뷰포트 안, 좌우 카드는 35% 이내 클리핑.

## 2. 구간(숫자 고정, 겹침 없음) — `useHeroMotionValues`
| 구간 | progress | 동작 |
|---|---|---|
| A 모임 | 0 → 0.30 | 카드 6장 슬롯→보드 그리드로 x·y·rot 보간. **제목 opacity 1 유지.** 보드 배경 opacity 0→1은 0.20→0.30, scale .92→1 |
| A' 제목 퇴장 | 0.30 → 0.42 | 제목 블록 opacity 1→0, y 0→-60. 카드는 보드 안에 정지 |
| B 보드 퇴장 | 0.45 → 0.62 | 보드(카드 포함) y 0→-75vh, scale 1→.94. opacity는 **0.56→0.62에서만** 1→0 |
| B' 지갑 등장 | 0.50 → 0.68 | 지갑 y 70vh→0, opacity 0.50→0.58에서 0→1(그 뒤 1 고정) |
| B'' 슬롯 진입 | 0.68 → 0.78 | 지갑 슬롯 카드 y 28→0, opacity 0→1 |
| C 카운트업 | 0.72 → 0.90 | 0 → target. **0.72 이전엔 "0"이 아니라 빈 문자열** |
| 유지 | 0.90 → 1 | 고정 |
- 트랙 높이 `260vh` → **`200vh`**. 죽은 스크롤 ≤ 0.1×트랙.
- 제목 블록 z-index를 카드 층보다 **위**(z-30)로, 단 A' 이후 `pointer-events:none`. 카드 층 z-20, 지갑 z-40.
- WalletCard 내부의 자체 `useScroll`/`arrive`/`card0Scale` 등 **구 시퀀스 코드는 삭제**(progress prop 단일 경로). `computePayout`·시나리오·트래킹·16-B 라벨 로직은 그대로.

## 3. 지갑 아트(`WalletArt.tsx`, 인라인 SVG)
- viewBox 640×420. 정면 오렌지 가죽 지갑: 본체 rounded-rect r=36, 채움 `linearGradient` #f5913a(상)→#d9691c(하) + `feTurbulence(baseFrequency .9, numOctaves 2)`+`feColorMatrix`로 가죽 결(투명도 .10). 외곽 18px 안쪽에 스티치 `stroke-dasharray 10 8`, `rgba(255,255,255,.55)`, width 2. 하단 1/3 지점에 가로 **카드 슬롯**: 어두운 홈(`#8d3f0c`→`#5a2606` 그라디언트, 높이 14, r=7) + 위쪽 `feDropShadow` 안쪽 그림자. 좌상단 작은 엠보스 플랩(같은 색 더 밝은 톤, r=20). 오른쪽 아래 금속 스냅 버튼(원 r=9, `#e7e2d8`→`#b9b2a5`).
- 슬롯 진입 카드: 흰 카드(r=12, 그림자)가 슬롯 `clipPath` 아래에서 위로 올라와 **상단 40%만 슬롯 위로 보이게**(`slotCardY` 바인딩). 카드 안에는 보드의 첫 카드 이미지.
- 금액 텍스트는 SVG 밖 HTML 오버레이(기존 `AnimatedNumber`/countUpText)로 지갑 중앙에. 대비 확보: 흰 텍스트 + `text-shadow 0 2px 8px rgba(0,0,0,.25)`.
- `prefers-reduced-motion`: 정적 지갑 + 카드 슬롯에 들어간 최종 상태.
- 테스트(`WalletArt.test.tsx`): `<svg viewBox="0 0 640 420">` 렌더, `data-testid="wallet-slot"`·`wallet-slot-card` 존재, 스냅샷 금지.

## 4. skip-link
`index.css`에 `.skip-link{position:absolute;left:-9999px;top:auto;width:1px;height:1px;overflow:hidden}` + `.skip-link:focus{left:16px;top:16px;width:auto;height:auto;padding:8px 12px;background:#fff;color:#08304c;z-index:100;border-radius:8px;box-shadow:var(--shadow-subtle)}`.

## 5. 실측 게이트 `_prod_batches/HOTFIX16-C/check_layout.py`(Playwright, `channel="chrome"`)
`npm run build` 산출물을 `npx vite preview --port 4179`로 띄우고(스크립트가 직접 기동·종료) 375×812(is_mobile)·1280×800에서:
1. progress 0: 카드 6장 rect ∩ (제목 블록 rect + 8px) = ∅. CTA(`#hero-cta`) rect와도 ∅.
2. wheel 250px씩 8회 스크롤하며 각 지점에서 `hero-scroll-headline/board/wallet` opacity와 `hero-scroll-card-0` rect를 JSON으로 REPORT에 기록. 검사: 제목 opacity가 0.9 아래로 내려간 시점에 카드0이 보드 슬롯(보드 rect 안)에 있어야 함; 보드 opacity < 0.5이면서 지갑 opacity < 0.5인 지점이 **없어야 함**(반투명 겹침 금지); 지갑 opacity 1 이후 카운트업 문자열이 "0"이 아님.
3. 스크린샷 375: progress 0·0.25·0.40·0.60·0.75·0.95 여섯 장 + 1280: 0·0.25·0.75 세 장 → `_prod_batches/HOTFIX16-C/shots/`. 실패 시 exit 1과 사유 출력.

## 규칙
재해석 금지. push 금지. 세컨드브레인 접근 금지. 대화형 명령 금지. 테스트 삭제·약화 금지(기존 HeroScrollSequence·WalletCard 테스트는 새 구간 숫자에 맞춰 **갱신**, 삭제 금지). 목업 HTML 스크린샷 금지. 래스터 이미지 생성·외부 이미지 다운로드 금지. 커밋 1개 `HOTFIX16-C: 히어로 카드 안전영역 배치·구간 재설계·SVG 지갑·skip-link`. REPORT 원문(check_layout.py 출력 JSON 포함).

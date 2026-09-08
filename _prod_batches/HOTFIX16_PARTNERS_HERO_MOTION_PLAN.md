---
intent: 파트너스 홈이 사장님이 준 레퍼런스(렌탈.mp4)의 핵심인 "스크롤하면 흩어진 카드가 한 판으로 모이고(쏙 들어가고), 이어서 오렌지 지갑이 올라오며 금액이 차오르는" 시퀀스 없이 정적 카드로만 착지했다(PE2 9·9b 미이행). 그 모션을 스크롤 연동으로 구현하고, 레인보우 단어("수수료") 하단 잘림을 고친다
risk: medium
owns:
  - partners-recruiting/client/src/components/HeroCollage.tsx
  - partners-recruiting/client/src/components/HeroScrollSequence.tsx
  - partners-recruiting/client/src/components/WalletCard.tsx
  - partners-recruiting/client/src/components/RainbowWord.tsx
  - partners-recruiting/client/src/pages/Home.tsx
  - partners-recruiting/client/src/tokens.portrait.css
  - partners-recruiting/client/src/index.css
  - partners-recruiting/client/src/**/*.test.tsx
  - partners-recruiting/client/src/lib/i18n/**
  - _prod_batches/HOTFIX16/**
verify: cd partners-recruiting && node ../customer-home/scripts/check-artifacts.mjs HOTFIX16 && npm test && npm run build
attempt: 1
prior_failure:
  - PE2가 "렌탈.mp4 0~6초·6~9초 그대로"라고만 적어 agy가 정적 레이아웃으로 해석했다. 이번엔 프레임별 상태·스크롤 구간·수치를 명시한다
open:
  - none
---

# HOTFIX16 — 파트너스 히어로 스크롤 시퀀스 + 레인보우 단어 잘림 (2026-09-07)

## 사실(클로드 확인)
- `HeroCollage.tsx:30,89`에 `useReducedMotion`과 회전 각도만 있고 `motion.`·`useScroll` 없음 → 카드 6장이 정적. `WalletCard.tsx:52-58`만 스크롤 진행에 따라 y 40→0·opacity(단순 페이드).
- `tokens.portrait.css:135-141` `.rainbow-word`가 `background-clip: text` + italic인데 `h1`이 `leading-[1.15]`(`HeroCollage.tsx:138`)라 이탤릭 하단(료의 받침)이 라인 박스에 잘린다(사장님 스크린샷).
- 레퍼런스(`Downloads/렌탈.mp4`, 21.8s, 클로드 프레임 실측): **0~4초** 흩어진 사진 카드 6장 + 중앙 헤드라인 → **4~5초** 스크롤과 함께 카드들이 중앙으로 날아와 한 장의 "보드" 카드(3열 그리드, 흰 라운드 24px, 그림자) 안으로 쏙 들어가고 헤드라인은 위로 밀려 사라짐 → **5~7초** 보드가 위로 빠지며 아래에서 **오렌지 가죽 지갑**이 올라오고 지갑 정면 금액이 0에서 목표값까지 카운트업, 지갑 하단 슬롯에 카드가 슬라이드 → 이후 일반 섹션 스크롤.

## 설계(클로드 확정 — 선택지 없음)
1. `HeroScrollSequence.tsx` 신설: 높이 `260vh`의 트랙 안에 `position: sticky; top: 0; height: 100dvh` 스테이지. `useScroll({ target: trackRef, offset: ["start start", "end end"] })`의 `scrollYProgress`(0~1)를 세 구간으로 사용.
   - **구간 A (0 → 0.35) 모임**: 카드 6장(`HeroCollage`의 기존 6장 = R2 누끼 4 + 정적 2)이 각자의 시작 위치(현재 흩어진 좌표·회전)에서 중앙 보드의 그리드 슬롯(3열×2행, 슬롯 폭 `min(26vw, 180px)`)으로 `x·y·rotate·scale` 보간. 헤드라인·서브·CTA는 `opacity 1→0`, `y 0→-40`. 보드 컨테이너(흰 카드, 라운드 24px, `--shadow-subtle`)는 `opacity 0→1`, `scale .92→1`, 진행 0.2부터 등장.
   - **구간 B (0.35 → 0.7) 지갑**: 보드 `y 0→-60vh`, `scale 1→.9`, `opacity 1→0`(0.55에서 완전 소멸). `WalletCard`(기존 컴포넌트 재사용, 시나리오 화살표 유지)가 `y 60vh→0`, `opacity 0→1`. 금액 카운트업은 `useTransform(progress,[0.45,0.7],[0,target])` → `Math.round`·천단위 콤마, target = 현재 시나리오의 `computePayout` 값(기존 로직). 카드 슬롯의 카드는 `y 24→0`(0.6~0.7).
   - **구간 C (0.7 → 1) 유지**: 지갑 고정, 스크롤이 끝나면 sticky가 풀리고 "예시: 이렇게 추천하면" 이하 기존 섹션이 이어진다(기존 `WalletCard` 섹션 위치는 이 시퀀스 안으로 이동, 중복 렌더 금지).
   - 스크롤이 위로 되돌아가면 역재생(모두 progress 기반이므로 자동).
2. `prefers-reduced-motion`이면 트랙 높이 `auto`, 구간 없이 **최종 상태 2개를 정적으로 순서대로** 렌더(헤드라인+흩어진 카드 → 아래에 지갑). 카운트업 없음.
3. 375px: 슬롯 폭 `min(26vw, 180px)` → 3열 보드가 화면 안에 들어오게(보드 폭 ≤ 92vw). 데스크톱 1280px: 보드 폭 최대 640px.
4. **레인보우 단어 잘림**: `.rainbow-word`에 `display: inline-block; padding: 0 .04em .12em; margin-bottom: -.12em; line-height: 1.25` 추가(배경 클립 영역을 하단으로 확장), `h1`은 `leading-[1.2]`. 375·1280 두 폭에서 "수수료" 하단이 잘리지 않는 스크린샷.
5. 성능: `will-change: transform`은 카드·보드·지갑에만, `useTransform`만 사용(리렌더 없이 MotionValue 바인딩). 60fps 목표 — Playwright `page.evaluate`로 rAF 100프레임 동안 평균 프레임 시간 REPORT.
6. 테스트: (a) reduced-motion 시 sticky 트랙 미렌더·정적 2상태 (b) progress 0 / 0.35 / 0.7 / 1에서 카드·보드·지갑의 `opacity` 목표값(MotionValue를 직접 set 하여 검사) (c) 카운트업 target이 `computePayout` 결과와 일치 (d) `.rainbow-word` computed `padding-bottom` > 0.
7. 스크린샷 375px: progress 0·0.35·0.7 세 장 + 1280px 1장. 클로드가 판정.

## 공통 규칙
재해석 금지. push 금지. 세컨드브레인 접근 금지. 대화형 명령 금지. 테스트 삭제·약화 금지. 목업 HTML 스크린샷 금지(실제 앱 dev 서버). 기존 `WalletCard` 시나리오·`computePayout`·트래킹(`track`) 로직 변경 금지. 커밋 제목 `HOTFIX16: 파트너스 히어로 스크롤 시퀀스(카드 모임→지갑 카운트업) + 레인보우 단어 잘림 정정`. REPORT 원문.

---
intent: 직전 배치(10e867e, HERO1)가 잘못됐다 — 카드의 흩뿌림 시작 위치(startX/startY)를 0으로 없애버려서, 카드들이 "가장자리에 흩어진 모습"이 아니라 스크롤 0부터 이미 화면 중앙(보드/최종 수렴 위치)에 모여서 헤드라인 텍스트와 정면으로 겹쳐버렸다(사장님이 스크린샷으로 지적). 진짜 원인은 흩뿌림 자체가 아니라, 카드를 감싸는 max-w-[640px] overflow-x-clip 컨테이너가 흩어진 위치(데스크톱 기준 최대 ±780px)를 잘라내던 것이었다(codex가 처음부터 정확히 지적한 부분인데, 클로드가 잘못 판단해서 흩뿌림 자체를 없앴다). 이번엔 흩뿌림을 복원하고, 클리핑 컨테이너를 없애서 카드가 원래 의도대로 헤드라인 주변 가장자리에 보이게 고친다.
risk: medium (직전 배치의 실수를 정정하는 배치, 프로덕션에 이미 나가 있는 버그를 고친다)
owns:
  - client/src/components/HeroScrollSequence.tsx
  - client/src/components/HeroScrollSequence.test.tsx
owns_source: 클로드가 프로덕션 스크린샷(사장님 제공)으로 직접 확인함 — 6개 카드가 3x2 그리드로 화면 중앙에 뭉쳐서 "상담만 연결해도 쌓이는 수수료" 헤드라인과 겹쳐 텍스트가 안 읽힘. 원인은 직전 배치(커밋 10e867e)에서 HeroScrollSequence.tsx의 HeroMotionCard startX/startY/startRot를 전부 0으로 고정한 것 — 이러면 progress 0부터 카드가 이미 보드(최종 수렴 위치, 화면 중앙)에 있게 됨. heroLayout.ts:86-95의 getHeroCardSlots 데스크톱(1280 기준) 값이 x: -520~520, y: -240~265로 원래는 화면 가장자리에 넓게 흩어지도록 설계돼 있었음(1920px 뷰포트 환산 시 최대 약 ±780px). HeroScrollSequence.tsx:179의 카드 보드 wrapper(max-w-640px, overflow-x-clip)가 이 흩어진 위치(±320px를 넘는 부분)를 전부 잘라내서 안 보이게 만들었던 것이 진짜 근본 원인(코드베이스에 이미 있던 문제, HERO1 배치 전부터 있었음) — HERO1에서 클로드가 이 클리핑 문제를 고치는 대신 흩뿌림 자체를 지워버려서 이번 회귀가 생겼다.
verify: npx tsc --noEmit && npx vitest run && npm run build && npm run harness
attempt: 1
prior_failure:
  - "attempt 없음(이 파일 자체는 새 계약), 단 직전 배치(HERO1, 10e867e)가 흩뿌림 시작 위치를 0으로 없애 카드가 센터에서 헤드라인과 겹치는 회귀를 만들었다. 이번엔 흩뿌림 자체는 복원하고, 그 흩뿌림이 보이게 클리핑 컨테이너를 없애는 방식으로 고친다 — 같은 실수(흩뿌림을 지우는 방식) 반복 금지."
open:
  - none
---

# HERO2 — 카드 흩뿌림 복원 + 클리핑 제거로 헤드라인 겹침 수정

## 할 일

### 1. 흩뿌림 시작 위치 복원 — `HeroScrollSequence.tsx`의 HeroMotionCard 호출부(184번 줄 근처)
직전 배치가 `startX={0} startY={0} startRot={0}`으로 고정한 것을
```
startX={slot.x - bSlot.x} startY={slot.y - bSlot.y} startRot={slot.rot}
```
로 원상복구해라(`slot`/`bSlot` 변수는 이미 182-183번 줄에 있다).

### 2. 카드 보드 wrapper의 클리핑 제거 — `HeroScrollSequence.tsx:179` 근처
```
<motion.div style={{ y: boardY, scale: boardScale, willChange: "transform" }} className="absolute inset-x-0 mx-auto w-full max-w-[92vw] sm:max-w-[640px] z-20 pointer-events-none flex items-center justify-center overflow-x-clip">
```
에서 `overflow-x-clip` 클래스만 제거해라(다른 클래스는 그대로 — `max-w-[640px]`도 그대로 둔다, 이건 "보드"(최종 수렴 위치 배경 사각형)의 너비일 뿐이고 카드 자체는 이 안에서 absolute하게 배치되는 게 아니라 grid 안에서 x/y transform으로 더 넓게 튀어나가는 구조다). 상위 `<section>`(162번 줄)과 sticky wrapper(168번 줄)에는 이미 각자 `overflow-hidden`/`overflow-x-clip`이 있어서 카드가 뷰포트 자체를 벗어나 가로 스크롤을 만드는 일은 없다 — 이 안쪽 640px 래퍼의 클리핑만 제거하면 된다.

### 3. `boardOpacity`는 그대로 둔다
직전 배치에서 `[0, 0.56, 0.62, 1], [1, 1, 0, 0]`로 바꾼 것은 올바른 변경이다(보드 배경 사각형이 처음부터 보이는 것 자체는 문제가 아니었다) — 건드리지 마라.

### 4. 테스트 파일 확인 — `HeroScrollSequence.test.tsx`
직전 배치가 `boardOpacity.get()` 관련 기대값을 0→1로 고친 부분은 그대로 유지한다(3번 항목과 일치). `startX`/`startY` 복원과 관련된 테스트가 있으면(카드 초기 위치를 0으로 기대하는 assertion) 원래 동작(흩어진 위치)에 맞게 다시 고쳐라 — 없으면 그대로 둬도 된다.

## 검증
`npx tsc --noEmit && npx vitest run && npm run build && npm run harness` 전부 exit 0. 파이프로 감싸지 마라. **verify에 브라우저/스크린샷 지시는 넣지 않는다 — CLI 명령만.**

## 하지 말 것
- `startX`/`startY`/`startRot`를 다시 0으로 고정하지 마라(직전 배치의 실수를 반복하는 것이다).
- `getHeroCardSlots`/`getBoardCardSlots`(heroLayout.ts)의 좌표 값 자체는 건드리지 마라 — 클리핑만 제거하면 원래 좌표로 정상 작동한다.
- `client/src/index.css`의 `hero-card-float` 애니메이션(직전 배치에서 추가됨)은 건드리지 마라 — 문제와 무관하다.
- `git push` 금지. 세컨드브레인 금고 접근 금지.

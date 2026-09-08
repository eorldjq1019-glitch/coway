---
intent: 사장님 지적(2026-09-08) — 휴대폰 카카오톡 인앱 브라우저에서 파트너스 히어로 애니메이션이 아예 동작하지 않는다(카드 6장 모이는 것, 카드가 지갑에 꽂히는 것 둘 다). 데스크톱 크롬·모바일 에뮬레이션·카카오톡 UA 위장으로는 재현되지 않아 원인이 UA가 아니라 인앱 웹뷰의 뷰포트·엔진 특성이다. 원인 후보를 한 번에 방어하고, 그래도 실패하면 현장에서 원인을 볼 수 있는 진단 오버레이(?diag=1)를 남긴다
risk: medium
owns:
  - partners-recruiting/client/src/components/HeroScrollSequence.tsx
  - partners-recruiting/client/src/components/HeroScrollSequence.test.tsx
  - partners-recruiting/client/src/components/heroLayout.ts
  - partners-recruiting/client/src/components/heroLayout.test.ts
  - partners-recruiting/client/src/components/HeroDiagOverlay.tsx
  - partners-recruiting/client/src/components/HeroDiagOverlay.test.tsx
  - _prod_batches/P4/**
verify: cd partners-recruiting && node ../customer-home/scripts/check-artifacts.mjs P4 && npm run check && npm test -- --run && npm run build && python ../_prod_batches/P4/check_hero_fallback.py
attempt: 1
prior_failure:
  - 카카오톡 UA만 바꾼 재현(_prod_batches/P4/repro_kakao.py)은 정상 동작했다. UA 분기·기기 판별로 고치지 말 것. 뷰포트 단위(dvh)·초기 측정 시점·스크롤 진행률 소스 세 가지를 방어한다
open:
  - 실제 원인은 사장님 단말에서 ?diag=1로 확인해야 확정된다. 이 배치는 원인 확정 없이도 안전하게 동작하도록 만드는 것이 목표다
---
# P4 — 인앱 브라우저에서 히어로 시퀀스 방어

## 공통 규칙
재해석 금지. 미커밋 변경 원복 금지. push 금지. 세컨드브레인 접근 금지. 이미지 수정 금지. UI 기준 375px. 검증 포그라운드. 커밋 1개 `P4: 히어로 시퀀스 인앱 브라우저 방어(vh 폴백·재측정·스크롤 폴백) + 진단 오버레이`. REPORT는 명령 출력 원문.

## 사실(클로드 확인)
- `HeroScrollSequence.tsx:126` `useScroll({ target: trackRef, offset: ["start start", "end end"] })`로 진행률을 만든다. `:148` 트랙 `h-[200vh]`, 그 안 sticky 컨테이너 `h-[100dvh]`.
- `:138` `shouldReduceMotion`이면 정적 대체 화면(`hero-scroll-static`)을 렌더한다.
- 프로덕션 실측(375, 일반 UA / 카카오톡 UA): 두 경우 모두 `dvh` 지원 true, reduced false, 트랙 1624px·sticky 812px, 카드 top이 593→537→531→234→278로 정상 이동. **즉 UA로는 재현 불가.**

## 원인 후보(셋 다 방어한다)
1. **dvh 미지원 웹뷰**(안드로이드 시스템 웹뷰 구버전): `h-[100dvh]`가 무효가 되어 sticky 컨테이너 높이가 0/auto로 무너진다.
2. **초기 측정 시점**: 인앱 브라우저는 상·하단 툴바가 뜨면서 로드 직후 뷰포트 높이가 바뀐다. 마운트 시점 측정이 stale이 되면 진행률이 0에 고정될 수 있다.
3. **진행률 소스**: 웹뷰가 스크롤 컨테이너를 문서가 아닌 래퍼로 잡으면 `useScroll`이 값을 못 받는다.

## 할 일
1. **뷰포트 단위 폴백**: sticky 컨테이너의 높이를 클래스 `h-[100vh]`(폴백)와 인라인 `style={{ height: "100dvh" }}`를 **함께** 준다. `CSS.supports("height","100dvh")`가 false면 인라인을 붙이지 않는다(무효 값으로 덮어쓰지 않게). 트랙은 `h-[200vh]` 유지.
2. **재측정**: `window.addEventListener("resize" | "orientationchange")`와 `window.visualViewport`의 `resize`에서 트랙 높이를 다시 읽어 진행률 계산에 쓰는 상태(`trackMetrics`)를 갱신한다. `load` 이후 300ms·1200ms 두 번 강제 재측정(툴바 접힘 대응).
3. **진행률 폴백**(핵심): `heroLayout.ts`에 순수 함수 `computeScrollProgress(scrollY, trackTop, trackHeight, viewportH)` 추가 — `clamp((scrollY - trackTop) / max(1, trackHeight - viewportH), 0, 1)`. `HeroScrollSequence`에서 `useScroll`의 `scrollYProgress`를 구독하되, **마운트 후 첫 스크롤 이후에도 값이 계속 0이면**(스크롤이 60px 이상 일어났는데 진행률 변화가 0.001 미만) 자체 스크롤 리스너(`passive: true`)로 위 함수를 써서 진행률 MotionValue를 직접 `set`한다. 전환은 1회만, 되돌리지 않는다. `progressOverride`가 주어지면 지금처럼 그것을 그대로 쓴다(테스트 경로 유지).
4. **진단 오버레이** `HeroDiagOverlay.tsx`: `location.search`에 `diag=1`이 있을 때만 렌더. 화면 상단에 반투명 박스로 `dvh 지원 / reduced-motion / 트랙 높이 / sticky 높이 / innerHeight / visualViewport 높이 / scrollY / progress / 진행률 소스(useScroll|fallback)`를 실시간 표시하고, 값 전체를 클립보드에 복사하는 버튼 1개. **`diag=1`이 없으면 DOM에 아무것도 넣지 않는다**(번들 크기 영향 최소화를 위해 `React.lazy` + 동적 import).
5. 테스트:
   - `heroLayout.test.ts`: `computeScrollProgress` 6케이스(트랙 위/시작/중간/끝/아래, trackHeight ≤ viewportH인 퇴화 케이스에서 0 반환).
   - `HeroScrollSequence.test.tsx`: 기존 테스트 삭제 금지. (a) `scrollYProgress`가 0 고정인 목 상황에서 스크롤 200px 발생 → 진행률이 0보다 커진다(폴백 작동), (b) 정상 상황에서는 폴백으로 전환되지 않는다, (c) `dvh` 미지원 목에서 sticky 인라인 height가 붙지 않는다.
   - `HeroDiagOverlay.test.tsx`: `?diag=1`일 때만 렌더, 없으면 null.
6. **게이트** `_prod_batches/P4/check_hero_fallback.py`(vite preview + Playwright chrome, 375·1280):
   - (a) 정상 상태: 진행률 0·0.3·0.5·0.7·1.0에서 슬롯 카드 top이 P2-FIX 때와 같은 연속 경로(인접 변화 ≤ 0.08·vh).
   - (b) **dvh 미지원 시뮬레이션**: `addInitScript`로 `CSS.supports`를 감싸 `height/100dvh` 질의에 false를 반환시킨 뒤 같은 측정 → 카드가 여전히 진행률에 따라 이동하고, sticky 컨테이너 높이가 뷰포트 높이의 90% 이상.
   - (c) **useScroll 무력화 시뮬레이션**: `addInitScript`로 `Element.prototype.getBoundingClientRect`를 트랙 요소에 한해 고정값(top 0, height 0)으로 돌려주는 대신, 더 안전하게 **트랙 요소에 `data-force-fallback="1"`을 심고 코드가 그 속성이 있으면 폴백 경로를 쓰도록** 한다(3번 구현 시 이 속성을 인정할 것) → 폴백 경로에서 카드 경로가 (a)와 ±40px 이내로 일치.
   - (d) `?diag=1`로 접속 시 오버레이가 보이고 `dvh`·`progress` 항목 텍스트가 존재. `diag` 없으면 오버레이 요소 0개.
   - 콘솔 error 0, 스크린샷 12장 `_prod_batches/P4/shots/`.

## 0단계 — 산출물 명세 등록(클로드가 확정한 값, 한 글자도 바꾸지 말 것)
`_prod_batches/ARTIFACTS.json`에 아래 `P4` 키를 **그대로** 추가한다(다른 키는 손대지 않음, BOM 없이 indent 2 유지). 이 값은 클로드가 정한 검수 기준이므로 완화·삭제·정규식 수정 금지. 통과가 어려우면 명세를 고치지 말고 REPORT에 사유를 적고 중단한다.
```json
"P4": {
  "files": ["_prod_batches/P4/REPORT.md", "_prod_batches/P4/check_hero_fallback.py",
            "partners-recruiting/client/src/components/HeroDiagOverlay.tsx",
            "partners-recruiting/client/src/components/HeroDiagOverlay.test.tsx"],
  "grep": [["partners-recruiting/client/src/components/heroLayout.ts", "export function computeScrollProgress"],
           ["partners-recruiting/client/src/components/heroLayout.test.ts", "computeScrollProgress"],
           ["partners-recruiting/client/src/components/HeroScrollSequence.tsx", "computeScrollProgress"],
           ["partners-recruiting/client/src/components/HeroScrollSequence.tsx", "visualViewport"],
           ["partners-recruiting/client/src/components/HeroScrollSequence.tsx", "CSS.supports"],
           ["partners-recruiting/client/src/components/HeroScrollSequence.tsx", "h-\\[100vh\\]"],
           ["partners-recruiting/client/src/components/HeroScrollSequence.tsx", "data-force-fallback"],
           ["partners-recruiting/client/src/components/HeroDiagOverlay.tsx", "diag"],
           ["partners-recruiting/client/src/components/HeroScrollSequence.tsx", "^(?![^]*KakaoTalk|navigator\\.userAgent)[^]*$"],
           ["partners-recruiting/client/src/components/HeroScrollSequence.tsx", "0.22, 0.32"]],
  "wired": [], "absent": ["_prod_batches/P4/patch-artifacts.mjs"], "maxLines": [],
  "minCount": [["_prod_batches/P4/shots", 12]]
}
```

## 금지·허용
- UA 문자열 분기·기기 판별 금지(카카오톡 여부로 코드를 나누지 말 것). 단 `CSS.supports` 기능 탐지는 허용.
- `WalletArt`·`WalletCard`·헤더 수정 금지. `HeroScrollSequence`의 기존 progress 구간 값(0.22/0.32/0.40/0.46/0.62/0.68/0.78) 변경 금지.
- 진단 오버레이는 `diag=1`에서만 동작해야 하며, 기본 번들에 오버레이 코드가 정적으로 포함되면 안 된다(동적 import 필수).

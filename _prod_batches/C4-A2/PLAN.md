---
intent: C4-A(14bba37) 실측 검수 잔여 — (1) 가로 화면(1280·1920)에서 세로 9:16 방 배경이 cover로 잘려 바닥만 거대하게 보임(공간감 소실), (2) 실사 뷰 상단에 같은 힌트 문구가 배너(짙은 pill)와 페이드 pill로 2중 표시(C3에서 원인만 적고 제거 안 됨), (3) 누끼가 바닥선에 "서 있다"기보다 떠 보임 — 바닥 그림자가 너무 옅고 인덕션·비데처럼 면 위 제품은 접지선이 안 맞음
risk: low
owns:
  - customer-home/client/src/components/home/1an/ShowroomRealsceneView.tsx
  - customer-home/client/src/components/home/1an/ShowroomRealsceneView.css
  - customer-home/client/src/components/home/1an/realsceneTypes.ts
  - customer-home/client/src/components/home/1an/HybridShowroom1An.tsx
  - customer-home/client/src/components/home/1an/*.test.tsx
  - _prod_batches/C4-A2/**
verify: cd customer-home && node scripts/check-artifacts.mjs C4-A2 && npx vitest run && npm run build && npm run harness && python ../_prod_batches/C4-A2/check_realscene_layout.py
attempt: 1
prior_failure:
  - C4-A 게이트는 375·683·1280 세로 기준 rect만 재서 가로 화면의 과도한 크롭·힌트 2중 표시를 못 잡았다. 이번엔 배경 이미지의 보이는 비율(자연 높이 대비)과 힌트 문구 DOM 개수를 잰다
open:
  - none
---
# C4-A2 — 실사 뷰 가로 화면 배경·힌트 중복·접지감 (2026-09-08)

## 사실(클로드 확인, `_prod_batches/C4-A/shots/apt84-air.png`(1280) 등)
- 1280×800에서 `.realscene-room-bg`(768×1376)가 `object-fit: cover`라 세로 60% 이상이 잘리고 바닥 마루만 남는다. 375에서는 정상.
- 실사 뷰 상단: `HybridShowroom1An.tsx` `.showroom-hint-banner`(fixed, 짙은 pill)와 `ShowroomRealsceneView.tsx` `.mobile-swipe-hint-pill`(페이드)이 같은 문구를 동시에 표시.
- 누끼 바닥 그림자 `radial-gradient` opacity .45·높이 6%가 배경 밝기에서 거의 안 보임. 인덕션은 상판 평면과 접지선이 어긋나 떠 보임.

## 할 일
1. **가로 화면 배경**: 무대 가로/세로비가 1보다 크면(`matchMedia("(min-aspect-ratio: 1/1)")`) 배경을 **두 겹**으로: 뒤 겹 = 같은 이미지 `object-fit: cover; filter: blur(18px) brightness(.7); transform: scale(1.1)`(레터박스 채움), 앞 겹 = 같은 이미지 `object-fit: contain; object-position: center bottom`, 최대 폭 `min(100%, 100vh * 9/16 * 1.15)`, 가운데 정렬. 세로 화면은 지금처럼 cover 한 겹. 누끼·그림자는 앞 겹 rect 기준으로 배치(바닥선 비율은 앞 겹 높이에 적용).
2. **힌트 중복 제거**: 실사 뷰에서는 `showroom-hint-banner`를 렌더하지 않는다(도면 뷰 전용). `.mobile-swipe-hint-pill`만 남기고 3.5초 후 페이드아웃, 이후 세션 동안 재표시 안 함(`sessionStorage`).
3. **접지감**: 바닥 그림자 opacity .45→.6, 높이 6%→8%, 색 `rgba(0,0,0,.55)` 중심 → 투명, `filter: blur(6px)`. 면 위 제품(induction·bidet·softener·humidifier·food-waste)은 그림자를 **접촉면 형태**로: 높이 3%, 폭 누끼의 95%, opacity .5. 누끼에 `drop-shadow(0 6px 10px rgba(0,0,0,.25))` 추가. 인덕션 floorLine 0.62→**0.66**, 비데 0.70→**0.72**(상판·변기 접촉선에 맞춤 — 1280 스크린샷 기준).
4. 게이트 `check_realscene_layout.py`(vite preview + Playwright chrome): 375×812·1280×800·1920×1080 × 정수기·인덕션·비데 — (a) 가로 화면에서 앞 겹 배경의 표시 높이 ≥ 무대 높이의 90%이고 폭 ≤ 무대 폭(잘림 없음), 세로 화면에서 cover 한 겹 (b) 힌트 문구("좌우: 가전 이동") DOM 요소가 정확히 1개, 4초 후 0개(opacity 0 또는 미렌더) (c) 누끼 하단 y가 floorLine ±3% (d) 스크린샷 9장 → `shots/`.

## 규칙
재해석 금지. push 금지. 세컨드브레인 접근 금지. 대화형 명령 금지. 테스트 삭제·약화 금지. 이미지 수정 금지. 검증 포그라운드. 커밋 1개 `C4-A2: 실사 뷰 가로 화면 배경 2겹(블러 채움+contain), 힌트 중복 제거, 접지 그림자 강화`. REPORT 원문.

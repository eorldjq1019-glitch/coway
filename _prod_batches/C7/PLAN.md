---
intent: 사장님 지적 4건(2026-09-08, 711px 데스크톱 창 + 375) — (1) 실사 뷰 공기청정기가 화면을 덮을 만큼 크다(375에서 img 572px, x=−100 → 화면 밖), (2) "라인업" 시트의 모델 카드 줄이 24px로 눌려 사진이 다 잘린다, (3) 데스크톱(마우스)에서 위아래 스와이프가 없다, (4) 다가구 스탠드 정수기가 하단 카드와 겹치고 인덕션이 상판보다 살짝 높다
risk: medium
owns:
  - customer-home/client/src/components/home/1an/roomAnchors.ts
  - customer-home/client/src/components/home/1an/roomAnchors.test.ts
  - customer-home/client/src/components/home/1an/ShowroomRealsceneView.tsx
  - customer-home/client/src/components/home/1an/*.test.tsx
  - customer-home/client/src/components/home/1an/MobileProductModelSheet.tsx
  - customer-home/client/src/hooks/useProductZoom.ts
  - customer-home/client/src/hooks/useProductZoom.test.ts
  - _prod_batches/C7/**
verify: cd customer-home && node scripts/check-artifacts.mjs C7 && npx vitest run && npm run check && npm run build && npm run harness && python ../_prod_batches/C7/check_realscene_all.py
attempt: 1
prior_failure:
  - C6/C6-B는 앵커가 있는 4종(정수기·비데·인덕션·연수기)만 봤다. 앵커 없는 12종은 레거시 `getUniformScale`(스테이지 높이 72%)로 떨어져 거대하게 렌더됐다. 이번엔 **16종 × 3주거형 전부** 게이트로 측정한다
open:
  - none
---
# C7 — 실사 뷰 전 카테고리 앵커, 라인업 시트 잘림, 마우스 스와이프, 84a 폴리시

## 공통 규칙
재해석 금지. 미커밋 변경 원복 금지. push 금지. 세컨드브레인 접근 금지. 이미지·배경·매니페스트 수정 금지. UI 기준 375px(+ 711×897 데스크톱 창). REPORT는 명령 출력 원문. 검증 포그라운드(백그라운드 대기 금지). 커밋 1개 `C7: 실사 뷰 16종 앵커 전량, 라인업 시트 카드 줄 잘림 정정, 마우스 드래그 스와이프, 84a 스탠드·인덕션 앵커`.

## 사실(클로드 확인, 프로덕션 599b1b0 실측 + 코드)
- `roomAnchors.ts:61-78 resolveAnchor`: `ROOM_ANCHORS`에 키가 없으면 `{bottomY:78, centerX:50, widthPct:null}` 반환 → `ShowroomRealsceneView.tsx:109`가 `widthPct===null`이면 레거시 `getUniformScale(…, stageBox)`(shared/productImageBBox.ts:66, 스테이지 높이 72% 목표)로 분기. 앵커 있는 슬러그: bidet·induction·purifier·purifier-stand·softener(×3주거형)만. `rooms.manifest.json` 슬러그 16종: air, aircon, bed-frame, bidet, dehumidifier, food-waste, humidifier, induction, massage, massage-bed, mattress, onebody, purifier, purifier-stand, softener, style.
- 실측(원룸 공기청정기, `.realscene-product-img.is-tall`): 375×812에서 img 572×572, left −100 / 711×897에서 547×547(스테이지 폭 77%).
- `MobileProductModelSheet.tsx:100` `<div className="flex gap-2 py-3 overflow-x-auto">` 실측 height 24(=py-3 패딩만), scrollHeight 114. 부모 `.mobile-model-sheet-container`(max-height 85vh, overflow-y auto)의 flex 자식으로 **shrink**돼 눌림. 375·711 모두 동일.
- `useProductZoom.ts`: 스와이프는 touch 이벤트에서만 판정(127-131), 마우스는 wheel→줌만(162-179). 데스크톱 창에서 위아래 스와이프 불가.
- `roomAnchors.ts:16` `apt84-induction {61,50,45}`, `:22` `apt84-purifier-stand {90,30,22}`. 하단 카드(`.capsule…`, CSS 205행 `bottom: calc(74px + safe-area + 12px)`)가 스테이지 하단 약 12%를 덮음 → bottomY 90은 카드 뒤로 들어간다.

## 할 일(순서대로, 각 단계 후 테스트 통과 상태 유지)
1. **앵커 전량**: `ROOM_ANCHORS`에 아래 값을 추가(기존 15키 유지, 2번 항목 2키만 수정). 값은 클로드 확정 — 바꾸지 말 것.
   | slug | studio | tworoom | apt84 |
   |---|---|---|---|
   | air | 84/30/24 | 84/32/22 | 83/28/20 |
   | aircon | 40/50/40 | 38/50/38 | 36/50/36 |
   | bed-frame | 80/50/62 | 78/50/60 | 78/50/58 |
   | dehumidifier | 84/32/18 | 84/30/18 | 83/28/16 |
   | food-waste | 74/50/16 | 72/50/15 | 70/50/14 |
   | humidifier | 76/45/14 | 74/45/14 | 72/45/13 |
   | massage | 86/45/40 | 86/48/38 | 85/50/36 |
   | massage-bed | 82/50/58 | 80/50/56 | 80/50/54 |
   | mattress | 80/50/60 | 78/50/58 | 78/50/56 |
   | onebody | 80/50/60 | 78/50/58 | 78/50/56 |
   | style | 86/70/22 | 86/72/20 | 85/74/18 |
   (형식 bottomY/centerX/widthPct). `resolveAnchor`의 null 폴백을 **삭제**하고, 키가 없으면 `{bottomY:84, centerX:50, widthPct:24}`를 돌려준다(`widthPct: number` 타입으로 좁힘). `ShowroomRealsceneView.tsx:109`의 `getUniformScale` 분기와 import(17행)를 삭제 — 항상 `getAnchoredUniformScale`.
2. **84a 폴리시**: `apt84-purifier-stand` → `{bottomY:82, centerX:28, widthPct:20}`, `apt84-induction` → `{bottomY:65, centerX:50, widthPct:42}`. 테스트 리터럴 갱신.
3. **시트 카드 줄**: `MobileProductModelSheet.tsx:100` 클래스에 `shrink-0` 추가(`flex shrink-0 gap-2 py-3 overflow-x-auto`). 다른 변경 금지.
4. **마우스 드래그 스와이프**: `useProductZoom.ts`에 pointer 이벤트(`pointerdown/pointerup`, `pointerType === "mouse"`만) 추가: 드래그 dx·dy 중 큰 축이 60px 이상이고 `isSwipeAllowed(scale)`이면 touch와 같은 `onSwipeLeft/Right/Up/Down` 호출. 줌 상태에선 무시(기존 touch 규칙과 동일). 텍스트 선택 방지를 위해 wrapper에 `user-select: none`은 **추가하지 말 것**(기존 스타일 유지) — 대신 pointerdown에서 `e.preventDefault()`는 **하지 말고** 드래그 판정만. 테스트: mouse pointer 드래그 dy −80 → onSwipeUp 1회, dx +80 → onSwipeRight 1회, scale 1.5에서는 0회, touch 경로 기존 테스트 유지.
5. **게이트 `_prod_batches/C7/check_realscene_all.py`**(vite preview + Playwright chrome): published 응답을 route로 가로채 **16 슬러그 각 1개 제품**(imageUrl은 `client/public`에 실존하는 누끼 webp 또는 R2 매니페스트 full URL — 실제 로드돼야 함, mock 1×1 금지)으로 mock. 375×812(터치)·711×897(마우스) × 3주거형 × 16카테고리:
   - (a) `.realscene-product-img` rect: width ≤ 0.65×스테이지 폭, left ≥ 스테이지 left, right ≤ 스테이지 right, bottom이 스테이지 높이의 35%~93% 사이.
   - (b) 84a 스탠드 정수기 bottom < 하단 카드(`.capsule-info-toggle-btn`의 조상 카드) top − 4px.
   - (c) 라인업 시트 열고 `overflow-x-auto` 줄 height ≥ 100, 첫 카드 이미지 naturalWidth > 0·rect 높이 ≥ 80.
   - (d) 711 마우스: 스테이지에서 pointer 드래그 (0,−120) → 시트 열림(`.mobile-model-sheet-container` 존재), 드래그 (+120,0) → 카테고리 이전으로 변경.
   - 콘솔 error 0. 스크린샷: 375 3주거형×16 = 48장 → `_prod_batches/C7/shots/`, 컨택트 시트 `_prod_batches/C7/contact_375.png`(PIL, 6열 그리드, 각 셀에 `housing-slug` 라벨). REPORT에 (a) 표 96행 원문.
6. 테스트: `roomAnchors.test.ts` — 48키 전부 리터럴 단언(표 그대로), null 폴백 없음, 미지 슬러그 기본값. `ShowroomRealsceneView` 테스트에서 `getUniformScale` 참조 0.

## 금지·허용
- 배경 이미지·`rooms.manifest.json`·`productImageBBox.json` 수정 금지. 단, 게이트가 스테이지 rect를 읽기 위해 `data-testid="realscene-stage"`를 스테이지 요소에 **추가하는 것은 허용**.
- `_prod_batches/C6*/**` 수정 금지. `_prod_batches/C7/measure_sheet.py`·`measure/`는 클로드 산출물 — 수정 금지.
- 표의 값이 어색해 보여도 바꾸지 말고 REPORT에 의견만 적을 것(값 확정은 클로드가 컨택트 시트를 보고 한다).

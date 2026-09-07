---
intent: 사장님 실기기 확인(2026-09-08) — (1) 비데가 변기 앞에 떠 있음: 고정 비율(floorLine)로는 방 사진마다 다른 변기·상판 위치를 못 맞춘다 → 사진별 앵커 표, (2) 콘솔 "Unable to preventDefault inside passive event listener" 45건: `useProductZoom`이 React onWheel/onTouch에서 preventDefault 호출 → non-passive 직접 리스너, (3) 배경 톤 불일치(원룸 욕실은 실사, 나머지는 렌더) → 마스터/정식검수 판으로 교체
risk: medium
owns:
  - customer-home/client/src/hooks/useProductZoom.ts
  - customer-home/client/src/hooks/useProductZoom.test.ts
  - customer-home/client/src/components/home/1an/realsceneTypes.ts
  - customer-home/client/src/components/home/1an/roomAnchors.ts
  - customer-home/client/src/components/home/1an/roomAnchors.test.ts
  - customer-home/client/src/components/home/1an/ShowroomRealsceneView.tsx
  - customer-home/client/src/components/home/1an/ShowroomRealsceneView.css
  - customer-home/client/src/components/home/1an/*.test.tsx
  - customer-home/client/public/assets/rooms/rooms.manifest.json
  - _prod_batches/C6/**
verify: cd customer-home && node scripts/check-artifacts.mjs C6 && npx vitest run && npm run check && npm run build && npm run harness && python ../_prod_batches/C6/check_anchors.py
attempt: 1
prior_failure:
  - C4-A2·C4-C는 카테고리 상수(floorLine)로 위치를 정해 사진별 차이를 못 맞췄다. 위치는 **사진(주거형×카테고리) 단위**로 정한다
open:
  - none
---
# C6 — 사진별 앵커·passive 리스너·배경 톤 (2026-09-08)

## 사실(클로드 확인)
- 사장님 375px 스크린샷: 원룸 욕실에서 비데 누끼가 변기 시트 앞·아래(y≈55~70%)에 떠 있음. `getFloorLine("bidet")=0.72`는 다가구 기준값.
- 콘솔: `Unable to preventDefault inside passive event listener` ×45, 출처 `vendor-react`. `useProductZoom.ts:147,159,162`가 React `onWheel`/`onTouchMove`(브라우저가 passive로 등록)에서 `e.preventDefault()`.
- 격자 실측(클로드, `_prod_batches/C4/anchor_sheet.png`, 이미지 폭·높이 대비 %):

| 방 | 제품 하단 y | 중심 x | 제품 폭 | 비고 |
|---|---|---|---|---|
| studio-bidet | 72 | 77 | 22 | 시트 위(배경을 마스터 원룸_욕실로 교체함 — 클로드 커밋, 이 값이 새 배경 기준) |
| tworoom-bidet | 62 | 52 | 36 | 시트 위 |
| apt84-bidet | 67 | 53 | 22 | 변기가 멀어 작음 |
| studio-induction | 79 | 45 | 55 | 상판 |
| tworoom-induction | 71 | 60 | 45 | 상판(사선) |
| apt84-induction | 61 | 50 | 45 | 아일랜드 상판 |
| studio-purifier | 82 | 40 | 28 | 상판(탁상형) |
| tworoom-purifier | 80 | 40 | 28 | 상판 |
| apt84-purifier | 64 | 55 | 18 | 아일랜드 바 |
| tworoom-purifier-stand | 88 | 35 | 24 | 바닥(스탠드형) |
| studio-softener | 60 | 45 | 10 | 샤워 수전 옆 벽(새 마스터 배경 기준) |
| tworoom-softener | 69 | 25 | 12 | 벽 |
| apt84-softener | 73 | 40 | 12 | 벽 |
| 그 외(바닥 제품) | floorLine 0.78 | 50 | C4-C 목표 크기 | 기존 |

## 할 일
1. **`roomAnchors.ts`**: 위 표를 `ROOM_ANCHORS: Record<"<housing>-<slug>", { bottomY: number; centerX: number; widthPct: number }>`로. `resolveAnchor(housing, slug, isStandType)` → 표 값, 없으면 `{ bottomY: 78, centerX: 50, widthPct: null }`(null이면 C4-C 목표 크기 유지). 앵커의 `widthPct`가 있으면 **그 방에서는 bbox 기준 폭을 이 값으로**(카테고리 목표 대신) — 같은 카테고리 안 모델 간 균일성은 유지된다(같은 방에서는 같은 폭).
2. 실사 뷰: 누끼 컨테이너를 `left: centerX%; bottom: (100-bottomY)%; transform: translateX(-50%)`로 배경 **앞 겹 rect 기준** 배치(C4-A2의 2겹 구조에서 contain 레이어 rect). 비데·인덕션·정수기(탁상)·연수기는 접촉면 그림자(C4-A2 규격), 바닥 제품은 타원 그림자.
3. **passive 리스너**: `useProductZoom`에서 `onWheel`·`onTouchMove`를 React prop으로 주지 말고 `ref` 요소에 `addEventListener("wheel"|"touchmove", h, { passive: false })`로 등록·해제(cleanup). 배율 1일 때 touchmove는 preventDefault 하지 않음(스와이프 통과). 테스트: 등록 옵션 `{passive:false}` 단언, 배율 1에서 preventDefault 미호출.
4. **배경 톤**: `studio-bidet`·`studio-softener`는 클로드가 이미 마스터 렌더로 교체·커밋했다(`rooms.manifest.json`에 `styleNote: "master-render"`). agy는 나머지 장에 `styleNote`(render/photo)를 이미지 통계(채도 평균·밝기 표준편차)로 채우고 REPORT에 근거 수치 표. 이미지 파일 수정 금지.
5. 게이트 `check_anchors.py`(vite preview + Playwright chrome, 375·683·1280): 표의 13개 방×제품에서 누끼 bbox 하단 y가 앵커 ±3%, 중심 x ±4%, 폭 ±6%; **콘솔 error 0건**(페이지 로드 → 실사 진입 → 좌우 스와이프 2회 → 핀치 1회 후). 스크린샷 13장.
규칙: 재해석 금지. push 금지. 세컨드브레인 접근 금지(파일 생성 포함). 이미지 수정 금지. 검증 포그라운드. 커밋 1개 `C6: 방 사진별 제품 앵커(비데·인덕션·정수기·연수기), 핀치 줌 non-passive 리스너, 배경 톤 표시`. REPORT 원문.

## 6. (사장님 추가) 확대 시 화질 — 실사 뷰는 원본(full) 사용
- 사실: 실사 뷰 누끼가 `*.thumb.webp`(저해상)로 렌더돼 핀치 줌·데스크톱에서 뭉개진다(사장님 스크린샷: 매트리스). 매니페스트에 `full`이 있고 시드는 variants에 `imageUrl(full)`·`thumbUrl`을 둘 다 저장했다.
- 정정: 실사 뷰 `<img>`는 `src=full`, `srcSet="thumb 400w, full 1600w"`, `sizes`는 무대 폭. 로딩 중 `thumb`를 블러 placeholder로 먼저 그리고 full 로드 후 교체(`decoding="async"`). 가전바 32px·라인업 96px은 thumb 유지. `productImageBBox.json` bbox는 비율이라 full에도 그대로 적용.
- 게이트 추가: 실사 뷰 누끼 `currentSrc`가 `.full.webp`로 끝나고 `naturalWidth ≥ 1000`.

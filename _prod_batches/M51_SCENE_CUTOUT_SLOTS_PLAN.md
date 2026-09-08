---
intent: 쇼룸 배경(원룸·투룸·84A 아이소 렌더) 위에 R2 제품 누끼를 CSS 슬롯 방식으로 자연스럽게 배치한다 — 핀 마커("짜친다", 사장님 2026-09-05)를 실제 제품 이미지로 대체. AI 합성은 제품 형태가 변형될 수 있어 배제(사장님 결정: 제품은 똑바로 나와야 한다)
risk: medium
owns:
  - customer-home/shared/sceneSlots.ts
  - customer-home/shared/sceneSlots.test.ts
  - customer-home/client/src/components/home/1an/{ShowroomFloorplanView,ShowroomFloorplanView.css,ScenePlacedProduct,ScenePlacedProduct.css,ScenePlacedProduct.test}.tsx
  - customer-home/client/src/components/home/1an/ShowroomFloorplanView.css
  - customer-home/client/src/components/home/1an/ScenePlacedProduct.css
  - customer-home/client/src/lib/{containRect,pinCollisions}.ts
  - customer-home/client/public/assets/{plan,slide3}_{studio,tworoom,84a}_empty.{jpg,webp}
  - _prod_batches/M51/**
verify: cd customer-home && npm run check && npx vitest run && npm run build && node scripts/check-artifacts.mjs M51 && npm run harness
attempt: 1
prior_failure:
  - none
open:
  - 배경 3장에는 가전이 이미 그려져 있다(원룸 공기청정기, 84A 코웨이 6종 + 영문 라벨 + 도면 삽입). 슬롯은 그 위치를 피해 잡는다. 박힌 가전을 지운 "빈 방" 배경은 **사장님이 원본 렌더 제작자에게 재요청**하거나 별도 승인 후 이미지 편집으로 만든다 — 이 배치에서는 만들지 않는다(파일명만 예약: `plan_*_empty.jpg`가 있으면 우선 사용, 없으면 기존 배경)
---

# M51 — 쇼룸 배경 위 제품 누끼 슬롯 배치 (PE2c 다음)

## 공통 규칙
재해석 금지. 미커밋 변경 원복 금지. push 금지. 세컨드브레인 접근 금지. 375px 기준. REPORT는 명령 출력 원문 + 375px 스크린샷(원룸·투룸·84A 각 1장, 제품 2개 이상 배치 상태).
**금지·허용 짝**: 제품 이미지를 생성·변형하는 것 금지(제품은 R2 누끼 원본 그대로) — 단, **배경 3장의 "빈 방" 버전 제작에는 agy의 이미지 생성/편집 도구 사용을 허용**(아래 0단계). 새 npm 의존성 금지 — 단, 이미 있는 `framer-motion`은 등장 애니메이션에 허용. 배경 원본 수정 금지 — 단, `plan_*_empty.jpg`가 이미 존재하면 그것을 우선 로드하는 분기는 넣는다.

## 사실(클로드 확인 2026-09-05)
- 배경: `client/public/assets/slide3_{studio,tworoom,84a}.jpg`(1280×714, 아이소메트릭 3D) — 주거 선택 카드(`HousingSelectionScreen.tsx:23-25`). 도면 뷰는 `plan_{studio,tworoom,84a}.jpg`(`ShowroomFloorplanView.tsx:75-78`)에 핀(`@shared/floorplanPins`, `resolvePinCollisions`, `mapPinToContainerPercent`)을 올린다.
- 방별 카테고리 렌더 `scene_<room>_<category>.jpg/webp` 94장은 실제 코웨이 모델이 아닌 일반 가전 형태 → 그대로 두되 이 배치의 대상 아님.
- R2 누끼: `shared/productImageManifest.json` 469장, RGBA 투명 배경(모서리 알파 0 확인), `_bg` 접미 78장은 배경 포함이라 제외. 정면 촬영이라 아이소 시점과 다름.
- 클로드 프로토타입(`_prod_batches/PE2_stitch/bg_css_placement_test.png`): 슬롯 좌표 + 높이 비율 고정 + 우측 축소 기울임(skew ≈ -6°) + 바닥 접촉 타원 그림자 + 벽면 연한 그림자 + 따뜻한 색 보정(약 8%)으로 "놓인 것처럼" 보인다. 직접 붙이기(`bg_cutout_test.png` 1·2안)는 스티커처럼 보였다.

## 0단계 — 빈 방 배경 3장 제작(agy, 이 배치의 첫 커밋 전에)
- 대상: `slide3_studio.jpg`·`slide3_tworoom.jpg`·`slide3_84a.jpg`(1280×714)와 `plan_studio.jpg`·`plan_tworoom.jpg`·`plan_84a.jpg`. 각각 `_empty` 접미로 **같은 크기·같은 카메라 각도·같은 가구 배치**에서 **가전만 제거**한 버전을 만든다: 원룸 공기청정기, 투룸 소파 옆 공기청정기, 84A의 코웨이 가전 6종 + 영문 라벨·지시선 + 좌하단 도면 삽입 + "84A ㎡" 텍스트. 침대·소파·식탁·화분·조명·창은 그대로.
- 방법: agy의 이미지 편집 도구로 원본을 입력하고 해당 영역만 지우는 인페인팅(마스크 편집). 전체 재생성으로 방 구조가 바뀌면 **실패**로 간주하고 다시 한다. 판정 기준: 원본과 `_empty`를 겹쳐 가구 외곽이 5px 이내로 일치(REPORT에 원본/결과 나란히 스크린샷), 지운 자리 바닥 마루 결이 이어짐, 새 가전·새 물건 생성 0.
- 출력: `client/public/assets/{slide3,plan}_{studio,tworoom,84a}_empty.jpg`(품질 90, 1280×714) + 같은 이름 `.webp`. 원본 파일은 그대로 둔다(수정 금지).
- 도구가 없거나 3회 시도로 기준을 못 맞추면 그 방은 건너뛰고 REPORT에 "미제작 — 폴백 슬롯 사용"으로 적는다(아래 폴백 규칙). 이 단계 때문에 배치 전체를 멈추지 않는다.

## 설계(클로드 확정)
1. `shared/sceneSlots.ts`: 방 3종 × 슬롯 3~4개. 슬롯 = `{ id, xPct, yPct, heightPct, skewDeg, zIndex, floorShadowScale, allow: category[] }`. 좌표는 배경 원본 1280×714 기준 퍼센트, `containRect`로 컨테이너에 사상(기존 핀과 같은 방식). 초기 좌표(클로드 프로토타입 기준, 원룸): A 책상 옆 바닥 `x 54% y 37% h 21% skew -6 allow purifier·softener` / B 소파 왼쪽 바닥 `x 33% y 44% h 19% allow air·dehumidifier·humidifier` / C 침대 발치 `x 27% y 30% h 14% allow mattress(매트리스는 h 24%·skew 0, 침대 위에 겹침 금지 → 대신 침대 자체 강조 링만)` / D 주방 카운터 `x 70% y 25% h 9% allow induction·onebody·food-waste`. 투룸·84A는 같은 규칙으로 agy가 배경을 보고 3~4개 잡되 **박힌 가전·영문 라벨·도면 삽입과 겹치지 않게**, 각 슬롯 좌표를 REPORT 스크린샷으로 증명. 카테고리별 실제 높이 비율표(정수기 1.0, 공기청정기 0.85, 비데 0.45(변기 위 슬롯만), 연수기 0.9, 인덕션 0.15, 안마의자 1.1, 매트리스는 배치 제외)로 `heightPct`에 곱한다.
2. `ScenePlacedProduct.tsx`: `<img src={baseUrl+thumb}>`(선택된 실제 모델·색상, 없으면 카테고리 첫 이미지)에 `transform: translate(-50%,-100%) skewY(var(--skew)) scaleX(.94)`, `filter: sepia(.08) brightness(.96) saturate(1.05) drop-shadow(6px 4px 6px rgba(20,15,10,.22))`, `::after` 바닥 타원 그림자(`radial-gradient`, 폭 1.5배·높이 .28배, blur 6px, 불투명 .35). 등장은 `framer-motion` y 8→0·opacity, `useReducedMotion` 존중. **탭 타깃 = 제품 자체**(44px 이상, 툴팁은 기존 핀 툴팁 컴포넌트 재사용). 기존 핀 마커는 렌더하지 않되 `AppliancePinConfig`·좌표 데이터는 유지(툴팁·하이라이트 로직 재사용). 핀 충돌 해소는 슬롯이 고정이라 불필요 → `resolvePinCollisions` 호출 제거(함수는 삭제 금지, 다른 호출부 확인).
3. 슬롯보다 선택 제품이 많으면 `allow`가 맞는 빈 슬롯 우선, 없으면 남는 제품은 배경 하단 "더 보기 +N" 칩(파스텔 워시)으로 접는다. 같은 카테고리 2개는 같은 슬롯에 겹치지 않는다.
4. 배경 로드: 빌드 시점에 `_empty` 파일 존재 여부를 `import.meta.glob`으로 확정해 있으면 `_empty`, 없으면 원본을 쓴다(런타임 HEAD 요청 금지). `HousingSelectionScreen`의 `slide3_*`도 같은 규칙.
5. 테스트: `shared/sceneSlots.test.ts`(방마다 슬롯 ≥3, 좌표 0~100, 슬롯 간 최소 거리 8%, allow 카테고리가 매니페스트 15종 안), `ScenePlacedProduct.test.tsx`(선택 색상 이미지 사용, `_bg` 이미지 회피, reduced-motion 시 즉시 표시, 탭 시 툴팁), `ShowroomFloorplanView` 기존 테스트 유지·핀 마커 DOM 0개.

## ARTIFACTS `M51`은 클로드가 등록했다. 커밋 제목 `M51: 쇼룸 배경 제품 누끼 슬롯 배치(핀 대체)`. 375px 스크린샷 3장 필수.

## 추가 2026-09-05 14:30
> `status:` 대체됨 → 14:40 사장님 지시 "안티 시켜서 뽑아라". 아래 0단계로 agy가 만든다. 클로드 로컬 인페인팅 실패 기록만 참고.
- (구) `plan_*_empty.jpg`·`slide3_*_empty.jpg`는 클로드가 이미지 편집으로 제작해 넣는다. 로컬 인페인팅(OpenCV Telea/NS·패치 이동)은 바닥 마루 결이 뭉개지거나 침대·조명이 끌려와 실패했으므로, Gemini 이미지 편집 API(프로젝트 895124647018에서 Gemini API 활성화 필요 — 사장님 클릭)를 쓴다. **agy는 이 파일들을 만들지 않는다.** 파일이 있으면 우선 로드, 없으면 기존 배경.
- 빈 방 파일이 없을 때의 폴백: 원룸 `air` 슬롯은 **박힌 공기청정기 자리(원본 1280 기준 x 34% y 79%, 높이 22%)에 정확히 겹쳐** 놓아 우리 제품이 그것을 덮게 한다(같은 카테고리만 허용). 다른 방도 박힌 가전 위치를 같은 카테고리 슬롯으로 등록해 덮는다.

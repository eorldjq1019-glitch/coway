---
intent: 사장님 실기기 확인(2026-09-07, 683×1217 터치) — 고객용 도면 쇼룸에서 (1) 배치 가전 크기가 제각각(공기청정기만 R2 누끼 118px, 나머지는 44px 폴백 아이콘), (2) 도면 아래 500px 넘는 빈 공간에서 스크롤이 잠기고 위로 당겨도 푸터가 안 나옴(푸터 당김이 wheel 전용·무대 영역 제외), (3) 도면 범례 번호(배치 순서 1~4)와 하단 가전바 번호(핀 순서 1~8)가 서로 다른 체계이고 가전바는 번호순 정렬도 안 됨, (4) 실사 뷰 좌우 이동에 전환 애니메이션 없음, (5) 실사 뷰 "담기" 카드가 가전바 뒤에 가려 터치 불가
risk: medium
owns:
  - (배치별 owns 참조)
verify: (배치별 verify 참조)
attempt: 1
prior_failure:
  - HOTFIX9/10에서 슬롯 좌표·heightPct·카테고리 배율을 눈대중 상수로 잡아 기기마다 크기가 달라졌다. 이번엔 실제 치수(cm) 기반으로 바꾸고 Playwright 실측 게이트로 고정한다
open:
  - none
---

# HOTFIX20 — 도면 쇼룸 태블릿·터치 정정 (2026-09-07)

## 사실(클로드 실측, 프로덕션 4dsk, 683×1217 is_mobile+touch, `_prod_batches/HOTFIX20/shots/*.png`)
- `.scene-placed-product-img` 4개: 공기청정기 118×101(R2 `AP-4025D_ggr.thumb.webp`), 인덕션 48×41(`/products/coway_induction.png`), 매트리스 44×41, 비데 48×41 — 뒤 3개는 **폴백 아이콘**이고 `Math.max(44, …)` 클램프에 걸린 값. 매니페스트에는 인덕션 13장·매트리스 42장·비데 20장 누끼가 있다 → `pickProductImage(categorySlug)`가 못 찾는다(`getApplianceForCategory("전기레인지")` 등 카테고리 슬러그 매핑 불일치 의심 — **원인을 먼저 확인해 REPORT에 적는다**).
- `.floorplan-view-container.is-top-aligned` 높이 1217(무대 전체), 도면 무대는 `max-height: 52vh` → 아래 ~550px 빈 공간. `.hybrid-1an-tour`·`.hybrid-1an-showroom-wrapper`는 `overflow:hidden; height:100dvh`.
- 푸터 당김(`useShowroomSnapEffect`)은 **wheel 리스너만** 있고 터치 없음. `isFooterGestureZone`이 `.hybrid-1an-main-stage`를 명시 제외 → 무대 위 스와이프는 아무 동작 없음.
- 범례 번호 = `assigned` 배열 순서(1~4). 가전바 배지 = `getPinIndexMap(apt84)`(핀 배열 순서 1~8, 매트리스1·비데2·연수기3·의류청정4·공기청정기5·안마의자6·인덕션7·정수기8). 가전바는 `APPLIANCE_LINEUP` 순서로 렌더 → 8·5·2·3·1·4·7·6.
- 실사 뷰: `handleTouchEnd`가 `onSelectAppliance` 상태만 바꿈(전환 애니메이션 없음). 담기 카드(`아이콘 정수기 · 라인업 · 담기`)가 y≈830에 그려져 가전바(하단 74px)와 겹침. 자동화로 눌렀을 때 담기 자체는 동작(배지 1, "담김").

---
## HOTFIX20-A: 번호 체계·레이아웃·푸터 당김·전환 애니메이션·담기 카드
1. **번호 단일화(사장님 결정 2026-09-07)**: 진실원은 `getPinIndexMap(housingTypeId)` 하나. 도면 위 배치 배지와 **하단 가전바 배지만** 핀 번호를 쓰고, 도면 아래 **범례 줄(`FloorplanLegendBar`)은 제거**하고 그 자리에 **핀 요약 카드**(사장님 확정 2026-09-07: "배치 가전 N종 · 월 예상 렌탈료 합계" 한 줄 + 핀 번호 칩, 칩 탭 시 해당 핀 바운스; 합계는 기존 `computeRentalQuote`/장바구니 산식 재사용, 선택 전이면 라인업 기본 모델 기준이라는 각주)를 둔다. 가전바는 핀 번호 오름차순 정렬(핀 없는 항목은 뒤에 번호 없이). 가전바 항목 탭 시 해당 배치 핀이 바운스(기존 `bouncingPinId` 경로 재사용). 테스트: 84a에서 배치 배지 집합 ⊆ 가전바 배지, 가전바 순서 단조 증가, 범례 컴포넌트 미렌더.
1-b. **상단 바 버튼 한 줄**: "실사 뷰"·"예산"·"도면 뷰"가 683px에서 두 줄로 꺾인다(사장님 스크린샷). `ShowroomHeader.tsx`의 토글 버튼에 `white-space: nowrap`, 아이콘+라벨 가로 배치, 최소 폭 auto. 375px에서는 아이콘만(라벨 `sr-only`), 640px 이상은 아이콘+라벨. 게이트: 375·683·1024에서 상단 바 버튼 높이 ≤ 40px(두 줄이면 실패).
2. **핀 순서 재정의**(`shared/floorplanPins.ts` 세 주거형 모두): 생활 동선 순 — 정수기1·공기청정기2·비데3·매트리스4·인덕션5·연수기6·의류청정기7·안마의자8(studio·tworoom은 있는 항목만 같은 상대 순서). 좌표는 바꾸지 않는다.
3. **빈 공간 제거**: `.floorplan-view-container` 세로 배치를 `justify-content: space-between`이 아니라 **무대가 남는 높이를 채우도록** — `.floorplan-stage`는 `max-height: min(60vh, calc(100dvh - 56px - 220px))`, 범례·안내 카드는 무대 바로 아래, 그 아래 남는 공간에는 "위로 당겨 사업자 정보 보기" 힌트 화살표(작게, 반투명) 1개만. 375·683·1024에서 범례 하단과 가전바 사이 빈 공간 ≤ 120px(게이트).
4. **푸터 당김 터치 지원**: `useShowroomSnapEffect`에 `touchstart/touchmove/touchend`(passive: false는 move만) 추가 — 시작 y 대비 위로 80px 이상 + 스냅 컨테이너 `scrollTop === 0`이면 `scrollToFooter()`, 푸터에서 아래로 80px 이상이면 `scrollTo(0)`. 제스처 영역에 `.floorplan-view-container`(빈 공간·범례·안내 카드) 포함, **도면 이미지·핀·실사 캔버스 위는 제외 유지**(핀 터치 오작동 방지). 시트 열림 중 비활성. cleanup 필수(리스너 3개 제거).
5. **실사 뷰 전환 애니메이션**: `framer-motion` `AnimatePresence mode="wait"` + `motion.div key=currentAppliance.id`, 좌→우 이동 시 `initial {x: 60, opacity: 0} → animate {x: 0, opacity: 1} → exit {x: -60, opacity: 0}`(방향 state로 부호 반전), 220ms `easeOut`. 모델 전환(아래 스와이프)은 `y: 24`. `prefers-reduced-motion`이면 opacity만 120ms. 화살표 버튼도 같은 경로.
6. **담기 카드 위치**: 실사 뷰 액션 카드를 `position: fixed; bottom: calc(74px + env(safe-area-inset-bottom) + 12px)`(가전바 위) z-index 가전바+1. 시트 열림 시 숨김. 테스트: 683×1217에서 카드 rect 하단 < 가전바 rect 상단.
**owns**: `customer-home/shared/floorplanPins.ts`, `customer-home/shared/floorplanPins.test.ts`, `customer-home/client/src/components/home/1an/ShowroomHeader.tsx`, `customer-home/client/src/components/home/1an/HybridShowroom1An.tsx`, `customer-home/client/src/lib/snapResistance.ts`, `customer-home/client/src/lib/snapResistance.test.ts`, `customer-home/client/src/components/home/1an/{ShowroomFloorplanView,ShowroomBottomApplianceBar,ShowroomRealsceneView,FloorplanLegendBar,ScenePlacedProduct}.tsx`, `customer-home/client/src/components/home/1an/{ShowroomFloorplanView,ShowroomRealsceneView,ShowroomBottomApplianceBar,HybridShowroom1An}.css`, `customer-home/client/src/components/home/1an/*.test.tsx`, `customer-home/client/src/locales/*.json`, `_prod_batches/HOTFIX20-A/**`
**verify**: `cd customer-home && node scripts/check-artifacts.mjs HOTFIX20-A && npx vitest run && npm run build && npm run harness && python ../_prod_batches/HOTFIX20-A/check_showroom.py`
`check_showroom.py`(Playwright chrome, `vite preview` 자체 기동): 375×812·683×1217·1024×768 터치 컨텍스트에서 다가구 진입 → (a) 핀 요약 카드 칩 번호 == 가전바 배지·정렬, 범례 컴포넌트 0개 (b) 빈 공간 ≤120px (c) 빈 공간에서 터치 스와이프 업 → 스냅 컨테이너 scrollTop이 푸터 top 이상 (d) 실사 뷰 담기 카드가 가전바 위 (e) 좌 스와이프 후 300ms 내 `.realscene` 자식 key 변경 + transform 애니메이션 관측. 스크린샷 각 폭 3장 → `shots/`.
커밋 제목 `HOTFIX20-A: 쇼룸 핀 번호 단일화·빈 공간 제거·푸터 터치 당김·실사 전환 애니메이션·담기 카드 위치`.

## HOTFIX20-B: 도면은 번호 핀만, 실사 뷰 누끼 크기 조절 — 20-A 뒤 (사장님 결정 2026-09-07로 전면 교체)
> `status:` 이전 20-B(실치수 기반 크기·누끼 폴백 원인·슬롯 좌표)는 **폐기**. 사장님: "배경에 가전이 이미 그려져 있으니 누끼 사진 빼고 번호만 넣는 게 덜 겹친다", "실사 뷰 안 누끼 사진 크기를 조절해라".
0. **핀 좌표계 기준을 이미지로(20-A 실측 결함, 클로드 확인 `_prod_batches/HOTFIX20-A/shots/683-floorplan.png`)**: 20-A 이후 도면 이미지가 무대 안에 레터박스로 들어가는데 핀·누끼는 **무대(`.floorplan-stage`) rect 기준 %**로 놓여 이미지 밖(위·좌측 어두운 띠)에 뜬다(핀 1·2·4가 이미지 바깥, 정수기 누끼가 이미지 위에 떠 있음). 정정: 이미지를 `position: relative; display: inline-block; width: fit-content`인 `.floorplan-image-box`로 감싸고 핀 레이어를 그 박스 안 `absolute inset-0`으로 옮겨 `xPct/yPct`가 **이미지 rect 기준**이 되게 한다. 무대는 박스를 중앙 정렬만. 375에서 이미지 위 빈 띠(무대 상단 어두운 영역)는 0 — 무대 높이를 이미지 높이에 맞춘다(`max-height` 규칙 안에서 `object-fit: contain` 대신 박스 자체가 이미지 비율). 게이트: 3폭에서 모든 핀 배지 rect ⊂ 이미지 rect, 이미지 상단과 무대 상단 차이 ≤ 8px.
1. **도면 뷰**: `ScenePlacedProduct`에서 누끼 `<img>`·바닥 그림자 제거, **번호 배지만**(핀 번호, 지름 28px, `#0b4a7a` 배경·흰 글자, 1.5px 흰 테두리, 그림자) + 탭 시 툴팁(제품명)·바운스·실사 진입은 그대로. `CATEGORY_HEIGHT_SCALE`·`slot.heightPct`·`Math.max(44…)`·`pickProductImage` 호출은 이 컴포넌트에서 삭제. 핀 위치는 슬롯 좌표를 쓰되 84a 공기청정기 슬롯(40/55 복도)은 거실 창가(소파 우측 벽 부근)로, 비데는 공용 욕실 변기 위, 인덕션은 주방 상판, 매트리스는 안방 침대 위로 — 크롭 이미지 픽셀 측정 근거를 REPORT에. studio·tworoom도 같은 기준으로 4개 핀 좌표 점검.
2. **실사 뷰 누끼 크기**: 현재 인덕션이 무대를 가득 채워 잘린다(사장님 스크린샷 768px). `ShowroomRealsceneView`의 제품 이미지를 `object-fit: contain`, 최대 높이 `min(60vh, 520px)`, 최대 폭 `min(88vw, 720px)`, 무대 중앙 정렬, 아래 여백에 제품명·모델 pill. 카테고리별 비율 보정: 가로형(인덕션·매트리스·침대프레임·안마베드)은 최대 폭 기준, 세로형(정수기·공기청정기·연수기·의류청정기)은 최대 높이 기준 — `shared/applianceShape.ts`(`"wide"|"tall"`) 1개 테이블.
2-b. **누끼 확대·축소(사장님 추가 2026-09-07)**: `client/src/hooks/useProductZoom.ts` 신설(외부 라이브러리 금지, Pointer Events). 핀치(두 포인터 거리비)·더블탭(1↔2배)·마우스 휠(0.1 단위)·키보드 +/−(포커스 시)로 배율 1~3배. 배율 > 1이면 드래그/스와이프는 **팬**(이미지 경계 밖 이동 금지, 관성 없음), 배율 == 1이면 기존 좌우 스와이프(가전 이동)·상하 스와이프 유지. 우상단 "1:1" 초기화 버튼(44px), 가전·모델 전환 시 배율 자동 1로. 변환은 `transform: translate(x,y) scale(s)` + `transform-origin` 포인터 중심, `touch-action: none`은 이미지 래퍼에만. 담기 카드·가전바는 확대와 무관하게 고정. 테스트: 훅 순수 로직(핀치 거리비→배율 클램프 1~3, 팬 경계 클램프, 배율>1일 때 스와이프 콜백 미호출, 전환 시 초기화) 6건.
3. 게이트 `check_sizes.py` → `check_pins.py`로 교체: 3주거형 × 375·683·1024에서 핀 배지 전부 이미지 rect 안·이미지 상단 띠 ≤ 8px, 도면에 `<img class=scene-placed-product-img>` 0개, 배지 4개(핀 번호와 일치), 실사 뷰 3카테고리(인덕션·정수기·매트리스)에서 제품 img rect가 무대 rect 안(잘림 없음)이고 높이 ≤ 60vh. 683폭에서 `dispatchEvent` 핀치 시뮬레이션(pointer 2개) 후 computed transform scale > 1, "1:1" 클릭 후 scale == 1, 확대 상태 가로 드래그 후 가전 제목 불변. 스크린샷 6장.
**owns**: `customer-home/client/src/hooks/useProductZoom.ts`, `customer-home/client/src/hooks/useProductZoom.test.ts`, `customer-home/shared/{sceneSlots,applianceShape}.ts`, `customer-home/shared/*.test.ts`, `customer-home/client/src/components/home/1an/{ScenePlacedProduct,ShowroomRealsceneView}.tsx`, `customer-home/client/src/components/home/1an/{ScenePlacedProduct,ShowroomRealsceneView,ShowroomFloorplanView}.css`, `customer-home/client/src/components/home/1an/*.test.tsx`, `_prod_batches/HOTFIX20-B/**`
**verify**: `cd customer-home && node scripts/check-artifacts.mjs HOTFIX20-B && npx vitest run && npm run build && npm run harness && python ../_prod_batches/HOTFIX20-B/check_pins.py`
커밋 제목 `HOTFIX20-B: 도면 뷰 번호 핀 전용·실사 뷰 누끼 크기 규격·핀치 줌·84a 핀 좌표 정정`.

## 공통 규칙
재해석 금지. push 금지. 세컨드브레인 접근 금지. 대화형 명령 금지. 테스트 삭제·약화 금지. 목업 스크린샷 금지. 새 이미지 생성 금지. 200줄 초과 파일은 분리. REPORT 원문(게이트 출력 JSON 포함).

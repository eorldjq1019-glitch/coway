# M39 — 도면 뷰 정리: 핀 번호점 + 여백 없는 도면 + 푸터 침범 + 하단 바 썸네일 (customer-home, 단일 배치)

> 실행 순서: M42 이후 아무 때나(M43과 파일 겹침 없음). 재해석 금지, 독립 커밋, push 금지, ARTIFACTS.json 수정 금지, 미커밋 변경 원복 금지. 375px 모바일 기준.

## 사실 (2026-09-04 프로덕션 211c326 실측 + 코드)
1. 375px에서 도면 stage 343×214px, 핀 7~8개의 라벨 pill(60~75px)이 5쌍 이상 겹친다. M33c의 px 충돌 계산으로도 공간 자체가 부족해 못 푼다.
2. 도면 이미지는 `plan_{studio,tworoom,84a}_padded.jpg`(2496×1392)를 쓴다. 이 파일은 원본 주변을 **가장자리 늘리기로 채운 여백**이라 원룸 도면 바깥이 "무한히 이어지는 방"처럼 보인다(사장님 스크린샷). **여백 없는 원본 `plan_{studio,tworoom,84a}.jpg`(1920×1071)가 같은 폴더에 있다.** `ShowroomFloorplanView.tsx:91-96`에서 padded를 선택.
3. 쇼룸 컨테이너 3개가 `height: 100vh`(`HybridShowroom1An.css:4`, `ShowroomFloorplanView.css:4`, `ShowroomRealsceneView.css:4`). `Home.tsx:184`가 쇼룸 `<main>` 뒤에 `<SiteFooter />`를 렌더한다. 모바일 브라우저는 주소창 때문에 `100vh > 실제 보이는 높이`라 페이지가 스크롤 가능해지고, 터치·스크롤 앵커링으로 **스크롤하지 않았는데 푸터가 올라와 도면 상단이 잘리는** 현상(사장님 스크린샷 1).
4. 하단 가전 바(`ShowroomBottomApplianceBar`)의 M40b 랜덤 썸네일이 다크 배경에서 거의 보이지 않는다(투명 배경 제품 사진이 작고 어두운 배경에 얹힘).

## 할 일
1. **여백 없는 도면 사용**: `ShowroomFloorplanView.tsx:91-96`의 `_padded` 3개를 원본 `plan_studio.jpg`·`plan_tworoom.jpg`·`plan_84a.jpg`로 교체. 핀 좌표(`FLOORPLAN_PINS`, 이미지 % 기준)는 padded 좌표계로 찍혀 있으므로 **좌표 변환**이 필요하다: padded 2496×1392 안에서 원본 1920×1071이 차지하는 오프셋·스케일을 `shared/floorplanGeometry.ts`에 상수로 두고(`(x_p - offX)/scaleX` 형태), 변환 함수 `paddedToOriginalPercent()`를 만들어 렌더 직전에 적용. 오프셋은 두 이미지를 실제로 비교해 산출하고(스크립트 `scripts/measure-floorplan-offset.mjs`: sharp로 padded 중앙 영역과 원본의 픽셀 차이가 최소인 오프셋 탐색), 결과 숫자를 REPORT에. 변환 후 핀이 도면 안에 있는지 테스트(모든 핀 0~100%).
   - `_padded.jpg` 3개는 삭제하지 않는다(다른 참조 grep 후 0건이면 다음 배치에서 삭제).
2. **모바일 핀 = 번호 점**: 폭 480px 미만에서 라벨 pill 대신 지름 24px 원 + 숫자(1~N, 핀 순서). 점을 누르면 현재처럼 실사 뷰로 이동하되, **길게 누르거나 첫 탭에서는 이름 툴팁 1.2초 표시** 후 두 번째 탭에 이동(오탭 방지). 480px 이상은 기존 pill 유지. `resolvePinCollisions`는 점 크기(24px)로 계산하도록 `pillHeightPx`·폭 추정을 점 모드에서 24로.
3. **하단 바 = 범례**: `ShowroomBottomApplianceBar`의 각 칩에 핀과 같은 번호 배지(좌상단 16px 원). 점 탭 → 해당 칩 하이라이트(`is-linked` 1.5초), 칩 탭 → 도면의 점이 튕김(scale 1.3 → 1, 400ms). 번호 매핑은 `FLOORPLAN_PINS` 순서 = 칩 순서로 단일 소스(`shared/floorplanPins.ts`로 이동, 둘 다 import).
4. **썸네일 가독성**: 칩 썸네일에 흰색 원형 배경(28px, `background: #fff`, 1px 헤어라인) 위에 이미지 `object-fit: contain` 22px. 다크 배경에서 제품 실루엣이 보인다.
5. **푸터 침범 제거**: 쇼룸 3개 컨테이너 `100vh` → `100dvh`(폴백 `100vh` 먼저 선언). `Home.tsx`에서 쇼룸 단계(2·3단계)에는 `SiteFooter`를 **렌더하지 않고**, 대신 쇼룸 헤더 메뉴(`ShowroomHeader`)에 "약관·개인정보" 작은 링크 2개를 넣는다(법적 링크 접근성 유지). 1단계(주거 선택)에는 푸터 유지. `.hybrid-1an-tour`에 `overscroll-behavior: none; overflow: hidden`으로 바깥 스크롤 차단. 테스트: `cssClassGuard.test.ts`에 "쇼룸 CSS 3개에 `100vh` 단독 선언 없음(100dvh 동반)" 케이스.
6. 테스트: `client/src/lib/floorplanGeometry.test.ts`(변환 왕복, 핀 범위), `pinCollisions.test.ts`에 점 모드(24px) 케이스 — 375px stage에서 8핀 겹침 0.
7. REPORT: 375px 스크린샷 대신 DOM 실측 JSON(핀 8개 bounding rect 쌍별 겹침 0, stage 크기, 푸터 미렌더)을 붙인다. 클로드가 프로덕션에서 스크린샷 재확인.

**owns**: `customer-home/client/src/components/home/1an/{ShowroomFloorplanView,ShowroomBottomApplianceBar,ShowroomHeader,HybridShowroom1An}.tsx`, `customer-home/client/src/components/home/1an/{ShowroomFloorplanView,ShowroomBottomApplianceBar,ShowroomHeader,HybridShowroom1An,ShowroomRealsceneView}.css`, `customer-home/client/src/pages/Home.tsx`, `customer-home/shared/{floorplanGeometry,floorplanPins}.ts`, `customer-home/client/src/lib/{floorplanGeometry.test,pinCollisions,pinCollisions.test,cssClassGuard.test}.ts`, `customer-home/scripts/measure-floorplan-offset.mjs`, `customer-home/client/src/locales/*.json`, `_prod_batches/M39/**`
**verify**: `cd customer-home && node scripts/measure-floorplan-offset.mjs && npm run check && npx vitest run && npm run build && node scripts/check-artifacts.mjs M39 && npm run harness`

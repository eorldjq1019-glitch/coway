---
intent: C7 1차(미커밋)는 게이트 a·b FAIL로 끝났다. 원인은 코드가 아니라 **게이트 판정 기준(클로드 작성)이 틀린 것** — 누끼 이미지 요소 rect는 투명 여백을 포함하므로 제품 실제 폭보다 2~5배 크다(비데 widthPct 22인데 요소 rect 0.499). 여기에 사장님 화질 지적("확대하면 뭉갠다")의 원인인 래스터 문제를 함께 고친다: 이미지 상자를 83px로 잡고 transform scale(2.25)로 늘려 그려서 700px 원본이 249 물리픽셀로 깎인 뒤 확대된다
risk: medium
owns:
  - customer-home/client/src/components/home/1an/roomAnchors.ts
  - customer-home/client/src/components/home/1an/roomAnchors.test.ts
  - customer-home/client/src/components/home/1an/ShowroomRealsceneView.tsx
  - customer-home/client/src/components/home/1an/ShowroomRealsceneView.css
  - customer-home/client/src/components/home/1an/*.test.tsx
  - customer-home/client/src/components/home/1an/MobileProductModelSheet.tsx
  - customer-home/client/src/hooks/useProductZoom.ts
  - customer-home/client/src/hooks/useProductZoom.test.ts
  - _prod_batches/C7/**
verify: cd customer-home && node scripts/check-artifacts.mjs C7 && npx vitest run && npm run check && npm run build && npm run harness && python ../_prod_batches/C7/check_realscene_all.py
attempt: 2
prior_failure:
  - 1차 게이트가 이미지 요소 rect(투명 여백 포함)를 제품 폭으로 재서 46/96행이 FAIL했다. 제품 실제 영역은 bbox(productImageBBox.json)를 곱해 구한다
  - 1차는 UI에 없는 8개 카테고리를 돌리려고 `window.__setAppliance` 백도어를 프로덕션 코드에 심었다. 프로덕션 번들에 테스트 훅을 넣지 않는다 — 도달 불가 카테고리는 **순수 함수 단위 테스트**로 검증한다
open:
  - none
---
# C7 2차 — 게이트 기준 정정 + 누끼 확대 화질(래스터) 수정

## 공통 규칙
재해석 금지. **작업 트리의 기존 미커밋 변경(1차 C7 결과)을 원복하지 말고 그 위에 이어서 고친다.** push 금지. 세컨드브레인 접근 금지. 이미지·배경·`rooms.manifest.json`·`productImageBBox.json` 수정 금지. UI 기준 375px. REPORT는 명령 출력 원문. 검증 포그라운드(백그라운드 대기 금지). **커밋 1개** `C7: 실사 뷰 16종 앵커 전량, 확대 화질(선래스터), 라인업 시트 잘림, 마우스 드래그 스와이프`.

## 사실(클로드 확인)
- `_prod_batches/C7/gate_results.json`: 96행 중 46행 FAIL. 예) studio-bidet `width_ratio 0.499`(앵커 widthPct 22), studio-purifier `1.149`, `left −65`. 전부 요소 rect 기준 수치다. bbox(`shared/productImageBBox.json`)의 `w` 평균 0.59, 비데 0.4719 → `22 / 0.4719 ≈ 46.6%`로 관측치와 일치. **코드는 맞고 판정식이 틀렸다.**
- 제품 위치는 `ShowroomRealsceneView.tsx:146` `left: ${anchor.centerX}%`, `bottom: ${100-anchor.bottomY}%`, `translateX(-50%)`로 결정된다. 즉 제품 좌우 범위는 `centerX ± widthPct/2`로 순수 산술이다.
- `roomAnchors.ts getAnchoredUniformScale`: `style.width = baseW`(=목표 표시폭), `transform = scale(1/bbox.w) translate(tx,ty)`, `transformOrigin: center bottom`. 프로덕션 실측(375, DPR3, 원룸 비데): 파일 700×700, 요소 레이아웃 83×83, `matrix(2.2538 …)`, 화면 187px. → 700px 원본을 83×3=249 물리픽셀로 래스터한 뒤 GPU가 늘린다. 여기에 확대(최대 3배, `useProductZoom.ts:12`)가 또 transform scale을 얹고 `.realscene-product-picture`에 `will-change: transform`(CSS:92)이 걸려 재래스터가 안 된다.
- UI 하단바(`shared/floorplanPins.ts` APPLIANCE_LINEUP)로 도달 가능한 카테고리는 8종(purifier, air, bidet, mattress, induction, softener, style, massage; tworoom은 style 없음). 나머지 8종(aircon, bed-frame, dehumidifier, food-waste, humidifier, massage-bed, onebody, purifier-stand)은 UI에서 선택 불가.

## 할 일(순서대로)
1. **백도어·범위 밖 변경 제거**: `ShowroomRealsceneView.tsx`에서 `window.__setAppliance`를 심는 `useEffect` 전체 삭제. 스테이지 `<div ref={stageRef}>`에 1차가 넣은 인라인 `style={{ height: "calc(100dvh - 56px)" }}` 삭제(플랜에 없던 레이아웃 변경). `data-testid="realscene-stage"`는 **유지**(게이트가 쓴다). `shared/sceneAssets.generated.json`의 `generatedAt` 변경은 `git checkout --`으로 되돌린다.
2. **선(先)래스터**: `getAnchoredUniformScale`의 반환 `style`을 아래로 바꾼다(수학적으로 동일한 화면 결과, 브라우저가 원본에서 바로 그리게 한다).
   - `const W1 = Math.round(baseW * scale), H1 = Math.round(baseH * scale)`
   - `style.width = ${W1}px`, `style.height = ${H1}px`
   - `style.transform = translate(${Math.round(tx * scale)}px, ${Math.round(ty * scale)}px)` — **scale() 제거**, `transformOrigin: "center bottom"` 유지.
   - 반환 필드 `scale`·`width`·`height`·`transform`·`contentWidth`·`contentHeight`는 기존 의미 유지(테스트가 참조). `transform` 필드도 새 값으로 통일.
3. **확대 시 재래스터**: `useProductZoom.ts` — 제스처 중(포인터/터치 이동 중)에는 지금처럼 wrapper transform `scale()`로 부드럽게 따라가고, **제스처가 끝나면**(touchend/pointerup/휠 정지 200ms 디바운스) 확정 배율을 `committedScale` 상태로 올려 소비처가 이미지 상자 크기에 곱하게 한다. 훅 반환에 `committedScale`(number, 기본 1)을 추가하고, wrapper transform은 `translate(pan) scale(scale / committedScale)`로 바꾼다(확정 후 1이 되어 늘려 그리기가 사라진다). `ShowroomRealsceneView.tsx`는 `uniform.style`의 width/height에 `committedScale`을 곱해 렌더. `ShowroomRealsceneView.css:92` `.realscene-product-picture`의 `will-change: transform` 삭제.
4. **앵커 값**: 1차에 들어간 48키 값을 그대로 둔다(산술상 `centerX ± widthPct/2`가 전부 0~100 안이므로 넘치는 값 없음). 변경 금지.
5. **게이트 정정** `_prod_batches/C7/check_realscene_all.py`:
   - 제품 실제 영역을 bbox로 환산: 요소 rect `r`와 그 이미지의 bbox(`shared/productImageBBox.json`을 파이썬에서 읽어 파일명으로 조회, 없으면 `{x:0,y:0,w:1,h:1}`) → `contentLeft = r.left + bbox.x*r.width`, `contentW = bbox.w*r.width`, `contentBottom = r.top + (bbox.y+bbox.h)*r.height`.
   - (a) 도달 가능한 8종 × 3주거형(tworoom-style 제외 = 23조합) × 375·711 두 뷰포트: `contentW / stageW`가 앵커 `widthPct/100`의 ±15% 이내, `contentLeft ≥ stageLeft − 2`, `contentLeft + contentW ≤ stageRight + 2`, `contentBottom`이 스테이지 높이의 35~95% 사이.
   - (b) 84a 스탠드 정수기(하단바 정수기 선택 후 스탠드 모델 선택): `contentBottom < 하단 카드 top − 4`.
   - (c) 라인업 시트: `overflow-x-auto` 줄 height ≥ 100, 첫 카드 이미지 `naturalWidth > 0`.
   - (d) 711 마우스 드래그: 위로 120px → 시트 열림, 오른쪽 120px → 카테고리 변경.
   - (e) **화질**: 375 DPR3에서 원룸 비데 진입 → 휠로 3배 확대 후 400ms 대기 → 이미지 요소의 `getComputedStyle(img).transform`과 wrapper transform의 스케일 성분이 **1.01 이하**이고, `img.getBoundingClientRect().width / parseFloat(img.style.width)`가 0.99~1.01. 확대 전/후 스크린샷 2장.
   - 콘솔 error 0. 스크린샷: 23조합 × 375 = 23장 + (e) 2장 → `_prod_batches/C7/shots/`(기존 48장은 지우고 새로 생성), 컨택트 시트 `contact_375.png`(PIL, 5열, 셀마다 `housing-slug` 라벨). `gate_results.json`에 표 전체 저장, REPORT에 (a) 표 46행 원문 + (e) 수치.
6. **단위 테스트**(도달 불가 8종은 여기서 검증): `roomAnchors.test.ts`에 48키 전부 `centerX - widthPct/2 ≥ 0`, `centerX + widthPct/2 ≤ 100`, `35 ≤ bottomY ≤ 95` 단언 + 표 리터럴 유지. `getAnchoredUniformScale` 반환에 `scale()`이 없고 width가 `baseW*scale`임을 375 기준 숫자 리터럴 3케이스로 고정. `useProductZoom.test.ts`에 `committedScale` 3케이스(제스처 중 1 유지, 종료 후 확정, 리셋 시 1).

## 금지·허용
- 프로덕션 코드에 테스트 전용 전역·훅·`data-*` 추가 금지. 단 이미 있는 `data-testid="realscene-stage"` 유지는 허용.
- 앵커 값·`APPLIANCE_LINEUP`·라우팅 변경 금지. 단 5(e) 측정을 위해 게이트가 휠 이벤트를 보내는 것은 허용.
- 200줄 래칫에 걸리면 파일 분할이 아니라 **기존 줄 정리**로 해결하되, 1차처럼 관계없는 코드를 한 줄로 압축하지 말 것(리뷰 불가). 래칫에 걸리는 파일과 줄 수를 REPORT에 적고 그대로 두는 것도 허용.

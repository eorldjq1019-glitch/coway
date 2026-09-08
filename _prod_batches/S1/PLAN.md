---
intent: 사장님 지적 3건(2026-09-08 밤) — (1) 관리자 "장면·제품 편집"이 저장하는 제품별 좌표를 고객 실사 화면이 읽지 않아 **관리자에서 옮겨도 반영되지 않는다**, (2) 제품 관리의 "배치 및 전력 사양" 입력이 `clamp(130px, 17vw, 260px)` 같은 CSS 값과 좌표 숫자를 손으로 적게 돼 있어 쓸 수 없다, (3) 누끼 사진마다 여백이 달라 같은 앵커에서도 제품이 커 보이거나 작아 보인다 — **제품별 크기 미세 조정**이 필요하다. 사장님 결정: 위치는 앵커(주거형×카테고리)로 공통 관리하고, 제품별로는 크기 배율만 조정한다
risk: high
owns:
  - customer-home/client/src/components/home/1an/roomAnchors.ts
  - customer-home/client/src/components/home/1an/roomAnchors.test.ts
  - customer-home/client/src/components/home/1an/ShowroomRealsceneView.tsx
  - customer-home/client/src/components/home/1an/*.test.tsx
  - customer-home/client/src/components/admin/AdminSceneAnchorEditor.tsx
  - customer-home/client/src/components/admin/AdminSceneAnchorEditor.test.tsx
  - customer-home/client/src/components/admin/AdminProductFormPlacement.tsx
  - customer-home/client/src/pages/AdminSceneEditor.tsx
  - customer-home/client/src/pages/AdminSceneEditor.css
  - customer-home/client/src/locales/*.json
  - customer-home/server/routers/sceneAnchors.ts
  - customer-home/server/routers/sceneAnchors.test.ts
  - customer-home/server/routers/index.ts
  - customer-home/server/db/sceneAnchors.ts
  - customer-home/server/routers/products.ts
  - customer-home/server/products.published.test.ts
  - customer-home/shared/sceneAnchorTypes.ts
  - customer-home/shared/sceneAnchorTypes.test.ts
  - _prod_batches/S1/**
verify: cd customer-home && node scripts/check-artifacts.mjs S1 && npx vitest run && npm run check && npm run build && npm run harness && python ../_prod_batches/S1/check_anchor_editor.py
attempt: 1
prior_failure:
  - C7·C8·C9는 앵커 값을 코드 상수로 두었다. 사장님이 배경을 바꾸거나 제품이 늘 때마다 클로드가 손대야 했고, 관리자 편집기와 고객 화면이 서로 다른 데이터를 봤다
open:
  - none
---
# S1 — 앵커를 관리자에서 편집 + 제품별 크기 미세 조정

## 공통 규칙
재해석 금지. 미커밋 변경 원복 금지. push 금지. 세컨드브레인 접근 금지. 이미지·배경 파일 수정 금지. **모바일 375가 주력**. 8개 로케일 실번역. 검증 포그라운드(백그라운드 대기 금지). 커밋 1개 `S1: 실사 뷰 앵커 관리자 편집(드래그·슬라이더) + 제품별 크기 배율`. REPORT는 명령 출력 원문 + 스크린샷 목록.

## 사실(클로드 확인, 파일:줄)
- 고객 실사 화면은 `client/src/components/home/1an/ShowroomRealsceneView.tsx:85`에서 `resolveAnchor(housingTypeId, currentAppliance.id, stand)`를 호출하고, 그 값은 `client/src/components/home/1an/roomAnchors.ts:10`의 **코드 상수 48키**(`ROOM_ANCHORS`)에서 온다. 크기는 `resolveUniformTarget`(높이 34% / 눕는 제품 폭 58% / 폭 상한 50%)로 정한다.
- 관리자 편집기(`client/src/components/admin/AdminSceneEditorCanvas.tsx:58`)는 제품별 `positions[breakpoint]`(데스크톱·태블릿·모바일 Left%/Top%)를 그리고 저장한다. **고객 실사 화면에는 이 값을 읽는 코드가 없다**(`position.left` 렌더 grep 0건).
- 제품 폼 `client/src/components/admin/AdminProductFormPlacement.tsx:12-47`에 `크기 CSS`(예: `clamp(130px, 17vw, 260px)`), `마커 좌표 (Left %/Top %)` 3벌이 수동 입력으로 있다.
- 누끼 여백 편차는 `shared/productImageBBox.json`(391장 알파 bbox)로 이미 보정하지만, 같은 카테고리 안에서도 제품 이미지마다 여백이 달라 최종 크기가 흔들린다.

## 설계(클로드 확정 — 재해석 금지)
**위치는 앵커 한 벌로, 크기는 앵커 + 제품별 배율로.**

1. **앵커 저장소**: Firestore 컬렉션 `sceneAnchors`, 문서 ID `<housing>-<slug>`(예: `studio-bidet`). 필드 `{ bottomY: number, centerX: number, widthPct: number, updatedBy: string, updatedAt: Timestamp }`. 값 범위는 `shared/sceneAnchorTypes.ts`의 zod 스키마로 강제: `bottomY 20~98`, `centerX 2~98`, `widthPct 5~80`.
2. **읽기 경로**: `sceneAnchors.list`(publicProcedure, 고객 화면이 씀)와 `sceneAnchors.save`(managerProcedure). 고객 화면은 서버 값이 있으면 그것을, 없으면 **기존 코드 상수를 폴백**으로 쓴다. 상수는 지우지 말 것(초기값이자 안전망).
3. **제품별 크기 배율**: 제품 문서에 `sizeScale: number`(기본 1.0, 범위 0.5~2.0) 하나만 추가한다. 최종 크기 = 앵커·균일 규칙으로 구한 크기 × `sizeScale`. **위치 필드는 제품에 추가하지 않는다**(위치는 앵커로 공통).
   - `products.published` 응답에 `sizeScale`을 포함하고, `ShowroomRealsceneView`가 곱한다.
   - 폭 상한(50%/62%)은 `sizeScale`을 곱한 **뒤에도** 적용한다.
4. **관리자 편집 화면** `AdminSceneAnchorEditor.tsx`(신규, 200줄 이하):
   - 주거형 3종 × 카테고리 목록을 좌측에서 고르면 해당 방 배경(`client/public/assets/rooms/<housing>-<slug>.webp`) 위에 대표 제품 누끼를 얹어 보여준다.
   - **드래그로 위치**(`centerX`, `bottomY`)를 정한다. 드래그 중에는 값이 실시간으로 반영되고, 놓으면 저장 대기 상태가 된다.
   - **슬라이더로 크기**(`widthPct`)를 조절한다. 슬라이더 옆에 현재 값을 숫자로 표시한다(읽기 전용 텍스트, 입력칸 아님).
   - "저장" 버튼을 눌러야 `sceneAnchors.save`를 호출한다. 저장 전 이탈 시 확인 문구.
   - 스냅: 드래그 좌표는 0.5% 단위로 반올림한다.
5. **제품 폼 정리** `AdminProductFormPlacement.tsx`:
   - `크기 CSS`, `마커 좌표(Left%/Top%)` 3벌 입력을 **화면에서 제거**한다(필드·저장 로직은 남겨 기존 데이터 호환).
   - 대신 **크기 배율 슬라이더 하나**(0.5~2.0, 0.05 단위, 기본 1.0)와 미리보기를 둔다. 미리보기는 그 제품 누끼를 기준 크기 대비 몇 배로 보여주는 정도면 된다.
   - 소비전력·설치 조건 등 나머지 입력은 그대로 두되, 섹션을 접을 수 있게 한다(기본 접힘).
6. **장면 편집기 연결** `pages/AdminSceneEditor.tsx`: 기존 마커 캔버스 옆(또는 탭)에 4번 앵커 편집기를 붙인다. 기존 마커 편집 기능은 지우지 말고 남긴다.

## 테스트
- `shared/sceneAnchorTypes.test.ts`: 범위 밖 값 거절 6케이스(각 필드 상·하한), 정상 통과 2케이스.
- `server/routers/sceneAnchors.test.ts`: 저장은 manager 이상만, 조회는 인증 없이 가능, 잘못된 문서 ID 형식 거절, 저장 후 조회에 반영.
- `roomAnchors.test.ts`: 서버 값이 있으면 서버 값을, 없으면 상수를 쓰는 병합 함수 4케이스. 기존 48키 리터럴 단언은 유지.
- `ShowroomRealsceneView` 테스트: `sizeScale` 1.0/1.5/0.6에서 최종 콘텐츠 크기가 비례하고, 1.5여도 폭 상한을 넘지 않음.
- `AdminSceneAnchorEditor.test.tsx`: 드래그 시 값 변경, 슬라이더 변경, 저장 호출 인자, 범위 밖 값이 클램프되는지.

## 게이트 `_prod_batches/S1/check_anchor_editor.py`
vite preview + Playwright chrome. 인증은 `_prod_batches/C1/take_screenshots.py` 방식 재사용. 375·1280.
- (a) 관리자 앵커 편집기에서 제품을 100px 드래그하면 `centerX` 표시값이 바뀌고, 저장 호출 payload에 그 값이 담긴다.
- (b) 슬라이더를 움직이면 `widthPct` 표시값과 미리보기 크기가 함께 바뀐다.
- (c) `sceneAnchors.list`가 값을 주는 상태로 mock 했을 때 고객 실사 화면의 제품 위치·크기가 **그 값을 따른다**(코드 상수와 다른 값으로 mock해 구분). 서버 값이 없으면 상수와 같다.
- (d) `sizeScale` 1.5인 제품이 1.0인 제품보다 크되 폭 상한을 넘지 않는다.
- (e) 제품 폼에 `clamp(` 입력칸과 `Left %` 입력칸이 0개.
- 콘솔 error 0. 스크린샷 12장 이상 `_prod_batches/S1/shots/`, 컨택트 시트 `contact_s1.png`.

## 산출물 명세(클로드 확정 — 한 글자도 바꾸지 말 것)
아래 `S1` 키를 `_prod_batches/ARTIFACTS.json`에 그대로 추가한다(다른 키 유지, BOM 없이 indent 2).
```json
"S1": {
  "files": ["_prod_batches/S1/REPORT.md", "_prod_batches/S1/check_anchor_editor.py", "_prod_batches/S1/contact_s1.png",
            "customer-home/shared/sceneAnchorTypes.ts", "customer-home/server/routers/sceneAnchors.ts",
            "customer-home/client/src/components/admin/AdminSceneAnchorEditor.tsx"],
  "grep": [["customer-home/server/routers/sceneAnchors.ts", "managerProcedure"],
           ["customer-home/client/src/components/home/1an/ShowroomRealsceneView.tsx", "sizeScale"],
           ["customer-home/client/src/components/home/1an/roomAnchors.ts", "ROOM_ANCHORS"],
           ["customer-home/client/src/components/admin/AdminProductFormPlacement.tsx", "^(?![^]*clamp\\()[^]*$"],
           ["customer-home/client/src/components/admin/AdminProductFormPlacement.tsx", "^(?![^]*Left %)[^]*$"],
           ["customer-home/shared/sceneAnchorTypes.ts", "widthPct"]],
  "wired": [["customer-home/server/routers/index.ts", "sceneAnchors"]],
  "absent": ["_prod_batches/S1/patch-artifacts.mjs"], "maxLines": [],
  "minCount": [["_prod_batches/S1/shots", 12]]
}
```

## 금지·허용
- 기존 `ROOM_ANCHORS` 상수 삭제 금지(폴백·초기값). 제품에 위치 필드 추가 금지(위치는 앵커로만).
- Firestore 데이터 마이그레이션 실행 금지. 초기값 주입 스크립트는 작성만 하고 `--dry-run` 기본값으로 두라(실행은 클로드가 한다).
- 기존 마커 편집기·제품 폼의 저장 필드 삭제 금지(화면에서만 숨긴다).
- C7의 선래스터·`committedScale`, C8/C9의 균일 규칙과 폭 상한 구조 변경 금지.
- 게이트 기준 완화 금지. 통과가 어려우면 REPORT에 사유를 적고 중단하라.

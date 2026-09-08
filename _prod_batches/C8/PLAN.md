---
intent: 사장님 지적(2026-09-08 모바일 실사용) — 실사 뷰 제품 크기가 카테고리마다 제각각이다. 공기청정기는 아주 작고(화면 폭 24%) 매트리스는 60%, 안마의자는 40%다. "기본적으로 사이즈는 통일이 되어 있어야 한다". C7이 넣은 48키 앵커의 widthPct가 카테고리마다 달라서 생긴 것이다
risk: medium
owns:
  - customer-home/client/src/components/home/1an/roomAnchors.ts
  - customer-home/client/src/components/home/1an/roomAnchors.test.ts
  - customer-home/client/src/components/home/1an/ShowroomRealsceneView.tsx
  - customer-home/client/src/components/home/1an/*.test.tsx
  - _prod_batches/C8/**
verify: cd customer-home && node scripts/check-artifacts.mjs C8 && npx vitest run && npm run check && npm run build && npm run harness && python ../_prod_batches/C8/check_uniform_size.py
attempt: 1
prior_failure:
  - C7 게이트는 "앵커에 적힌 widthPct대로 렌더되는가"만 봤다. 값 자체가 제각각인 것은 못 잡는다. 이번 게이트는 **카테고리 간 크기 편차**를 직접 잰다
open:
  - none
---
# C8 — 실사 뷰 제품 크기 균일화

## 공통 규칙
재해석 금지. 미커밋 변경 원복 금지. push 금지. 세컨드브레인 접근 금지. 이미지·배경·`productImageBBox.json`·`rooms.manifest.json` 수정 금지. UI 기준 375px. 검증 포그라운드. 커밋 1개 `C8: 실사 뷰 제품 크기 균일화(높이 기준 통일, 눕는 제품만 가로 기준)`. REPORT는 명령 출력 원문.

## 사실(클로드 확인)
- `roomAnchors.ts` 48키의 `widthPct`가 13~62로 흩어져 있다(air 24, mattress 60, massage 40, humidifier 14, food-waste 16 …). `ShowroomRealsceneView.tsx:110`이 이 값을 그대로 폭 목표로 쓴다.
- 프로덕션 375 실측: 공기청정기 콘텐츠 폭 90px, 매트리스·안마의자는 훨씬 크다. 방마다 배경이 다른데도 제품만 커졌다 작아졌다 한다.
- `productImageBBox.json`에 391장의 알파 bbox가 있어 **제품 콘텐츠의 실제 종횡비**를 알 수 있다(현재도 `getAnchoredUniformScale`이 이 값을 쓴다).

## 설계(클로드 확정 — 재해석 금지)
크기를 **높이 기준으로 통일**한다. 사람이 보는 크기는 폭이 아니라 세로 길이에 좌우되고, 정수기·공기청정기처럼 세로로 긴 제품과 인덕션처럼 납작한 제품을 같은 폭으로 맞추면 오히려 더 들쭉날쭉해 보이기 때문이다.
1. `roomAnchors.ts`에 상수 2개와 함수 1개를 추가한다.
   - `export const UNIFORM_HEIGHT_PCT = 34;` — 제품 콘텐츠 높이가 스테이지 높이의 34%가 되도록 한다.
   - `export const LYING_CATEGORY_WIDTH_PCT = 58;` — 매트리스·침대프레임·안마베드·원바디처럼 **눕는 제품**은 높이 기준이 무의미하므로 폭 58%로 통일한다. 대상 슬러그: `mattress`, `bed-frame`, `massage-bed`, `onebody`.
   - `export function resolveUniformTarget(slug: string): { mode: "height" | "width"; pct: number }` — 위 4종이면 `{mode:"width", pct: LYING_CATEGORY_WIDTH_PCT}`, 그 외 전부 `{mode:"height", pct: UNIFORM_HEIGHT_PCT}`.
2. `ROOM_ANCHORS` 48키에서 **`widthPct`는 더 이상 크기를 정하지 않는다**. 키를 지우지 말고 그대로 두되(위치용 데이터와 회귀 비교를 위해), `getAnchoredUniformScale` 호출부가 `resolveUniformTarget`의 결과를 쓰도록 바꾼다. `bottomY`·`centerX`(바닥 위치·좌우 위치)는 지금 값을 그대로 쓴다 — 이것들은 방 사진마다 달라야 맞다.
3. `getAnchoredUniformScale`에 높이 기준 분기를 추가한다: `mode === "height"`이면 목표 높이 = `stageHeight * pct/100`, 콘텐츠 높이(`bbox.h × 이미지 높이`)가 그 값이 되도록 배율을 잡는다. `mode === "width"`는 현재 로직 유지. 반환 형태·선래스터(C7의 상자 = 표시 크기, transform은 이동만)는 **그대로 유지**한다.
4. 예외 상한: 어떤 경우에도 콘텐츠 폭이 스테이지 폭의 78%를 넘지 않게 한다(넘으면 폭 78%에 맞춰 축소). 안마의자처럼 폭이 넓은 제품 방어.

## 테스트
- `roomAnchors.test.ts`: `resolveUniformTarget` 5케이스(눕는 4종 각 1개 + 일반 1개), `getAnchoredUniformScale` 높이 기준 3케이스(375×812 스테이지에서 세로로 긴 bbox·정사각 bbox·납작한 bbox의 결과 높이가 모두 목표 ±2px), 폭 78% 상한 1케이스. 기대값은 **숫자 리터럴**로 고정.
- 기존 테스트 삭제 금지. 앵커 48키 리터럴 단언은 유지(값이 안 바뀌므로 그대로 통과해야 한다).

## 게이트 `_prod_batches/C8/check_uniform_size.py`
vite preview + Playwright chrome, 375×812·1280×800. 하단바로 도달 가능한 8종(purifier, air, bidet, mattress, induction, softener, style, massage) × 3주거형(tworoom-style 제외 23조합):
- 각 조합에서 콘텐츠 rect를 bbox로 환산해 구한다(C7 게이트와 같은 방식).
- (a) **눕는 제품을 제외한** 조합들의 콘텐츠 **높이 비율**(높이/스테이지 높이)이 전부 0.34 ±0.04 안에 든다.
- (b) 눕는 제품(mattress)의 콘텐츠 폭 비율이 0.58 ±0.05.
- (c) 모든 조합에서 콘텐츠 폭 ≤ 스테이지 폭 78%, 좌우가 스테이지 밖으로 나가지 않음.
- (d) 콘텐츠 하단이 스테이지 높이의 35~95% 사이(바닥에 붙어 있음).
- (e) 확대 화질 회귀 방지: 375 DPR3에서 이미지 요소의 `style.width`와 `getBoundingClientRect().width` 비율 0.99~1.01, transform에 scale 성분 없음(C7 선래스터 유지 확인).
- 콘솔 error 0. 스크린샷 23장 + 컨택트 시트 `contact_uniform.png`(5열, 셀 라벨 `housing-slug`), 표를 `gate_results.json`에.

## 산출물 명세(클로드 확정 — 한 글자도 바꾸지 말 것)
`_prod_batches/ARTIFACTS.json`에 아래 `C8` 키를 그대로 추가한다(다른 키 유지, BOM 없이 indent 2). 통과가 어려우면 명세를 고치지 말고 REPORT에 사유를 적고 중단한다.
```json
"C8": {
  "files": ["_prod_batches/C8/REPORT.md", "_prod_batches/C8/check_uniform_size.py", "_prod_batches/C8/contact_uniform.png", "_prod_batches/C8/gate_results.json"],
  "grep": [["customer-home/client/src/components/home/1an/roomAnchors.ts", "export const UNIFORM_HEIGHT_PCT = 34"],
           ["customer-home/client/src/components/home/1an/roomAnchors.ts", "export const LYING_CATEGORY_WIDTH_PCT = 58"],
           ["customer-home/client/src/components/home/1an/roomAnchors.ts", "export function resolveUniformTarget"],
           ["customer-home/client/src/components/home/1an/ShowroomRealsceneView.tsx", "resolveUniformTarget"],
           ["customer-home/client/src/components/home/1an/roomAnchors.test.ts", "resolveUniformTarget"],
           ["customer-home/client/src/components/home/1an/roomAnchors.ts", "\"apt84-air\""]],
  "wired": [], "absent": ["_prod_batches/C8/patch-artifacts.mjs"], "maxLines": [],
  "minCount": [["_prod_batches/C8/shots", 23]]
}
```

## 금지·허용
- `bottomY`·`centerX` 값 변경 금지(방마다 다른 것이 맞다). `widthPct` 키 삭제 금지.
- C7의 선래스터·`committedScale` 구조 변경 금지.
- 34%·58%·78%가 어색해 보여도 바꾸지 말고 REPORT에 의견만 적을 것(최종 조정은 클로드가 컨택트 시트를 보고 한다).

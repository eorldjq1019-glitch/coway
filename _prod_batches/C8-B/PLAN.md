---
intent: C8(43afa12) 검수 — 높이는 33~34%로 균일해졌으나 **가로로 넓은 제품이 화면을 지나치게 차지한다**. 게이트 표 실측: 인덕션 폭 77.9%(78% 상한에 걸림), 안마의자 64.4%, 공기청정기 58.1%. 세로로 긴 정수기는 21.1%. 같은 높이인데도 부피감이 3배 차이 나서 "통일" 요구를 만족하지 못한다
risk: low
owns:
  - customer-home/client/src/components/home/1an/roomAnchors.ts
  - customer-home/client/src/components/home/1an/roomAnchors.test.ts
  - _prod_batches/C8-B/**
verify: cd customer-home && node scripts/check-artifacts.mjs C8-B && npx vitest run && npm run check && npm run build && npm run harness && python ../_prod_batches/C8-B/check_uniform_size.py
attempt: 1
prior_failure:
  - C8 게이트는 "높이가 목표에 맞는가"만 봤다. 폭이 78%까지 벌어져도 통과했다. 이번 게이트는 **폭 상한과 면적 편차**를 함께 본다
open:
  - none
---
# C8-B — 넓은 제품 폭 상한 강화

## 공통 규칙
재해석 금지. 미커밋 변경 원복 금지. push 금지. 세컨드브레인 접근 금지. 이미지·앵커 좌표(`bottomY`·`centerX`) 수정 금지. UI 기준 375px. 검증 포그라운드. 커밋 1개 `C8-B: 넓은 제품 폭 상한 50%로 강화(면적 편차 축소)`. REPORT는 명령 출력 원문.

## 사실(클로드 확인, `_prod_batches/C8/gate_results.json` 실측 46행)
- 높이 비율은 0.333~0.340으로 균일(눕는 제품 제외).
- 폭 비율은 0.136~0.779로 벌어진다. 0.55 초과: `studio/tworoom/apt84-induction`(0.779), `-massage`(0.644), `-air`(0.581), `-mattress`(0.578, 눕는 제품이라 정상).
- 현재 상한은 `roomAnchors.ts`의 78%(C8 4번 항목).

## 할 일
1. `roomAnchors.ts`에 상수 추가: `export const MAX_CONTENT_WIDTH_PCT = 50;` (눕는 제품 제외 상한). 눕는 4종(`mattress`·`bed-frame`·`massage-bed`·`onebody`)은 기존 `LYING_CATEGORY_WIDTH_PCT = 58` 유지, 이들에 대한 상한은 62%.
2. 크기 계산에서 높이 기준으로 잡은 결과의 **콘텐츠 폭이 상한을 넘으면 폭 기준으로 다시 맞춘다**(높이는 그만큼 줄어든다). 즉 최종 규칙: `높이 34%로 맞추되, 폭이 50%를 넘으면 폭 50%에 맞춘다`. 눕는 제품은 `폭 58%로 맞추되 62% 초과 금지`.
3. `UNIFORM_HEIGHT_PCT`·`LYING_CATEGORY_WIDTH_PCT` 값은 바꾸지 말 것. C7의 선래스터·`committedScale` 구조도 그대로.
4. 테스트 `roomAnchors.test.ts`: (a) 세로로 긴 bbox → 높이 34% 적용, (b) 가로로 넓은 bbox(예 w 0.9 h 0.35) → 폭 50%가 적용되고 높이는 34% 미만, (c) 눕는 제품 → 폭 58%, (d) 상한 경계값 1건. 기대값은 숫자 리터럴로 고정. 기존 테스트 삭제 금지.
5. 게이트 `_prod_batches/C8-B/check_uniform_size.py`: `_prod_batches/C8/check_uniform_size.py`를 복사해 판정만 강화한다.
   - (a) 눕는 제품 제외 모든 조합의 **폭 비율 ≤ 0.52**.
   - (b) 눕는 제품의 폭 비율 0.55~0.62.
   - (c) 눕는 제품 제외 조합의 **콘텐츠 면적 비율**(콘텐츠 폭×높이 / 스테이지 폭×높이)의 최대값이 최소값의 **3배 이하**(현재는 폭 0.779 대 0.136으로 5.7배).
   - (d) C8의 기존 판정(높이 0.34±0.04 — 단 폭 상한이 걸린 조합은 높이가 더 작을 수 있으므로 **상한이 걸린 행은 높이 검사에서 제외**하고 그 사실을 표에 `capped: true`로 남긴다), 바닥 위치, 좌우 넘침, 선래스터 회귀 검사는 그대로 유지.
   - 스크린샷 23장 + 컨택트 시트 `contact_uniform_b.png`(5열, 셀 라벨 `housing-slug`), 표를 `gate_results.json`에.

## 산출물 명세(클로드 확정 — 한 글자도 바꾸지 말 것)
```json
"C8-B": {
  "files": ["_prod_batches/C8-B/REPORT.md", "_prod_batches/C8-B/check_uniform_size.py", "_prod_batches/C8-B/contact_uniform_b.png", "_prod_batches/C8-B/gate_results.json"],
  "grep": [["customer-home/client/src/components/home/1an/roomAnchors.ts", "export const MAX_CONTENT_WIDTH_PCT = 50"],
           ["customer-home/client/src/components/home/1an/roomAnchors.ts", "UNIFORM_HEIGHT_PCT = 34"],
           ["customer-home/client/src/components/home/1an/roomAnchors.ts", "LYING_CATEGORY_WIDTH_PCT = 58"],
           ["customer-home/client/src/components/home/1an/roomAnchors.test.ts", "MAX_CONTENT_WIDTH_PCT"]],
  "wired": [], "absent": ["_prod_batches/C8-B/patch-artifacts.mjs"], "maxLines": [],
  "minCount": [["_prod_batches/C8-B/shots", 23]]
}
```

## 금지·허용
- 앵커 표의 `widthPct` 값 수정 금지(위치 데이터로만 남는다).
- 50%·62%·3배가 어색해 보여도 바꾸지 말고 REPORT에 의견만 적을 것.
- 게이트가 통과하지 않는다고 판정 기준을 완화하지 말 것. 계산을 고쳐서 통과시켜라.

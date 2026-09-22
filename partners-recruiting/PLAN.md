---
intent: 직전 배치(c7d6404, P1 IncomeSimulator 15개 카테고리 확장)를 agy+codex 교차검토한 결과, 접기/펼치기 토글 문구의 "10개"가 하드코딩되어 있어 향후 DEFAULT_VISIBLE_COUNT나 CATEGORIES 개수가 바뀌면 문구가 실제 숨겨진 개수와 달라지는 결함을 발견함(agy 리뷰 지적, 클로드가 코드로 재확인). 이것만 고친다.
risk: low (문자열 하드코딩 → 계산식 치환, 로직 변경 없음)
owns:
  - client/src/components/IncomeSimulator.tsx
owns_source: 클로드가 grep으로 확인함 — client/src/components/IncomeSimulator.tsx:149의 JSX 삼항연산자 문자열에 "10개"가 리터럴 하드코딩되어 있음. CATEGORIES와 DEFAULT_VISIBLE_COUNT는 이미 incomeSimulatorCategories.ts에서 import돼 있으므로(같은 파일 상단) 추가 import 없이 계산 가능함.
verify: npx tsc --noEmit && npx vitest run client/src/components/IncomeSimulator.test.tsx && npm run build && npm run harness
attempt: 1
prior_failure:
  - none
open:
  - none
---

# P1-fix — 접기/펼치기 토글 문구 하드코딩 수정

## 할 일
`client/src/components/IncomeSimulator.tsx:149`의
`{expanded ? "접기 ▴" : "나머지 10개 제품군 보기 ▾"}`
를
`{expanded ? "접기 ▴" : \`나머지 ${CATEGORIES.length - DEFAULT_VISIBLE_COUNT}개 제품군 보기 ▾\`}`
로 바꿔라. 다른 줄은 건드리지 마라.

## 검증
`npx tsc --noEmit && npx vitest run client/src/components/IncomeSimulator.test.tsx && npm run build && npm run harness` 전부 exit 0. 파이프로 감싸지 마라.

## 하지 말 것
- 다른 결함(agy가 지적한 나머지 4건)은 이 배치 범위 밖이다. 손대지 마라 — 이미 검토 후 의도된 것이거나 별도 이슈로 분류됨.
- `git push` 금지. 세컨드브레인 금고 접근 금지.

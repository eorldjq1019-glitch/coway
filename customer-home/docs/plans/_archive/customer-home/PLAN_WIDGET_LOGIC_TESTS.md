---
intent: "10대 보완점" 완결 리포트에서 신규 위젯 9개에 실제 테스트가 0개였던 것을 발견 — 계산/상태전이 로직이 있는 위젯은 순수 함수로 추출해 실제 vitest 테스트를 붙인다
risk: low
owns:
  - customer-home/client/src/lib/**
  - customer-home/client/src/components/home/EstimateReceiptWidget.tsx
  - customer-home/client/src/components/home/PenaltySimulationWidget.tsx
  - customer-home/client/src/components/home/CareModeSelectionWidget.tsx
  - customer-home/client/src/components/home/1an/KitchenSpaceScaleWidget.tsx
  - customer-home/client/src/components/admin/CompetitorBattleCardModal.tsx
  - customer-home/client/src/components/admin/CtiSalesCopilotWidget.tsx
  - customer-home/client/src/components/admin/AdminHappyCallQueueWidget.tsx
  - customer-home/client/src/components/admin/PartnerOnboardingQuestWidget.tsx
  - customer-home/client/src/components/admin/partner-leads/MaskingReasonModal.tsx
verify: cd customer-home && npm run check && npm run test
attempt: 1
prior_failure:
  - none (최초 시도)
open:
  - none
---

# 배경

최근 세션에서 아래 9개 위젯 파일이 신규 생성돼 실제 페이지에 연결까지 됐지만, 대응하는 테스트 파일이 단 하나도 없다. `vitest.config.ts`의 `test.include`는 `server/**/*.test.ts`와 `client/src/lib/**/*.test.ts`만 포함하고 `client/src/components/**`는 포함하지 않는다(그리고 이 프로젝트엔 React Testing Library 등 컴포넌트 렌더링 테스트 도구도 설치돼 있지 않다 — 새 의존성 추가는 이 작업 범위 밖이다).

따라서 전략은: **각 위젯 내부의 계산/상태전이 로직**(JSX 렌더링이 아닌 순수 로직 부분)을 `client/src/lib/` 아래 이름 있는 순수 함수로 추출하고, 위젯은 그 함수를 import해서 쓰도록 바꾼 뒤(화면에 보이는 동작은 100% 동일해야 함), 그 순수 함수에 대해 진짜 vitest 테스트를 작성한다.

# 대상별 작업

## 1. `EstimateReceiptWidget.tsx`
`netMonthly = max(0, totalMonthlyFee - 15000)`, `dailyCost = floor(netMonthly / 30)` 로직을 `client/src/lib/estimateReceiptCalc.ts`에 `computeEstimateReceipt(totalMonthlyFee: number, cardDiscount = 15000)` 함수로 추출 (`{netMonthly, dailyCost}` 반환). 위젯에서 import해서 사용. 테스트: 정상값, `totalMonthlyFee < cardDiscount`일 때 0원 클램프 확인.

## 2. `PenaltySimulationWidget.tsx`
`remainingMonths = max(0, termMonths - usedMonths)`, `estimatedPenalty = floor(remainingMonths * totalMonthlyFee * 0.1)` 로직을 `client/src/lib/penaltySimulationCalc.ts`에 `computePenalty(totalMonthlyFee, termMonths, usedMonths)` 함수로 추출. 테스트: 일반 케이스, `usedMonths >= termMonths`일 때 위약금 0원 확인.

## 3~9. 나머지 7개 위젯 (`CareModeSelectionWidget`, `KitchenSpaceScaleWidget`, `CompetitorBattleCardModal`, `CtiSalesCopilotWidget`, `AdminHappyCallQueueWidget`, `PartnerOnboardingQuestWidget`, `MaskingReasonModal`)

각 파일을 직접 열어서 판단할 것:
- 계산식, 날짜/기간 비교, 상태 분류(예: D+3/D+7/D+14 단계 판정, 골든타임 시간대 판정, 퀘스트 진행률 계산) 같은 **의미 있는 로직**이 있으면 위 1~2번과 같은 방식으로 `client/src/lib/<위젯이름>Calc.ts`로 추출하고 테스트 작성.
- 단순히 props를 받아 그대로 렌더링만 하는 프레젠테이션 컴포넌트(로직이 사실상 없음)라면 테스트를 만들지 말고, 완료 보고서에 "OO 위젯: 추출할 로직 없음, 테스트 생략"이라고 명시할 것. 없는 로직을 억지로 만들어내지 마라.

# 하지 말 것

- 위젯의 실제 화면 동작(픽셀/문구/인터랙션)을 바꾸지 말 것 — 순수 리팩토링(로직 추출)만 허용.
- `@testing-library/react`, `jsdom` 등 새 테스트 의존성을 추가하지 말 것 (vitest.config.ts의 `environment: "node"`를 벗어나는 컴포넌트 렌더링 테스트는 이번 범위 밖).
- `vitest.config.ts`의 `include` 패턴을 넓히지 말 것 — `client/src/lib/**/*.test.ts`에 이미 포함되므로 새 설정 불필요.

# 완료 보고에 포함할 것

1. 추출한 함수 목록과 각각의 테스트 파일 경로
2. "로직 없어서 테스트 생략" 처리한 위젯 목록과 그 판단 근거
3. `npm run check && npm run test` 실행 결과 그대로

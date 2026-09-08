---
intent: 사장님 발견(2026-09-07) — 파트너스 지갑 카드가 "정수기·공기청정기·비데 각 1대" 라벨 아래 5,221,800원을 표시. 공식(computePayout)은 맞지만 지갑 금액이 시나리오가 아니라 아래 수익 시뮬레이터의 값(30대 기준)으로 덮어써지고, 시뮬레이터가 마운트 즉시 onNetChange를 쏴서 첫 화면부터 라벨과 금액이 어긋난다
risk: low
owns:
  - partners-recruiting/client/src/components/WalletCard.tsx
  - partners-recruiting/client/src/components/IncomeSimulator.tsx
  - partners-recruiting/client/src/pages/Home.tsx
  - partners-recruiting/client/src/components/WalletCard.test.tsx
  - partners-recruiting/client/src/components/IncomeSimulator.test.tsx
  - partners-recruiting/client/src/pages/Home.test.tsx
  - _prod_batches/HOTFIX16-B/**
verify: cd partners-recruiting && node ../customer-home/scripts/check-artifacts.mjs HOTFIX16-B && npm test && npm run build
attempt: 1
prior_failure:
  - none
open:
  - none
---

# HOTFIX16-B — 지갑 금액이 시뮬레이터 값으로 덮어써짐 (2026-09-07)

## 사실(클로드 확인, HEAD 16636ab)
- `IncomeSimulator.tsx:59-66` payout이 바뀔 때마다(마운트 직후 포함) `onNetChange(net)` 호출 → `Home.tsx:230` `setAmountSource("simulator")` → `WalletCard.tsx:212` `displayAmount`가 시뮬레이터 값으로 교체되지만 라벨·"최대 …원 (각 1대 기준 예시)" 문구는 시나리오 것 그대로. 사장님 화면: 각 1대 라벨에 5,221,800원(= 30대 × 180,000 × 0.967).
- 시나리오 좌우 전환 시 `WalletCard`는 `setSource("scenario")`로 복귀하나, 첫 화면은 시뮬레이터 마운트 이펙트가 즉시 덮는다.

## 할 일(선택지 없음)
1. `IncomeSimulator`: 마운트 시점에는 `onNetChange`를 호출하지 않는다. **사용자가 단위를 실제로 변경한 뒤**(`setUnits` 핸들러 안에서 플래그 `touchedRef = true`)에만 호출. 이펙트 의존 배열은 그대로 두고 `touchedRef.current`가 false면 return.
2. `WalletCard`: `source === "simulator"`일 때 헤더 라벨을 "내 조건으로 계산한 예시"로, 하단 문구를 `최대 …원 (시뮬레이터 입력 기준)`으로 바꾼다. 시나리오 라벨·sublabel을 시뮬레이터 금액과 함께 보여주는 조합은 금지.
3. 테스트: (a) 시뮬레이터 마운트 후 `onNetChange` 미호출, + 클릭 후 1회 호출 (b) `currentAmount` 전달 시 WalletCard 텍스트에 시나리오 라벨("정수기 3대 추천 시" 등)이 없고 "시뮬레이터 입력 기준"이 있음 (c) 좌우 전환 후 시나리오 라벨·`computePayout(items).net` 일치.

## 규칙
재해석 금지. push 금지. 세컨드브레인 접근 금지. 대화형 명령 금지. 테스트 삭제·약화 금지. `computePayout`·시나리오 정의·트래킹 변경 금지. 커밋 1개, 제목 `HOTFIX16-B: 지갑 금액 시뮬레이터 덮어쓰기 정정(마운트 시 미전파 + 출처 라벨 분리)`. REPORT 원문.

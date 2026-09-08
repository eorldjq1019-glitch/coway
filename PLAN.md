---
intent: 고객에게 보이는 하드코딩 금액을 CMS 값으로 바꾸고 중복 함수 4쌍을 단일 진실원으로 합친다
risk: high
owns:
  - customer-home/shared/cardDiscountSummary.ts
  - customer-home/shared/cardDiscountSummary.test.ts
  - customer-home/shared/pii.ts
  - customer-home/shared/pii.test.ts
  - customer-home/client/src/components/home/1an/BudgetSlider.tsx
  - customer-home/client/src/components/home/1an/CartBenefitCalculator.tsx
  - customer-home/client/src/services/voiceAiEngine.ts
  - customer-home/server/db/crmActivities.ts
  - customer-home/server/routers/products.ts
  - customer-home/client/src/components/admin/NewLeadToast.tsx
  - customer-home/client/src/lib/formatMoney.ts
  - customer-home/client/src/lib/formatMoney.test.ts
  - customer-home/client/src/lib/priceLabel.ts
  - customer-home/client/src/lib/phone.ts
  - customer-home/client/src/lib/phone.test.ts
  - customer-home/client/src/components/admin/AdminManualLeadModal.tsx
  - customer-home/client/src/locales/ko.json
  - customer-home/client/src/locales/en.json
  - customer-home/client/src/locales/ja.json
  - customer-home/client/src/locales/zh.json
  - customer-home/client/src/locales/vi.json
  - customer-home/client/src/locales/th.json
  - customer-home/client/src/locales/id.json
  - customer-home/client/src/locales/ms.json
verify: cd customer-home && npm run check && npx vitest run && npm run harness && npm run build
attempt: 1
prior_failure:
  - A1에서 owns에 파생 파일(db/core.ts)을 안 적어 owns 위반으로 잡혔다. 이번엔 마스킹·포맷 함수를 쓰는 호출부와 테스트 파일까지 owns에 미리 넣었다
open:
  - none
---

# A2 — 단일 진실원: 고객 금액 + 중복 함수 통합

## 공통 규칙

- 계획을 **재해석하지 마라.** 애매하면 `open`으로 보고하고 그 부분만 멈춘다.
- 미커밋 변경을 원복하지 마라. `owns` 밖 파일은 **읽어도 되지만 고치지 마라.**
  고쳐야 할 것 같으면 고치지 말고 REPORT에 적어라.
- **push 금지.** 커밋까지만. **세컨드브레인 접근 금지.**
- 문구를 바꾸면 **8개 로케일 전부** 실제 번역을 넣는다. 영어 복붙 금지.
- REPORT에는 명령 **출력 원문**을 붙인다.

## 사실 (클로드가 코드로 확인한 것)

### 고객에게 나가는 하드코딩 금액
1. `customer-home/client/src/components/home/1an/BudgetSlider.tsx:111`
   `제휴카드 결제 할인 적용 (-1.3만원/월)` — CMS가 아니라 코드에 박힌 금액.
2. `customer-home/client/src/components/home/1an/CartBenefitCalculator.tsx:145`
   `tier: "전월 30만원 실적"` — 카드사별 실제 조건과 무관한 고정 문구.
3. `customer-home/client/src/services/voiceAiEngine.ts:69`
   AI가 고객에게 `"현재 제휴카드 결합 시 월 13,000원 추가 할인이 적용되어..."` 를 **발화**한다.
4. `customer-home/client/src/services/voiceAiEngine.ts:66`
   실제 조회 없이 `"필터 잔여 수명이 5% 미만으로 감지되었습니다."` 를 항상 같은 값으로 말한다.

### 중복 함수
5. `customer-home/shared/pii.ts:7` ↔ `customer-home/server/db/crmActivities.ts:27`
   — `maskPhoneNumber` 2벌. **폴백이 다르다**(`"****"` vs **원본 반환**). 원본 반환은 마스킹 실패다.
6. `customer-home/shared/pii.ts:32` / `server/routers/products.ts:17` /
   `client/src/components/admin/NewLeadToast.tsx:12` — 이름 마스킹 3벌.
   빈 입력 결과가 `""` / `"파트너"` / `"고객"` 로 제각각.
7. `client/src/lib/formatMoney.ts:43` ↔ `client/src/lib/priceLabel.ts:7`
   — `formatMonthlyOrInquiry` 2벌. formatMoney 쪽은 주석에 "duplicates forbidden"이라
   써놓고 정작 참조 0건이다.
8. `client/src/lib/phone.ts:3` ↔ `client/src/components/admin/AdminManualLeadModal.tsx:65`
   — 전화 포맷 인라인 재구현. **02 지역번호 처리가 빠져 서울 유선번호가 깨진다.**

## 할 일

### 1. `customer-home/shared/cardDiscountSummary.ts` 신규 (순수 함수)

```ts
import type { AffiliateCardRule } from "./pricing.js";

export interface CardDiscountPeak { discount: number; minSpend: number; }

/** 모든 제휴카드 구간 중 할인액이 가장 큰 것. 값이 없으면 null. */
export function maxCardDiscount(cards: AffiliateCardRule[] | undefined | null): CardDiscountPeak | null
```

규칙:
- 카드가 없거나 구간이 하나도 없으면 `null`.
- 할인액이 같으면 **minSpend 가 낮은 쪽**을 고른다(고객에게 유리한 조건).
- 할인액이 0인 구간은 후보에서 제외한다.

`cardDiscountSummary.test.ts` 에 최소 4개 `it(...)`:
빈 배열 → null / 구간 없는 카드만 → null / 최댓값 선택 / 동점이면 minSpend 낮은 쪽.

### 2. 하드코딩 금액 제거

- `BudgetSlider.tsx:111` 은 `trpc.pricingRules` 로 받은 `cards` 에 `maxCardDiscount` 를 적용해
  실제 금액을 쓴다. **`null` 이면 그 문구 줄 자체를 렌더하지 마라.** "0원"이라고 쓰지 마라.
- `CartBenefitCalculator.tsx:145` 의 `"전월 30만원 실적"` 도 같은 값의 `minSpend` 로 만든다.
  `null` 이면 해당 항목을 감춘다.
- `voiceAiEngine.ts` 는 **금액·수치를 말하지 않도록 문구만 바꾼다**:
  - `:69` → `"제휴카드 결합 할인 조건을 확인해 안내드리겠습니다. 견적서를 문자로 보내드릴까요?"`
  - `:66` → `"필터 상태를 조회해 드리겠습니다. 잠시만 기다려 주세요."`

### 3. 마스킹 단일화
`customer-home/shared/pii.ts` 를 **유일한 원본**으로 삼는다.
- `crmActivities.ts:27` 의 `maskPhoneNumber` 를 지우고 `shared/pii.js` 에서 import.
- `products.ts:17` 의 `maskPartnerName`, `NewLeadToast.tsx:12` 의 `maskCustomerName` 도
  `shared/pii.ts` 의 이름 마스킹 함수를 쓰도록 바꾼다.
- **마스킹에 실패하거나 값이 이상하면 원본을 반환하지 마라.** `"****"` 를 반환한다.
- 빈 입력의 반환값을 하나로 정한다: **`"****"`**.
  기존 호출부가 `"파트너"` / `"고객"` 을 기대하면, 그 **표시 문구는 호출부에서** 붙여라
  (마스킹 함수가 도메인 단어를 알면 안 된다).
- `pii.test.ts` 에 빈 입력·짧은 입력·정상 입력 단언을 넣어라.

### 4. `formatMonthlyOrInquiry` 중복 제거
`priceLabel.ts` 를 남기고 `formatMoney.ts` 의 중복 정의를 지운다(참조 0건인 쪽).
`formatMoney.ts` 를 import 하던 곳이 있으면 `priceLabel.ts` 로 바꾼다.

### 5. 전화 포맷 통일
`AdminManualLeadModal.tsx:62-67` 의 인라인 `handlePhoneChange` 를 지우고
`client/src/lib/phone.ts` 의 `formatPhoneInput` 을 쓴다.
`phone.test.ts` 에 최소 3개 `it(...)`:
- `"0212345678"` → `"02-1234-5678"` (**서울 유선번호**)
- `"01012345678"` → `"010-1234-5678"`
- `""` → `""`

`formatPhoneInput` 이 02를 처리하지 못하면 **그 함수를 고쳐라**(owns 안이다).

## 하지 마라 / 단, 이건 해도 된다

- **하지 마라**: `voiceAiEngine` 을 실제 데이터에 연동하는 것. 이번엔 **문구만** 고친다.
- **하지 마라**: `shared/pricing.ts` 의 `DEFAULT_PRICING_RULES` 금액을 바꾸는 것.
- **단, 해도 된다**: 문구 변경에 따라 8개 로케일에 키를 추가하는 것.
- **단, 해도 된다**: 마스킹 통일 때문에 깨지는 기존 테스트의 기대값을 새 규칙에 맞게 고치는 것.
  (단, 테스트를 삭제하거나 단언을 약화시키지 마라.)

## 완료 조건

`cd customer-home && npm run check && npx vitest run && npm run harness && npm run build` 가 **exit 0**.
추가로 `node scripts/check-artifacts.mjs CL-A2` 가 exit 0.
두 명령의 출력을 REPORT에 그대로 붙여라.

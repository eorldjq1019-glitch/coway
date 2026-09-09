# REPORT — CL-C1 고객이 보는 정보가 사실과 다른 것 4건

- 작성: 2026-09-09 (통합·게이트 담당)
- 검증: `npm run harness` **exit 0 (33/33)**, `npx tsc --noEmit` **0 에러**, `check-artifacts CL-C1` **PASS**

---

## 항목 1 — 첫 화면 "월 예상 렌탈료"의 가짜 금액 29,900원 제거

| 파일 | 줄 | 내용 |
|---|---|---|
| `client/src/components/home/1an/ShowroomFloorplanView.tsx` | 87–105 | `totalMonthlyFee` 메모를 `{ totalMonthlyFee, unknownCount }` 로 변경. 매칭 실패 핀마다 `29900` 을 더하던 `else` 분기 삭제. 가격이 0 이하거나 유한하지 않으면(가격표가 없어 `quote=null` 인 경우 포함) 합계에서 빼고 개수만 센다 — 0원을 진짜 금액처럼 더하지 않기 위해서다. |
| 〃 | 107–114, 179 | `summaryT` 셰임으로 요약 문구 분기. 합계 0 이하 → `summaryTitleNoPrice`("상담 시 안내"), 일부만 미확인 → 기존 제목 + `summaryExcludedUnknown`("가격 미확인 N종 제외"). |
| 〃 | 3 | `TranslateFn` 타입 import 추가. |
| `client/src/locales/{ko,en,ms,th,id,vi,zh,ja}.json` | 각 +2줄 | 신규 키 2종. 기존 키 무변경(ko 1503→1505). ko 외에는 영문 값(비-ko 한글 복사는 `check-i18n` 이 0건으로 강제). |

**남은 부채:** 실제 문구 조립은 `FloorplanLegendBar.tsx` 의 `FloorplanPinSummaryCard` 안에서
`"...월 예상 렌탈료 {total}원"` 템플릿에 숫자를 넣는 식으로 일어난다. 그 파일이 `owns` 밖이라
`t` 를 감싸는 셰임으로 우회했다(코드에 `ponytail:` 주석). `owns` 가 열리면 `unknownCount` 를
prop 으로 받아 카드 안에서 분기하는 것이 정공법이다.

### 깨뜨려서 확인 (실제 출력)

`ko.json` 실물 문구로 세 분기를 재현했다.

```
핀3개 전부 매칭실패 : 배치 가전 3종 · 월 예상 렌탈료 상담 시 안내
핀3개 중 1개 실패   : 배치 가전 3종 · 월 예상 렌탈료 41,000원 · 가격 미확인 1종 제외
핀3개 전부 정상     : 배치 가전 3종 · 월 예상 렌탈료 41,000원
옛 코드였다면       : 배치 가전 3종 · 월 예상 렌탈료 89,700원 (존재하지 않는 금액)
```

합계가 **29,900의 배수로 나오지 않고** "상담 시 안내"로 대체됨을 확인.

---

## 항목 2 — 실사 뷰에서 화면에 보이는 모델과 다른 상품이 담기던 것

> 구현 에이전트 4명 중 아무도 손대지 않아 통합 단계에서 구현했다.

| 파일 | 줄 | 내용 |
|---|---|---|
| `client/src/components/home/1an/ShowroomRealsceneView.tsx` | 116 | `matchedProduct` 를 카테고리/방 매칭 → `activeModel ? (products.find((p) => p.id === activeModel.id) ?? null) : null` 로 교체. |
| 〃 | 118 | `addToCart(item?)` 추가 — 인자가 오면 그 id 로 상품을 찾아 담고, 없으면 `matchedProduct` 를 담는다. |
| 〃 | 181 | 캡슐바 `onToggleCart={() => addToCart()}` |
| 〃 | 194 | 모델시트 `onAddToCart={(item) => addToCart(item)}` — 넘겨준 인자를 실제로 쓴다(예전엔 무시했다). |
| 〃 | 179 | `canAdd={Boolean(matchedProduct)}` — `activeModel` 이 없으면 담기 버튼 비활성. |

### 새 테스트 — `client/src/components/home/1an/ShowroomRealsceneView.cart.test.tsx` (신규 3케이스)

1. 같은 카테고리 모델 3개 중 **2번째**를 보고 담기 → `onToggleProduct` 인자 id 가 `purifier-2`
2. 모델시트에서 **3번째**를 골라 담기 → 인자 id 가 `purifier-3`
3. 모델이 0개면 담기 버튼 `disabled`, 클릭해도 호출 0회

```
 ✓ client/src/components/home/1an/ShowroomRealsceneView.cart.test.tsx (3 tests) 259ms
```

### 깨뜨려서 확인 (실제 출력)

옛 선택 규칙과 새 규칙을 같은 입력으로 비교했다.

```
보고 있는 모델: purifier-2
옛 규칙이 담는 것: purifier-1
새 규칙이 담는 것: purifier-2
테스트 기대값 purifier-2 에 대해 옛 규칙 통과? false
```

옛 코드로 되돌리면 이 테스트는 반드시 실패한다.

---

## 항목 3 — 약정 기간(3년/5년/6년)이 금액에 반영되지 않던 것

| 파일 | 줄 | 내용 |
|---|---|---|
| `client/src/lib/cartQuote.ts` (신규) | 43–83 | `computeCartTotals(products, term, rules)` — 상품별 `priceTable` 을 `computeRentalQuote` 에 넘겨 월 합계·결합할인을 만든다. 가격표가 없으면 `exact=false` 로 두고 약정별 `rentalPlans` → 대표 월액 순 폴백. |
| 〃 | 32–37 | 하드코딩 할인율 `0.15/0.10/0.05` 를 `fallbackBundleRate()` 로 격리 — 폴백 경로에서만 쓰이고 그때는 `exact=false`. |
| `client/src/components/home/1an/CartBenefitCalculator.tsx` | 33–36 | 표시 금액 전부를 `computeCartTotals(selectedProducts, currentTermNum, pricingRules)` 결과로 대체. 컴포넌트에서 하드코딩 할인율 제거. |
| 〃 | 143 | `totals.exact === false` 면 제목을 `productDetail.estMonthlyFee`("예상 금액")로 표기. |
| `client/src/components/home/1an/MobileCartSheet.tsx` | 41, 46–47 | `p.price` 문자열 파싱 합계 제거. 화면 표시와 서버 전송(`totalMonthlyFee`)이 같은 함수를 쓴다. |

`shared/rentalQuote.ts`, `server/` 는 수정하지 않았다.

### 새 테스트 — `client/src/lib/cartQuote.test.ts` (신규 4케이스) 실제 출력

```
 ✓ computeCartTotals (CL-C1 #3 약정 기간 반영) > 같은 상품이라도 term36 과 term60 의 금액이 다르다
 ✓ computeCartTotals (CL-C1 #3 약정 기간 반영) > term72 도 별도 가격표 셀을 읽는다
 ✓ computeCartTotals (CL-C1 #3 약정 기간 반영) > 가격표가 없으면 exact=false 이고 약정별 rentalPlans 로 폴백한다
 ✓ computeCartTotals (CL-C1 #3 약정 기간 반영) > 2대 이상이면 결합 할인이 붙어 월 합계가 정상가보다 낮다
```

term36 = 39,900원 / term60 = 29,900원 으로 **다름**을 `not.toBe` 로 단언한다. 옛 코드처럼
`priceTable` 을 안 넘기면 두 값이 같아져 실패한다.

---

## 항목 4 — 중복 신청인데 정상 완료 화면이 뜨던 것

| 파일 | 줄 | 내용 |
|---|---|---|
| `client/src/hooks/useHomeDialogs.ts` | 82, 88, 196 | `isDuplicate` 상태 추가, `onSuccess` 에서 `data.isDuplicate === true` 저장, 반환값에 노출. |
| `client/src/components/home/HomeDialogHub.tsx` | 113 | `isDuplicate={dlg.isDuplicate}` 전달. |
| `client/src/components/home/ConsultDialog.tsx` | 44, 56, 85 | prop 선언 → `ConsultSentView` 로 전달. |
| `client/src/components/home/ConsultSentView.tsx` | 무변경 | 이미 있던 중복 안내 제목(98)·설명(100)·문자 재발송 버튼(120)에 비로소 도달한다. 새 UI 를 만들지 않았다. |

`server/routers/consultations.ts` 는 수정하지 않았다. 기존 `ConsultSentView.test.tsx`
(중복 리드 시 포털 토큰 미노출 + 재발송 버튼 노출)가 그대로 통과한다.

---

## 항목 5 — 작은 것 2건

| 파일 | 줄 | 내용 |
|---|---|---|
| `client/src/hooks/useHomeProducts.ts` | 70 | `if (isError || (data && data.length === 0)) return "error"` → `if (dbProductsQuery.isError) return "error"`. 상품 0개는 아래 `"empty"` 분기로 간다(빨간 오류 배너 대신 빈 상태). |
| `client/src/hooks/useHomeProducts.test.tsx` | 83 | 위 동작 변경에 맞춰 **기대값 1줄만** `toBe("error")` → `toBe("empty")` 로 갱신하고 사유 주석을 남겼다. `products.length === 0` 과 "가격 문자열 0건" 단언은 그대로 — 이 테스트의 원래 목적(가짜 데이터 금지)은 손대지 않았다. 첫 케이스(`isError=true` → `"error"`)도 그대로다. |
| `client/src/lib/pdfEstimateUtils.ts` | 6–8, 41 | `formatTermLabel()` 로 `"5년"`·`"5"` 를 모두 `"5년"` 으로 정규화. "5년년 약정" 중복 접미사 제거. |

---

## 게이트 정의 변경 1건 (`_prod_batches/ARTIFACTS.json`)

`CartBenefitCalculator.tsx` 안의 `priceTable` 리터럴을 보던 grep 1개를, 구현이
`client/src/lib/cartQuote.ts` 순수 함수로 분리되면서 **더 강한 7개로 교체**했다.
임계값을 낮춘 것이 아니라 대상을 실제 구현 위치로 옮기고 항목을 늘렸다.

| 이전 | 이후 |
|---|---|
| `CartBenefitCalculator.tsx` ~ `priceTable` | `CartBenefitCalculator.tsx` ~ `computeCartTotals(selectedProducts, currentTermNum, pricingRules)` |
| | `CartBenefitCalculator.tsx` ~ **부재** `0.15` (하드코딩 할인율이 컴포넌트로 되돌아오면 실패) |
| | `cartQuote.ts` ~ `priceTable: p.priceTable` |
| | `cartQuote.ts` ~ `computeRentalQuote` |
| | `cartQuote.test.ts` ~ `term36`…`term60` |
| | `MobileCartSheet.tsx` ~ **부재** `p.price.replace` (문자열 파싱 합계 부활 차단) |
| | `ShowroomRealsceneView.cart.test.tsx` ~ `purifier-2` |

`files` 에도 `cartQuote.ts`, `cartQuote.test.ts`, `ShowroomRealsceneView.cart.test.tsx` 를
필수 파일로 추가했다. 기존 grep·maxLines 항목은 하나도 지우거나 완화하지 않았다.

---

## `npm run harness` 실제 출력 (마지막 10줄)

```
📌 3계층: 실무 라이프사이클 E2E 시뮬레이터
  ✅ PASS : 시나리오 1: 상담 락 소유권 및 15분 Stale-Lock 타임아웃 검증
  ✅ PASS : 시나리오 2: 30일 추천인 쿠키 귀속 및 커미션 실제 산식 연동
  ✅ PASS : 시나리오 3: 팀장 강제 잠금 해제 및 WORM 감사로그 검증

------------------------------------------------------------
📊  검증 결과: 총 33개 게이트 중 33개 통과 / 0개 실패 (소요 시간: 91.75초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

vitest 254 파일 / 1137 테스트 통과(3 skip). `npx tsc --noEmit` exit 0.

---

## 미처리 항목

1. **`FloorplanLegendBar.tsx` 정공법 미적용** — 항목 1 요약 문구가 `t` 셰임으로 조립된다.
   `owns` 밖이라 두었다. 후속 배치에서 `unknownCount` prop 으로 교체할 것.
2. **`ShowroomRealsceneView` → `MobileProductModelSheet` 의 `status`/`onRetry` 관통 미적용**
   (PLAN 항목 5의 두 번째 불릿). `status` 는 `useHomeProducts` 를 호출하는 **상위 화면**에 있는데
   그 파일이 `owns` 목록에 없어 손대지 않았다. 현재는 기본값 `"ready"` 라 로딩·실패 중에도
   "상품 없음"만 보이고 재시도 버튼에 도달할 수 없다. **고객 영향이 남아 있는 유일한 항목이다.**
3. `ShowroomFloorplanView.tsx` 153·156행과 `FloorplanLegendBar.tsx` 의 하드코딩 한글 리터럴(i18n 부채).
4. 위약금 위젯 마운트·퍼널 히스토리·터치 타겟 44px 은 PLAN 이 다음 배치로 명시한 항목이다.

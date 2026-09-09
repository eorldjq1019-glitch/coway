---
intent: 고객이 보는 가격과 담은 상품이 사실과 다르다 — 가짜 금액, 다른 상품 담기, 중복 신청 가짜 완료를 고친다
risk: high
owns:
  - customer-home/client/src/components/home/1an/ShowroomFloorplanView.tsx
  - customer-home/client/src/components/home/1an/ShowroomRealsceneView.tsx
  - customer-home/client/src/components/home/1an/CartBenefitCalculator.tsx
  - customer-home/client/src/components/home/1an/MobileCartSheet.tsx
  - customer-home/client/src/components/home/1an/MobileProductModelSheet.tsx
  - customer-home/client/src/components/home/ConsultDialog.tsx
  - customer-home/client/src/components/home/ConsultSentView.tsx
  - customer-home/client/src/components/home/HomeDialogHub.tsx
  - customer-home/client/src/hooks/useHomeDialogs.ts
  - customer-home/client/src/hooks/useHomeProducts.ts
  - customer-home/client/src/lib/pdfEstimateUtils.ts
  - customer-home/_prod_batches/REPORT_CL-C1.md
verify: cd customer-home && npm run harness
attempt: 1
open:
  - none
---

# CL-C1 — 고객이 보는 정보가 사실과 다른 것 4건

**risk: high. 고객에게 보이는 금액과 계약 대상 상품을 다룬다.**
4건 다 실측으로 확인했다. 아래 근거를 먼저 읽고 시작해라.

---

## 1. 첫 화면 "월 예상 렌탈료"에 가짜 금액 29,900원이 섞인다

`components/home/1an/ShowroomFloorplanView.tsx` 의 `totalMonthlyFee` :
```js
const prod = selectedProducts?.find(...) || products?.find(...);
if (prod) { ... sum += q?.monthlyFee ?? prod.monthlyFee ?? 0; }
else { sum += 29900; }      // ← 매칭 실패한 핀마다 29,900원을 더한다
```
이 합계가 `FloorplanLegendBar` 의 "배치 가전 N종 · 월 예상 렌탈료 M원" 으로 나간다.
**고객이 이 앱에서 보는 첫 번째 가격이 여기다.**

**고치는 법**
- `else { sum += 29900; }` 를 **삭제**한다.
- 매칭 실패한 항목은 금액에서 빼고 **개수만 따로 센다.**
- 합계 옆에 미확인 항목이 있으면 `"가격 미확인 N종 제외"` 를 표기한다(i18n 키 사용).
- **미확인이 전부라 합계가 0이면 금액 대신 `"상담 시 안내"` 를 보여줘라.** 0원이라고 쓰지 마라.

## 2. 실사 뷰에서 화면에 보이는 모델과 다른 상품이 담긴다

`components/home/1an/ShowroomRealsceneView.tsx` :
```js
const matchedProduct = products.find((p) => p.category === currentAppliance.category || p.room === currentAppliance.room) ?? null;
```
캡슐바는 `activeModel` 의 이름·가격을 보여주는데(`monthlyFee={activeModel?.monthlyFee}`),
담기는 `matchedProduct` 를 담는다(`onToggleCart={() => matchedProduct && onToggleProduct(matchedProduct)}`).
모델시트가 `onAddToCart({...activeProduct})` 로 인자를 넘겨도 **호출부가 인자를 무시**한다.

→ 정수기 8개 모델 중 5번째를 보고 담으면 **카테고리/방이 먼저 일치하는 다른 모델**이 담긴다.
이 잘못된 상품이 장바구니와 상담 신청서에 그대로 실려 영업에 넘어간다.

**고치는 법**
- `matchedProduct` 를 **`activeModel` 기준**으로 바꾼다:
  `products.find((p) => p.id === activeModel?.id) ?? null`
- `MobileProductModelSheet` 의 `onAddToCart` 가 **넘겨준 인자를 실제로 쓰도록** 호출부를 고친다.
- `activeModel` 이 아직 없을 때(로딩 중) `canAdd` 가 false 여야 한다. 담기 버튼이 눌리면 안 된다.
- **`components/home/1an/` 아래에 vitest 를 하나 남겨라**: 같은 카테고리 모델 3개가 있을 때
  2번째를 선택하면 담기는 것도 2번째인지 검사한다. 이 게이트가 없으면 다음에 또 뒤집힌다.

## 3. 약정 기간을 바꿔도 금액이 안 바뀐다 (가격이 서버 규칙과 무관)

`components/home/1an/CartBenefitCalculator.tsx` 가 `computeRentalQuote` 를 호출하는데
**`priceTable` 을 넘기지 않는다.** `shared/rentalQuote.ts` 의 `computeRentalQuote` 는 첫 줄이
`if (!priceTable?.cells) return null;` 이다 → **`quoteResult` 는 항상 null.**

그래서 실제 표시 금액은 그 아래 하드코딩된 `0.15 / 0.10 / 0.05` 할인율로 계산된다.
`quoteResult?.bundleRule === "simultaneous"` 도 항상 false 다.
그리고 `finalEffectiveMonthly` 가 `term` 에 의존하지 않아 **3년/5년/6년 탭을 눌러도 금액이 그대로다.**

거기다 `MobileCartSheet.tsx` 는 `p.price` **문자열("월 18,900원~")을 파싱해** `rawTotalMonthly` 를
만드는데(약정 미반영), 서버로 가는 `totalMonthlyFee` 는 `getRentalFee(p, "5년")` 기반이다.
**고객이 본 금액과 CRM 에 남는 금액이 다르다.**

**고치는 법**
- `CartBenefitCalculator` 가 선택된 상품들의 `priceTable` 을 `computeRentalQuote` 에 **넘긴다.**
  상품이 여러 개면 상품별로 계산해 합산한다.
- `quoteResult` 가 있으면 **그 값을 표시 금액으로 쓴다.** 하드코딩 할인율은 `quoteResult` 가
  null 인 경우의 **폴백으로만** 남기고, 폴백을 탔을 때는 화면에 `"예상 금액"` 임을 표기한다.
- `term` 변경이 금액에 반영되는지 확인해라. **안 되면 이 항목은 미완료다.**
- `MobileCartSheet` 의 문자열 파싱 합계를 없애고, 화면 표시와 서버 전송이 **같은 함수**를 쓰게 한다.
- **`shared/rentalQuote.ts` 는 `owns` 밖이다. 고치지 마라.** 호출만 바르게 한다.
- **vitest 필수**: 같은 상품에 대해 term 36 과 term 60 의 결과가 **다른지** 검사.

## 4. 중복 신청인데 정상 완료 화면이 뜬다

`server/routers/consultations.ts` 는 중복이면 `{ id, isDuplicate: true }` 만 반환한다
— **portalToken 이 없다.**
`hooks/useHomeDialogs.ts` 는 `setPortalToken(undefined)` + `setConsultSent(true)` 를 하고,
`ConsultDialog.tsx` 는 `isDuplicate` 를 **`ConsultSentView` 에 넘기지 않는다.**

결과: 접수되지 않았는데 정상 완료 화면이 뜨고, 포털 링크 블록은 `portalToken` 이 falsy 라 사라지며,
**이미 만들어져 있는 "중복 안내 + 문자 재발송" UI(`ConsultSentView` 안)에 도달할 수 없다.**

**고치는 법**
- `useHomeDialogs` 가 `onSuccess` 에서 `isDuplicate` 를 상태로 저장한다.
- `HomeDialogHub` → `ConsultDialog` → `ConsultSentView` 로 그대로 내린다.
- `ConsultSentView` 가 `isDuplicate` 일 때 **이미 있는 중복 안내·재발송 UI 를 렌더**한다.
  **새 UI 를 만들지 마라. 이미 있는 것을 연결만 해라.**
- **`server/routers/consultations.ts` 는 `owns` 밖이다. 고치지 마라.** 응답을 화면까지 전달만 한다.

## 5. (작은 것 2개, 같이 처리)

- `hooks/useHomeProducts.ts` — `if (dbProductsQuery.isError || (data && data.length === 0)) return "error";`
  상품이 0개일 뿐인데 고객에게 **빨간 오류 배너**가 뜬다.
  → `isError` 만 `"error"`, 빈 배열은 `"empty"` 로. (`"empty"` 분기는 이미 아래에 있다.)
- `ShowroomRealsceneView` 가 `MobileProductModelSheet` 에 **`status`/`onRetry` 를 안 넘긴다.**
  기본값이 `"ready"` 라 로딩 중·실패 중에도 "상품 없음"만 보이고 **재시도 버튼에 도달할 수 없다.**
  → `useHomeProducts` 의 `status` 와 refetch 를 prop 으로 관통시킨다.
- `lib/pdfEstimateUtils.ts` — `` `${term}년 약정` `` 인데 호출부가 이미 `"5년"` 을 넘겨서
  공유 견적 이미지에 **"5년년 약정"** 이 찍힌다. 접미사를 제거하거나 숫자를 받도록 고친다.

---

## 절대 하지 마라

- **`shared/rentalQuote.ts`, `server/` 전체를 고치지 마라.** 이 배치는 클라이언트만이다.
- 디자인·레이아웃·색을 바꾸지 마라. **동작만** 고친다.
- 위약금 위젯 마운트, 퍼널 히스토리(뒤로가기), 터치 타겟 44px 은 **다음 배치 담당이다.**
  이 배치에서 하지 마라.
- 새 문구는 i18n 키를 쓴다. **로케일 8개 전부에 키를 추가해라**
  (`client/src/locales/` 에 ko/en/ms/th/id/vi/zh/ja). 한국어 외에는 영어로 채워도 된다.
  **로케일 파일은 `owns` 밖이지만 키 추가는 필요하므로 허용한다.** 기존 키를 지우지는 마라.
- 200줄 상한.

## 완료 조건

1. `cd customer-home && npm run harness` **exit 0**
2. `cd customer-home && npx tsc --noEmit` **0 에러**
3. **깨뜨려서 검증하고 실제 결과를 REPORT 에 붙여라:**
   - 매칭 실패 핀만 있는 도면에서 합계가 **29,900의 배수가 아니라 "상담 시 안내"** 로 나오는가
   - 같은 카테고리 모델 3개 중 2번째 선택 → 담긴 것도 2번째인가 (vitest 출력)
   - term 36 과 60 의 계산 결과가 **다른가** (vitest 출력)
4. **반드시 `git add -A && git commit` 까지 할 것.**
5. `REPORT_CL-C1.md` 에 항목별 수정 file:line, 추가한 테스트, 하네스 출력 마지막 10줄, 미처리 항목.

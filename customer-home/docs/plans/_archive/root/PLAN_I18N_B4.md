---
intent: 남은 고객용 컴포넌트 카피를 추출하고 카테고리/뱃지 표시 매핑을 전 호출부에 연결한다
risk: medium
owns:
  - customer-home/client/src/locales/ko.json
  - customer-home/client/src/lib/i18n/**
  - customer-home/client/src/components/home/**
  - customer-home/client/src/components/common/**
  - customer-home/client/src/pages/CustomerPortal.tsx
  - customer-home/scripts/harness/baseline.json
verify: cd customer-home && npm run check && npm run harness
attempt: 1
prior_failure:
  - B3에서 categoryMapping.ts와 product.category.* 키 9개를 만들었으나 호출부 2곳에만 연결하고 5곳(CartProductList, AllProductsDialog, PlannerBar, PlanSummaryDialog, RoomSheet)에는 붙이지 않았다. 도구를 만든 것과 연결한 것은 다르다. 만들었으면 전 호출부를 grep으로 찾아 전부 연결하라.
open:
  - none
---

# 다국어 B4 — 잔여 컴포넌트 + 카테고리 매핑 전면 연결 (추출 마지막 배치)

> **번역하지 마라.** `ko.json` 으로 키를 옮기는 것이 전부다.
> `en/ms/th/id/vi/zh/ja.json` 은 **한 글자도 건드리지 마라.**

---

## 1. 🔴 최우선 — 카테고리/뱃지 매핑을 전 호출부에 연결한다

B3 에서 `lib/i18n/categoryMapping.ts` 와 `product.category.*`(9개)·`product.badge.*`(6개) 키를
만들었지만 **2곳에만 연결했다.** 나머지는 한국어 원문을 그대로 뿌린다.

```
연결됨:  HomeTourStage.tsx:149 / ProductDetailPanel.tsx:50
미연결:  1an/CartProductList.tsx:52   {product.category}
         AllProductsDialog.tsx:66     {product.category}
         PlannerBar.tsx:34            {product.category}
         PlanSummaryDialog.tsx:85     {product.category}
         RoomSheet.tsx:37             {product.category}
```

**결과: 베트남어 페이지 장바구니에 "정수기"가 그대로 뜬다.** 상세 패널만 번역되어
한 화면 안에서 언어가 섞인다.

전부 기존 패턴으로 통일하라:
```ts
t(`product.category.${CATEGORY_KEY[product.category] ?? product.category}`, { defaultValue: product.category })
```

**`grep` 으로 전수 확인하고 붙여라.** 위 5곳은 내가 찾은 것이고, 더 있을 수 있다.
`{product.category}` `{p.category}` `.category}` `{product.badge}` 등 변형을 모두 훑어라.

---

## 2. 잔여 카피 추출

| 파일 | 한글 줄 |
| :-- | :-- |
| `OtherHomeModals.tsx` | 31 |
| `1an/ShowroomFloorplanView.tsx` | 26 |
| `1an/ShowroomBottomApplianceBar.tsx` | 13 |
| `EstimateReceiptWidget.tsx` | 11 |
| `CareModeSelectionWidget.tsx` | 10 |
| `pages/CustomerPortal.tsx` | 6 |
| `common/FilterHealthGauge.tsx` | 6 |
| `DiscountBenefitBanner.tsx` | 6 |
| `TextSizeControl.tsx` | 4 |
| 그 외 잔여 (`ProductDetailPanel`, `PlanSummaryDialog`, `HomeTourStage`, `1an/*` 등) | 각 3~12 |

패턴은 B2~B3 와 동일하다: **A**(id 파생 키) / **B**(보간) / **C**(데이터 값 유지 + 표시 매핑).

**`EstimateReceiptWidget` · `PenaltySimulationWidget` 에 법적 고지가 있으면 `legal.*` 로 넣어라.**
위약금·제휴카드 조건은 이미 `legal.*` 에 있다. 같은 성격이면 같은 네임스페이스로.

---

## 3. 레거시 키 17개 네임스페이스 정리 (마지막 배치이므로 지금 한다)

`homeTour`, `selectHousing`, `dailyPriceBadge`, `cartSummary` 등 네임스페이스 없는 초기 키를
정리한다. 번역 단계에서 네임스페이스로 묶어 배치를 나눠야 해서 필요하다.

- `showroom.*` / `product.*` / `dialog.*` 중 맞는 곳으로 이동
- **8개 언어 파일 전부에서 키를 함께 개명하라.** `ko.json` 만 바꾸면 나머지가 고아가 된다.
  → 이건 §"하지 마라"의 예외다. **키 개명 목적의 다른 언어 파일 수정은 해도 된다.**
    단 **값(번역문)은 절대 건드리지 마라.** 키 이름만 바꾼다.
- 호출부도 함께 수정한다.

---

## 4. 제외 대상

- **`aria-label` / `alt`**: B5 로 이월. 의도된 연기다.
- **`defaultProducts`(types.ts) 시드 데이터**: DB 폴백이다. 제품 카피는 `nameI18n` 오버라이드
  설계를 따른다. B2 결론 유지.
- **JSX 주석**, **`console.log`**, **관리자 화면**(`components/admin/**`, `pages/Admin*`).

---

## 5. 하지 말 것 — 단, 이건 해도 된다

- **하지 마라**: 다른 언어 파일의 **값(번역문)** 수정.
  → **단, §3 키 개명에 한해 키 이름 변경은 해도 된다.**
- **하지 마라**: 패턴 C 데이터 **값** 변경(`p.category === "정수기"` 비교식). 필터가 깨진다.
  → **단, 표시 지점에 매핑을 붙이는 것은 해도 된다. 그게 §1 이다.**
- **하지 마라**: `legal.*` 문구 표현 수정. 한 글자도 바꾸지 마라.
- **하지 마라**: `server/_core/trpc.ts`, `pages/AdminAuth.tsx` 수정. 보안 코드다.
- **하지 마라**: `git push`. 커밋까지만 한다.

---

## 6. 완료 조건

1. `npm run check` → tsc 0 errors
2. `npm run harness` → **14개 게이트 전건 PASS, Exit 0**
3. `ko.json` 키 수 보고 (현재 436)

4. **🔴 카테고리/뱃지 raw 렌더 0건 — 기계 검증**
   ```bash
   grep -rnP '\{\s*(product|p|item)\.(category|badge)\s*\}' client/src/components client/src/pages
   ```
   → **출력이 없어야 한다.** 한 줄이라도 나오면 실패다.

5. **잔여 한글 전수 나열** — "0건"이라고 쓰지 말고 실제로 출력하라.
   고객용 전 영역(`components/home`, `components/common`, `pages/Home.tsx`,
   `pages/CustomerPortal.tsx`)에서 아래 분류에 **안 걸리는 줄을 그대로 출력**할 것:
   ```
   JSX 주석 / aria-label·alt / 패턴C 비교식 / t() 호출 / defaultProducts 시드
   ```
   남은 게 있으면 왜 남겼는지 한 줄씩 적어라. B2·B3 에서 "0건" 단정이 두 번 틀렸다.

6. **레거시 키 개명 후 고아 키 0 확인**:
   ```bash
   node -e "const ko=require('./client/src/locales/ko.json');const en=require('./client/src/locales/en.json');const orphan=Object.keys(en).filter(k=>!(k in ko));console.log('고아 키:',orphan.length,orphan.slice(0,10))"
   ```
   → **0 이어야 한다.** 다른 6개 언어도 같이 확인해 결과를 붙일 것.

7. `check-i18n` 미번역 키 수 보고 (현재 2,926)
8. `git status --short` → `owns` 밖 파일이 없을 것.

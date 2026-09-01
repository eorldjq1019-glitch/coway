---
intent: 데이터 객체 안에 박힌 한국어 카피를 사전 키로 일괄 추출한다
risk: medium
owns:
  - customer-home/client/src/locales/ko.json
  - customer-home/client/src/lib/i18n/**
  - customer-home/client/src/components/home/1an/**
  - customer-home/client/src/components/home/types.ts
  - customer-home/client/src/components/home/ProductDetailPanel.tsx
  - customer-home/client/src/components/home/HomeTourStage.tsx
  - customer-home/scripts/harness/baseline.json
verify: cd customer-home && npm run check && npm run harness
attempt: 1
prior_failure:
  - B1에서 JSX 텍스트만 추출하고 데이터 객체(HOUSING_OPTIONS) 안의 카피를 건너뛰었다. PLAN이 "화면에 보이는 문자열"이라고만 써서 배열 상수 안의 문구가 대상인지 불명확했다. 1an 폴더에 UI 문구 약 85줄이 남았다.
open:
  - none
---

# 다국어 B2 — 데이터 객체 카피 일괄 추출

> **번역하지 마라.** 한국어 문자열을 `ko.json` 으로 옮기는 것이 전부다.
> 다른 언어 파일(`en/ms/th/id/vi/zh/ja.json`)은 **한 글자도 건드리지 마라.**

---

## 이번 범위 — "데이터 객체 안의 카피"가 핵심이다

B1 은 JSX 텍스트만 훑었다. 이번엔 **배열·객체 상수 안에 문자열로 박힌 UI 카피**가 주 대상이다.

| 대상 | 위치 | 남은 한글 |
| :-- | :-- | :-- |
| `HOUSING_OPTIONS` 배열 | `1an/HousingSelectionScreen.tsx` | 주거타입 3종 × 6필드 |
| 약정 기간 탭 `["3년","5년","6년"]` | `1an/CartBenefitCalculator.tsx` | 인라인 배열 |
| `scenes` 배열 | `types.ts` | 씬 3종 × label/title/description |
| 렌탈료 포맷 함수 | `types.ts:46` | 템플릿 리터럴 |
| UI 텍스트 | `ProductDetailPanel.tsx`, `HomeTourStage.tsx` | JSX 텍스트 |

**1an 폴더에 남은 것까지 이번에 끝낸다.** B1 의 잔여분이다.

---

## 세 가지 패턴을 구분해서 다뤄라

### 패턴 A — `id` 가 있는 데이터 배열: 키를 id 에서 파생시킨다

```ts
export const HOUSING_OPTIONS: HousingPlanOption[] = [
  { id: "studio", title: "원룸형 맞춤 코웨이 렌탈", badge: "1인 가구 특화", ... }
]
```

**카피 필드를 배열에서 제거하고, 렌더 시점에 `id` 로 키를 조립한다.**

```ts
// 데이터: 카피 필드 삭제, 구조/이미지/타입만 남김
{ id: "studio", badgeType: "cyan", image: "/assets/slide3_studio.jpg" }

// 렌더: t(`showroom.housing.${opt.id}.title`)
```

`ko.json`:
```
"showroom.housing.studio.title": "원룸형 맞춤 코웨이 렌탈",
"showroom.housing.studio.badge": "1인 가구 특화",
"showroom.housing.studio.sqmBadge": "원룸 3D 평면도 (35m²)",
...
```

**왜 이렇게 하나**: 데이터에 키 문자열을 넣으면(`title: "showroom.housing.studio.title"`)
그 필드가 텍스트인지 키인지 타입만 봐서는 알 수 없다. 아예 빼는 게 명확하다.

**가변 길이 배열(`features`)**: 길이가 타입마다 다르므로 id 파생이 안 된다.
데이터에 `featureCount: 2` 를 두고 `t(\`showroom.housing.\${id}.feature\${i}\`)` 로 순회하거나,
`featureKeys: string[]` 로 키 배열을 명시하라. **둘 중 하나를 골라 일관되게 적용**하고
어느 쪽을 why 와 함께 보고하라.

### 패턴 B — 값이 들어가는 문자열: 보간을 쓴다

```ts
// types.ts:46
`월 ${getRentalFee(product, selectedTerm).toLocaleString("ko-KR")}원~`
```
→ `t("product.monthlyFeeFrom", { fee: getRentalFee(...).toLocaleString("ko-KR") })`
→ `ko.json`: `"product.monthlyFeeFrom": "월 {fee}원~"`

**숫자 포맷(`toLocaleString`)은 호출부에 남겨라.** 사전에는 `{fee}` 자리만 둔다.
언어별 숫자 표기가 달라지면 그때 별도로 다룬다. 지금 섞지 마라.

### 패턴 C — 🔴 enum 처럼 쓰이는 한국어 값: **값은 그대로 두고 표시만 매핑한다**

```ts
badge?: "추천" | "베스트";
badgeFilter: "all" | "추천" | "베스트";
selectedProducts.some((p) => p.category === "정수기")
```

이건 **화면 문구가 아니라 데이터 값**이다. DB 의 `products.category`·`badge` 와 비교되고 있다.
**이 값을 번역하면 비교가 깨지고 필터가 전부 오동작한다.**

**절대 값을 바꾸지 마라.** 대신 표시할 때만 사전을 거친다.

```ts
// 데이터 비교는 한국어 그대로 (변경 금지)
p.category === "정수기"

// 화면 표시만 매핑
t(`product.category.${CATEGORY_KEY[p.category]}`)   // 또는 동등한 매핑
```

`ko.json` 에 `product.category.waterPurifier: "정수기"`, `product.badge.recommended: "추천"` 등을 넣는다.
**매핑 테이블은 `lib/i18n/` 에 두고 컴포넌트에 흩뿌리지 마라.**

이 패턴을 못 알아보고 값을 번역하면 **장바구니 결합할인 계산이 조용히 깨진다.**
`CartBenefitCalculator.tsx` 의 `hasWaterPurifier`/`hasBidet`/`hasAir` 판정이 전부 이 비교에 걸려 있다.

---

## 제외 대상 — 이번에도 건드리지 마라

- **`aria-label` / `alt`**: 1an 에 14줄, `ProductDetailPanel` 에 다수 있다.
  다국어 사이트에서 번역해야 맞지만 **키 수가 두 배가 되므로 별도 배치(B5)로 뺀다.**
  이번에 섞지 마라. 누락이 아니라 **의도된 이월**이다.
- **JSX 주석 `{/* */}`**: 사용자에게 안 보인다.
- **관리자 화면**(`components/admin/**`, `pages/Admin*`): 한국어 전용. 영원히 제외.
- **`console.log`·개발용 문자열**.

---

## 하지 말 것 — 단, 이건 해도 된다

- **하지 마라**: `en/ms/th/id/vi/zh/ja.json` 수정. `ko.json` 만 건드린다.
- **하지 마라**: 패턴 C 의 데이터 값(`"정수기"`, `"추천"`) 변경. 비교가 깨진다.
  → **단, 그 값을 화면에 뿌리는 지점에 사전 매핑을 넣는 것은 해도 된다.** 그게 이번 작업이다.
- **하지 마라**: B1 에서 이미 추출한 키를 개명하거나 재구성하는 것.
- **하지 마라**: 기존 17개 무네임스페이스 키(`homeTour` 등) 정리. 마지막 배치 일이다.
- **하지 마라**: `server/_core/trpc.ts`, `pages/AdminAuth.tsx` 수정. 보안 코드다.
- **하지 마라**: `git push`. 커밋까지만 한다.
- **하지 마라**: 200줄 초과를 이유로 컴포넌트를 리팩터링하는 것. 이번 범위 밖이다.
  → **단, `ko.json` 이 몇 줄이 되든 상관없다.** 200줄 게이트는 `.ts`/`.tsx` 만 검사한다(확인함).

---

## 완료 조건

1. `cd customer-home && npm run check` → tsc 0 errors
2. `cd customer-home && npm run harness` → **14개 게이트 전건 PASS, Exit 0**

3. **추출 실적을 숫자로** 보고할 것 (작업 전/후 모두):
   ```bash
   node -e "console.log(Object.keys(require('./client/src/locales/ko.json')).length)"   # 현재 102
   ```

4. **🔴 잔여 한글 분류 보고** — "다 했다"는 서술 대신 숫자로 증명할 것.
   대상 5개 파일에 남은 한글을 아래로 분류해 각 건수를 보고하라:
   ```
   JSX 주석 / aria-label·alt(의도된 이월) / 패턴C 데이터 값(의도된 유지) / t() 호출 / 그 외
   ```
   **"그 외"가 0 이 아니면 그 줄들을 전부 나열**하고 왜 남겼는지 적어라.
   B1 은 이 확인이 없어서 85줄이 남은 걸 놓쳤다.

5. **패턴 C 안전성 증명**: `CartBenefitCalculator.tsx` 의
   `hasWaterPurifier`/`hasBidet`/`hasAir` 비교식이 **변경되지 않았음**을 diff 로 보일 것.
   ```bash
   git diff client/src/components/home/1an/CartBenefitCalculator.tsx | grep -E "^[-+].*category ==="
   ```
   `-` 로 시작하는 줄이 있으면 데이터 비교를 건드린 것이므로 **실패**다.

6. `check-i18n` 출력의 미번역 키 수를 보고할 것 (현재 588). **늘어나야 정상**이다 —
   `ko.json` 키가 늘면 다른 언어의 누락도 같이 는다. 줄었다면 다른 언어 파일을 건드린 것이다.

7. `git status --short` → `owns` 밖 파일이 없을 것. 출력을 붙일 것.

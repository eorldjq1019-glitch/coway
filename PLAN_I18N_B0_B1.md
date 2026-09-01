---
intent: t() 보간 API를 확정하고 1an 쇼룸의 하드코딩 한국어를 사전 키로 추출한다
risk: medium
owns:
  - customer-home/client/src/lib/i18n/**
  - customer-home/client/src/locales/ko.json
  - customer-home/client/src/components/home/1an/**
  - customer-home/client/src/components/home/common/DailyPriceBadge.tsx
  - customer-home/scripts/check-i18n.mjs
  - customer-home/scripts/harness/baseline.json
verify: cd customer-home && npm run check && npm run harness
attempt: 1
prior_failure: []
open:
  - none
---

# 다국어 2단계 — B0(API 확정) + B1(1an 쇼룸 키 추출)

> **번역하지 마라.** 이번 작업은 **한국어 문자열을 사전 키로 옮기는 것**이 전부다.
> 다른 언어 파일은 손대지 않는다. 번역은 별도 단계다.

---

## B0. `t()` 를 보간 지원 함수로 바꾼다

### 왜 지금인가

현재 `t` 는 Proxy 속성 접근(`t.homeTour`)이다. 두 가지가 막힌다.

1. **보간이 안 된다.** 추출 대상에 `월 ${fee}원~`, `${dailyPrice.toLocaleString()}원` 같은
   값 삽입 문자열이 많다. 보간 없이는 이런 문자열을 사전으로 옮길 수 없다.
2. **점 표기 키와 충돌한다.** `showroom.housing.title` 같은 네임스페이스 키를
   속성 접근으로 쓰면 `t["showroom.housing.title"]` 이 되어 지저분하고 타입도 깨진다.

**지금 바꿔야 한다.** 호출부가 실질 1곳(`HousingSelectionScreen.tsx` 의 `t.selectHousing`)뿐이다.
500줄을 추출한 뒤에 바꾸면 전부 다시 손봐야 한다.

### 바꿀 내용

```ts
// 변경 전: const t = new Proxy(...)   →  t.homeTour
// 변경 후:
t(key: string, vars?: Record<string, string | number>): string
```

- 폴백은 **그대로 유지**한다: 현재 언어에 키가 없거나 빈 문자열이면 `ko` 값을 쓰고,
  `ko` 에도 없으면 **키 문자열 자체를 반환**한다(개발 중 누락을 눈에 띄게 하려는 것이다).
- DEV 모드 폴백 경고도 유지한다.
- **보간**: 사전 값의 `{name}` 을 `vars.name` 으로 치환한다.
  `vars` 에 없는 플레이스홀더는 **치환하지 말고 그대로 둔다**(빈칸으로 만들지 마라 — 눈에 안 띈다).
- `t` 를 `useMemo` 로 감싸 **렌더마다 새로 만들지 마라.** 현재 Proxy 는 매 렌더 재생성된다.
- `useI18n.test.ts` 를 새 API 에 맞게 갱신하고, **보간 케이스와 폴백 케이스 테스트를 추가**하라.

### 키 이름 규약 (이후 모든 배치가 따른다)

**평면 점 표기.** 중첩 JSON 을 쓰지 마라 — `check-i18n` 이 키를 단순 비교할 수 없게 된다.

```
<영역>.<컴포넌트/화면>.<의미>
showroom.housing.title
showroom.cart.bundleDiscount
dialog.consult.submit
product.spec.powerUnit.monthly
```

- 영어 소문자 + 점만 쓴다. 한글·공백·대문자 금지.
- 기존 17개 키(`homeTour`, `selectHousing` 등)는 **이번엔 그대로 둔다.**
  네임스페이스 이관은 마지막 배치에서 일괄 처리한다. 지금 바꾸면 배치마다 충돌한다.

---

## B1. `components/home/1an/` 한국어 → `ko.json`

### 대상 (한글 줄 수 실측)

```
MobileProductModelSheet.tsx      34
HousingSelectionScreen.tsx       32
ShowroomFloorplanView.tsx        31
CartBenefitCalculator.tsx        28
ShowroomBottomApplianceBar.tsx   14
BundleUpsellChip.tsx             14
MobileCartSheet.tsx              12
HybridShowroom1An.tsx            11
```

### 작업 방식

1. 화면에 **사용자에게 보이는 한국어 문자열**을 찾는다
2. `showroom.*` 네임스페이스로 키를 만들어 `ko.json` 에 추가한다
3. 컴포넌트에서 `t("showroom.xxx")` 로 교체한다
4. 값이 들어가는 문자열은 보간으로 옮긴다:
   `` `월 ${fee.toLocaleString()}원~` `` → `t("showroom.product.monthlyFee", { fee: fee.toLocaleString() })`
   사전 값은 `"월 {fee}원~"`

### 🔴 다른 언어 파일에 한국어를 복사하지 마라

1단계에서는 `ms/th/id/ja.json` 에 한국어를 복사해 넣었다. **이번부터는 반대로 한다.**

**새 키는 `ko.json` 에만 넣는다.** 나머지 7개 언어 파일에는 넣지 마라.
폴백이 이미 동작하므로 화면에는 한국어가 나온다 — 결과는 같다.

**차이는 측정 가능성이다.** 한국어를 복사해 넣으면 `ms.json` 이 "완성된 것처럼" 보여서
무엇이 진짜 번역이고 무엇이 미번역인지 구분할 수 없게 된다.
키를 비워두면 `check-i18n` 이 **"ms 미번역 250개"** 를 정확히 보고하고,
번역 단계에서 이 숫자가 줄어드는 것으로 진척을 잰다.

→ **단, 1단계에서 이미 복사해 넣은 기존 17개 키는 그대로 둬라.** 지금 걷어내면
   `check-i18n` 기준선이 두 번 요동친다. 마지막 배치에서 한 번에 정리한다.

### 제외 대상 — 건드리지 마라

- **주석·`console.log`·개발용 문자열**: 사용자에게 안 보인다.
- **`aria-label`·`alt`**: 접근성 속성도 번역 대상이지만 **이번 범위 밖**이다.
  별도 배치로 처리한다. 지금 섞으면 키 수가 두 배가 된다.
- **관리자 화면(`components/admin/**`, `pages/Admin*`)**: 한국어 전용이다. 영원히 제외다.

---

## 하지 말 것 — 단, 이건 해도 된다

- **하지 마라**: `ms/th/id/vi/zh/ja/en.json` 수정. 이번엔 `ko.json` 만 건드린다.
  → **단, `check-i18n` 이 이 파일들을 *읽어서* 누락을 집계하는 것은 당연히 해도 된다.**
- **하지 마라**: 번역기를 돌리거나 임의 번역해 채우는 것.
- **하지 마라**: `components/home/1an/` 밖 파일의 문자열 추출.
  → **단, `DailyPriceBadge.tsx` 는 해도 된다.** 언어별 문구가 삼항연산자로 하드코딩돼 있어
    "언어 추가 = 데이터 변경" 원칙을 깨고 있다. 사전 + 보간으로 옮겨라. `owns` 에 포함했다.
- **하지 마라**: `server/_core/trpc.ts`, `client/src/pages/AdminAuth.tsx` 수정. 보안 코드다.
- **하지 마라**: `git push`. 커밋까지만 한다.
- **하지 마라**: 기존 17개 키를 네임스페이스로 개명하는 것. 마지막 배치 일이다.

---

## 완료 조건

1. `cd customer-home && npm run check` → tsc 0 errors
2. `cd customer-home && npm run harness` → **14개 게이트 전건 PASS, Exit 0**
3. **추출 실적을 숫자로 보고**할 것:
   ```bash
   # ko.json 키 수 (작업 전 17 → 작업 후 몇 개인가)
   node -e "console.log(Object.keys(require('./client/src/locales/ko.json')).length)"
   # 1an 폴더에 남은 한글 줄 수 (줄어야 한다)
   grep -rcP '[가-힣]' client/src/components/home/1an/*.tsx
   ```
   **작업 전후 두 숫자를 모두** 보고에 붙일 것.
4. **보간 동작 증명**: 값이 들어가는 키 하나를 골라
   사전 값(`"월 {fee}원~"`)과 실제 렌더 결과를 보고에 적을 것.
5. `check-i18n` 이 **미번역 키 증가를 실제로 보고**하는지 확인:
   게이트 출력에 언어별 누락 수가 찍혀야 한다. 그 출력을 붙일 것.
   숫자가 0이면 다른 언어 파일에 한국어를 복사한 것이므로 실패다.
6. `git status --short` → `owns` 밖 파일이 없을 것. 출력을 붙일 것.

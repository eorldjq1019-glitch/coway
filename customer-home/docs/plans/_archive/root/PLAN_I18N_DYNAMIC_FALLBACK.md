---
intent: DB 기반 동적 키가 사전에 없을 때 키 문자열 대신 원본 값을 노출하도록 폴백을 고친다
risk: medium
owns:
  - customer-home/client/src/lib/i18n/useI18n.ts
  - customer-home/client/src/lib/i18n/useI18n.test.ts
verify: cd customer-home && npm run check && npm run harness
attempt: 1
prior_failure:
  - 앞 PLAN에서 "useI18n.ts 에 defaultValue 지원을 추가하지 마라"고 금지했는데, 그 조항은 정적 키를 전제로 쓴 것이었다. DB에서 런타임에 생기는 동적 키(product.<id>.name)는 사전에 미리 넣을 수 없으므로 정반대로 적용됐어야 한다.
open:
  - none
---

# 동적 키 폴백 수정 (`t()` 최후 폴백)

## 문제

`HomeTourStage.tsx:148` 등에서 **DB 기반 동적 키**를 쓴다.

```ts
const productName = t(`product.${product.id}.name`, { defaultValue: product.name });
```

`product` 는 DB 에서 온다. 관리자가 새 제품을 등록하면 `product.abc123.name` 은 사전에 없다.
그런데 현재 `t()` 는 `defaultValue` 를 보지 않고 **키 문자열을 그대로 반환**한다.

```ts
// useI18n.ts:85  현재
return key;        // → 화면에 "product.abc123.name" 이 그대로 렌더된다
```

지금은 `defaultProducts` 9개 제품 키가 전부 사전에 있어 안 터진다.
**제품을 하나 추가하는 순간 터진다.**

이는 다국어 설계 문서의 요구와 정면으로 어긋난다:
> 비어 있으면 한국어를 그대로 노출한다. **빈 화면이나 키 문자열을 절대 노출하지 마라.**

## 고칠 것

`t()` 의 **최후 폴백**으로만 `defaultValue` 를 쓴다. 폴백 순서는 유지한다.

```
현재언어 사전 → ko 사전 → defaultValue → 키 문자열
```

1. `TranslateFn` 타입의 `vars` 가 `defaultValue?: string` 을 받을 수 있게 시그니처를 넓힌다.
2. `return key;` 를 `defaultValue` 가 문자열이면 그것을, 아니면 `key` 를 반환하도록 바꾼다.
3. **`defaultValue` 는 보간 대상 변수로 취급하지 마라.** `interpolate` 에 넘길 `vars` 에서
   `defaultValue` 를 제외해야 `{defaultValue}` 같은 엉뚱한 치환이 생기지 않는다.
4. DEV 경고는 유지하되, **`defaultValue` 로 해결된 경우에도 경고를 남겨라**
   (동적 키가 사전에 없다는 신호는 여전히 유용하다). 문구에 `(defaultValue 사용)` 을 붙여라.

## 🔴 정적 키에 대한 우회로가 되면 안 된다

`defaultValue` 는 **DB 동적 키 전용 안전망**이다. 정적 키를 사전에 안 넣어도 되는 핑계가 아니다.

`check-i18n` 의 코드→사전 누락 게이트가 **정적 키 누락을 계속 0으로 강제**하고 있다.
그 게이트를 약화시키지 마라. 이번 변경으로 그 수치가 달라지면 안 된다.

## 하지 말 것 — 단, 이건 해도 된다

- **하지 마라**: 폴백 순서 변경. `defaultValue` 를 ko 사전보다 앞에 두지 마라.
  번역이 있는데 DB 원문이 이기면 안 된다.
- **하지 마라**: `check-i18n.mjs` 수정. 정적 키 게이트는 그대로 둔다.
- **하지 마라**: 컴포넌트의 `defaultValue` 인자 제거. 동적 키에는 남아 있어야 한다.
- **하지 마라**: `server/**`, `locales/**` 수정.
- **하지 마라**: `git` 명령. 커밋·푸시는 사람이 검증 후 한다.

## 완료 조건

1. `npm run check` → tsc 0 errors
2. `npm run harness` → **14개 게이트 전건 PASS, Exit 0**

3. **`useI18n.test.ts` 에 폴백 순서 테스트 4건 추가** 후 `npx vitest run` 결과를 붙일 것:
   - 현재 언어에 키 있음 → 그 값 반환 (`defaultValue` 무시)
   - 현재 언어에 없고 ko 에 있음 → **ko 값 반환** (`defaultValue` 무시)
   - 양쪽 다 없고 `defaultValue` 있음 → **`defaultValue` 반환**
   - 양쪽 다 없고 `defaultValue` 없음 → **키 문자열 반환**

4. **`{defaultValue}` 오치환 없음 확인**: 사전 값이 `"월 {fee}원"` 인 키를
   `t(key, { fee: 100, defaultValue: "XX" })` 로 호출했을 때 결과에 `XX` 가 섞이지 않는지
   테스트로 확인하고 출력을 붙일 것.

5. **정적 키 게이트 불변 확인**:
   ```bash
   node scripts/check-i18n.mjs
   ```
   → 코드→사전 누락이 **여전히 0** 이어야 한다. 출력을 붙일 것.

6. `git status --short` → `owns` 밖 파일이 없을 것. **커밋 금지.**

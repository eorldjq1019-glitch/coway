---
intent: 관리자가 제품별로 언어별 이름·사양을 선택 입력하고, 없으면 한국어로 폴백하게 한다
risk: high
owns:
  - customer-home/server/db/catalogTypes.ts
  - customer-home/client/src/components/admin/AdminProductFormTypes.ts
  - customer-home/client/src/components/admin/AdminProductFormBasic.tsx
  - customer-home/client/src/components/admin/AdminProductFormI18n.tsx
  - customer-home/client/src/components/admin/AdminProductForm.tsx
  - customer-home/client/src/lib/i18n/resolveProductText.ts
  - customer-home/client/src/components/home/HomeTourStage.tsx
  - customer-home/client/src/components/home/ProductDetailPanel.tsx
verify: cd customer-home && npm run check && npm run harness
attempt: 1
prior_failure: []
open:
  - none
---

# 제품별 언어 오버라이드 (선택 입력 + 한국어 폴백)

## 설계 원칙 — "제품 빼고는 다 고정, 제품만 유연하게"

UI 카피(버튼·안내·법적 문구)는 사전에 **고정**돼 있다. 519키 × 8언어가 이미 끝났다.
**제품만 다르다.** 관리자가 런타임에 추가·수정하므로 사전에 미리 넣을 수 없다.

지금은 새 제품이 모든 언어에서 **한국어 이름으로 노출**된다. 깨지진 않지만
베트남 고객에게 `아이콘 정수기2` 가 그대로 보인다. **관리자가 원할 때만 채울 수 있게** 한다.

---

## 1. 데이터 구조 — 선택 필드 하나만 추가

`catalogTypes.ts` 의 제품 타입에 **선택(optional)** 필드를 추가한다.

```ts
i18n?: Partial<Record<"en"|"ms"|"th"|"id"|"vi"|"zh"|"ja", {
  name?: string;
  spec1?: string;
  spec2?: string;
}>>;
```

- **Firestore 라 마이그레이션이 필요 없다.** 기존 제품 문서에는 이 필드가 없고, 없으면 폴백한다.
- **한국어는 넣지 마라.** 한국어는 기존 `name`/`specs` 가 원본이다. 중복 저장하면 어긋난다.
- `upsertProductCatalogItem` 은 `...productData` 를 그대로 펼치므로 **저장 로직 수정 불필요**하다.
  타입만 넓히면 된다.

**`partners-recruiting` 은 제품을 읽지 않는다**(확인함). 교차 앱 영향 없음.

## 2. 읽기 헬퍼 — `lib/i18n/resolveProductText.ts` 신규

폴백 순서를 **한 곳에** 둔다. 컴포넌트마다 삼항연산자를 흩뿌리지 마라.

```
product.i18n[lang][field]  →  (있으면 사용)
product.<원본 필드>          →  한국어 원본
```

```ts
resolveProductText(product, lang, "name")   // → string
resolveProductText(product, lang, "spec1")
```

- `lang === "ko"` 이면 항상 한국어 원본을 반환한다.
- 오버라이드가 **빈 문자열이면 없는 것으로 취급**하고 폴백한다.
- 사전(`ko.json`)은 이 경로에서 쓰지 마라. 제품은 DB 가 진실 공급원이다.

### 호출부 교체

`HomeTourStage.tsx:148-151` 의 아래 형태를 헬퍼로 바꾼다.

```ts
// 현재
const productName = t(`product.${product.id}.name`, { defaultValue: product.name });
// 변경
const productName = resolveProductText(product, lang, "name");
```

`ProductDetailPanel.tsx` 의 제품명·사양 표시도 동일하게 바꾼다.

> **`product.category` 는 건드리지 마라.** 카테고리는 고정 enum 이라 이미 사전
> (`product.category.*`) + `CATEGORY_KEY` 매핑으로 처리돼 있다. 그건 "고정" 쪽이다.

## 3. 관리자 입력 UI — `AdminProductFormI18n.tsx` 신규

제품 등록/수정 폼에 **접이식 섹션**으로 붙인다.

- 기본은 **접힌 상태**. 한국어만 입력해도 저장되어야 한다.
- 7개 언어 각각 `이름 / 사양1 / 사양2` 입력칸.
- **전부 선택 입력이다. 필수로 만들지 마라.** 빈칸이면 한국어가 나간다는 안내문을 넣어라.
- 언어 목록은 `lib/i18n/languages.ts` 의 `LANGUAGES` 를 순회해 만든다.
  **언어 코드를 하드코딩하지 마라.** 언어를 추가하면 입력칸도 자동으로 늘어야 한다.
- 각 입력칸 placeholder 에 한국어 원본을 보여줘라 (무엇을 번역할지 알 수 있게).

**200줄을 넘기지 마라.** 관리자 컴포넌트는 200줄 게이트 대상이다.

## 4. 하지 말 것 — 단, 이건 해도 된다

- **하지 마라**: 기존 제품 문서 일괄 마이그레이션. 없으면 폴백이 처리한다.
- **하지 마라**: 언어별 입력을 필수로 만드는 것. 관리자가 8배 일하게 된다.
- **하지 마라**: 자동 번역 API 연동. 제품 사양 오역은 고객 오안내다.
- **하지 마라**: `product.category` 처리 변경. 이미 맞게 돼 있다.
- **하지 마라**: `ko.json` 및 `locales/**` 수정. 제품은 사전 대상이 아니다.
- **하지 마라**: `server/_core/trpc.ts`, `pages/AdminAuth.tsx`, `systemConfigs.ts` 수정.
- **하지 마라**: `t()` 나 `useI18n.ts` 수정. 방금 검증했다.
  → **단, `useI18n()` 에서 `lang` 을 읽어 헬퍼에 넘기는 것은 해도 된다.**
- **하지 마라**: `git push`. 커밋까지만 한다.

## 5. 완료 조건

1. `npm run check` → tsc 0 errors
2. `npm run harness` → **14개 게이트 전건 PASS, Exit 0**

3. **🔴 폴백 동작 증명 — 단위 테스트로** (`resolveProductText.test.ts` 신규):
   - 오버라이드 있음 + `lang="vi"` → 오버라이드 값
   - 오버라이드 없음 + `lang="vi"` → **한국어 원본** (빈 문자열·`undefined` 아님)
   - 오버라이드가 빈 문자열 + `lang="vi"` → **한국어 원본**
   - `lang="ko"` + 오버라이드 있음 → **한국어 원본** (오버라이드 무시)
   - `i18n` 필드 자체가 없는 기존 제품 → **한국어 원본** (예외 안 남)

   `npx vitest run` 결과를 붙일 것.

4. **키 문자열 노출 0 확인**: 교체한 호출부에서 `t(\`product.${...}\`)` 형태가 사라졌는지
   ```bash
   grep -rn 'product\.\${' client/src/components/home/ | grep -v category
   ```
   → 출력 없음 (카테고리는 제외)

5. **200줄 준수**: 신규·수정한 `components/admin/**` 파일 줄 수를 나열할 것.

6. **기존 제품 무손상**: `i18n` 필드가 없는 제품으로 렌더가 정상인지
   3번 테스트의 마지막 케이스로 증명할 것.

7. `git status --short` → `owns` 밖 파일이 없을 것. **커밋 금지.**

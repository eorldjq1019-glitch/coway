---
intent: 언어를 바꿔도 본문이 번역되지 않는 버그를 고치고 언어 선택기를 드롭다운으로 바꾼다
risk: high
owns:
  - customer-home/client/src/lib/i18n/useI18n.ts
  - customer-home/client/src/lib/i18n/useI18n.test.ts
  - customer-home/client/src/components/home/common/LanguageSelector.tsx
  - customer-home/client/src/components/home/common/LanguageSelector.css
  - customer-home/client/src/components/home/PlanSummaryDialog.tsx
  - customer-home/client/src/components/home/HomeMinimap.tsx
  - customer-home/client/src/locales/**
verify: cd customer-home && npm run check && npm run harness
attempt: 1
prior_failure: []
open:
  - none
---

# 🔴 언어 전환이 동작하지 않는다 + 선택기 UI + aria-label 잔여

> **작업 트리에 이전 배치(B5, aria-label 추출)의 미커밋 산물이 이미 있다.**
> 그 배치는 중간에 실패했고 `PlanSummaryDialog.tsx` 와 `HomeMinimap.tsx` 두 파일만
> 직전 커밋 상태로 복원해 둔 상태다. **나머지 B5 작업(a11y 키 44개, 8개 언어 반영)은
> 정상이고 하네스도 통과한다. 되돌리지 마라.**

## 1. 증상 (프로덕션 확인됨)

언어 선택기에서 `Bahasa Melayu` 를 고르면 **선택기만 하이라이트되고 본문은 한국어 그대로**다.
URL 은 `/ms` 로 바뀐다. 8개 언어 번역이 전부 들어가 있는데도 화면이 안 바뀐다.

## 2. 원인 — 상태가 공유되지 않는다

```ts
// useI18n.ts:86
const [lang, setLangState] = useState<LanguageCode>(detectLanguageFromPath);
// useI18n.ts:92
window.addEventListener("popstate", handlePopState);
```

**`useI18n()` 은 훅이고 `useState` 를 쓴다. 호출하는 컴포넌트마다 독립된 상태를 갖는다.**

```ts
// LanguageSelector.tsx:12-33
setLanguage(newCode);      // ← LanguageSelector 자기 인스턴스의 상태만 바뀐다
setLocation(nextUrl);      // ← wouter 클라이언트 라우팅(pushState)
```

두 가지가 겹쳐 아무것도 안 바뀐다.

1. `setLanguage` 는 **그 컴포넌트의 state 만** 바꾼다. 다른 컴포넌트는 모른다.
2. `setLocation` 은 pushState 라 **`popstate` 이벤트가 발생하지 않는다.**
   따라서 다른 컴포넌트의 `useEffect` 리스너도 안 깨어난다.

결과: URL 과 선택기만 바뀌고 나머지 전부가 초기값 `ko` 를 유지한다.

## 3. 고칠 방법 — 라우터를 단일 진실 공급원으로

**언어는 URL 이 진실이다.** 별도 state 를 두지 마라. wouter 의 `useLocation()` 은 반응형이므로
경로가 바뀌면 이를 쓰는 모든 컴포넌트가 자동으로 다시 렌더된다.

```ts
import { useLocation } from "wouter";

export function useI18n() {
  const [location] = useLocation();
  const lang = useMemo(() => detectLanguageFromPath(location), [location]);
  ...
}
```

- `useState` + `popstate` `useEffect` 를 **제거**한다. 더 이상 필요 없다.
- `detectLanguageFromPath` 가 `window.location` 대신 **인자로 받은 경로**를 파싱하게 바꾼다.
  (테스트 가능해지고 SSR 안전해진다.)
- `setLanguage` 는 **제거하거나**, 남긴다면 내부에서 `setLocation` 으로 이동만 하게 한다.
  **state 를 들고 있으면 안 된다.** 같은 버그가 재발한다.
- `document.title` 갱신 `useEffect` 는 유지한다.

> **확인할 것**: `useI18n()` 을 호출하는 컴포넌트가 전부 wouter `Router` 안에 있어야 한다.
> 밖에 있으면 `useLocation()` 이 동작하지 않는다. 밖에 있는 컴포넌트가 있으면
> **고치지 말고 어느 파일인지 보고하라.**

## 4. 언어 선택기를 드롭다운으로

현재 8개 언어를 **가로로 전부 나열**해 헤더를 다 차지한다. 모바일에서는 더 심하다.
언어가 늘어나면(글로벌 확장 예정) 감당이 안 된다.

**드롭다운으로 바꾼다.**

- 평상시: 🌐 아이콘 + **현재 언어명** 하나만 표시 (예: `🌐 한국어 ▾`)
- 클릭 시: 아래로 목록이 펼쳐지고 언어를 고르면 닫힌다
- 현재 언어는 목록에서 체크 표시
- **각 언어는 자기 언어로 표기**한다 (`Bahasa Melayu`, `Tiếng Việt`, `日本語`) — 이미 그렇게 돼 있다
- 바깥 클릭·`Esc` 로 닫히게 하라
- **`LANGUAGES` 배열을 순회**해서 만든다. 언어 코드를 하드코딩하지 마라

### 접근성

- 토글 버튼에 `aria-expanded`, `aria-haspopup="listbox"`
- 목록에 `role="listbox"`, 항목에 `role="option"` + `aria-selected`
- 키보드로 열고 닫고 이동할 수 있어야 한다
- `aria-label` 문구는 **사전 키(`a11y.*`)를 쓰라.** 하드코딩하지 마라

## 4-2. 남은 `aria-label` 7건 마무리

복원한 두 파일에만 한국어 `aria-label`/`alt` 가 남아 있다.

```
PlanSummaryDialog.tsx / HomeMinimap.tsx  → 합계 7건
```

앞 배치와 **같은 방식**으로 처리한다:
- `a11y.*` 네임스페이스 키로 `ko.json` 에 추가 (이미 44개가 들어가 있다. 규칙을 따르라)
- 호출부를 `aria-label={t("a11y.xxx")}` 로 교체
- **8개 언어 전부 채운다.** ko 만 넣으면 폴백으로 한국어가 나가 목적이 사라진다
- 동적 값은 보간으로: `` `${product.name} 삭제` `` → `t("a11y.x", { name: ... })`
- `alt=""`(장식 이미지)는 그대로 두라

**이 두 파일은 이전 배치가 깨뜨렸던 파일이다.** 수정 후 `npm run check` 로
타입 오류가 없는지 반드시 확인하라.

## 5. 하지 말 것 — 단, 이건 해도 된다

- **하지 마라**: `t()` 의 폴백 순서·보간 로직 변경. 검증됐다.
  → **단, `lang` 을 얻는 방식 변경에 따라 `useMemo` 의존성이 바뀌는 것은 해도 된다.**
- **하지 마라**: 기존 번역 값 수정. UI 카피·`legal.*` 번역은 이미 완료됐다.
  → **단, §4-2 의 `a11y.*` 키를 8개 언어에 추가하는 것은 해도 된다.** 그게 이번 작업이다.
- **하지 마라**: 작업 트리에 이미 있는 B5 산물(a11y 키 44개)을 되돌리는 것.
- **하지 마라**: `resolveProductText.ts` 수정.
- **하지 마라**: `/` 를 `/ko` 로 리다이렉트하는 것. 기존 링크가 깨진다.
- **하지 마라**: `App.tsx` 라우트 변경.
- **하지 마라**: `git push`. 커밋까지만 한다.

## 6. 완료 조건

1. `npm run check` → tsc 0 errors
2. `npm run harness` → **14개 게이트 전건 PASS, Exit 0**

3. **🔴 언어 전환 동작 증명 — 이게 핵심이다**
   `useI18n.test.ts` 에 아래를 추가하고 `npx vitest run` 결과를 붙일 것:
   - 경로 `/ms` 를 주면 `lang === "ms"` 이고 `t()` 가 **말레이어 값**을 반환
   - 경로 `/vi` 를 주면 `lang === "vi"` 이고 `t()` 가 **베트남어 값**을 반환
   - 경로 `/` 를 주면 `lang === "ko"`
   - 경로 `/ms/r/abc` 처럼 하위 경로가 있어도 `lang === "ms"`

4. **`useState` 제거 확인**:
   ```bash
   grep -nE "useState|popstate" client/src/lib/i18n/useI18n.ts
   ```
   → 언어 상태를 들고 있는 `useState` 와 `popstate` 리스너가 **없어야 한다.**

5. **선택기 렌더 확인**: 드롭다운이 접힌 상태에서 **언어명이 하나만** 보이는지
   컴포넌트 코드로 설명할 것. 8개가 항상 렌더되면 실패다.

6. **하드코딩 없음**: `grep -nE '"(ko|en|ms|th|id|vi|zh|ja)"' client/src/components/home/common/LanguageSelector.tsx`
   → 언어 코드 하드코딩이 없어야 한다(`LANGUAGES` 순회여야 한다).

7. **고객용 한글 `aria-label`/`alt` 0건**:
   ```bash
   grep -rhoP '(aria-label|alt)="[^"]*[가-힣][^"]*"' client/src/components/home client/src/components/common client/src/pages/Home.tsx client/src/pages/CustomerPortal.tsx
   ```
   → **출력 없음** (현재 7건 → 0건)

8. **8개 언어 정합 유지**:
   ```bash
   node -e "
   const ko=require('./client/src/locales/ko.json');
   for(const L of ['en','ms','id','th','vi','zh','ja']){const d=require('./client/src/locales/'+L+'.json');
   const kor=Object.entries(d).filter(([,v])=>/[가-힣]/.test(String(v))).length;
   console.log(L,'누락',Object.keys(ko).filter(k=>!(k in d)).length,'한글',kor);}"
   ```
   → 모든 언어 **누락 0 / 한글 0**

9. `git status --short` → `owns` 밖 파일이 없을 것. **커밋 금지.**

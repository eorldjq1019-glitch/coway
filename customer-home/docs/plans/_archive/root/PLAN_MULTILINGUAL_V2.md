---
intent: 8개 언어 독립 URL과 언어별 메타 태그를 스크래퍼가 실제로 읽는 형태로 구축한다
risk: medium
owns:
  - customer-home/client/index.html
  - customer-home/client/src/App.tsx
  - customer-home/client/src/lib/i18n/**
  - customer-home/client/src/locales/**
  - customer-home/client/src/components/home/common/LanguageSelector.tsx
  - customer-home/scripts/build-i18n-shells.mjs
  - customer-home/scripts/check-i18n.mjs
  - customer-home/scripts/harness/01-static-guard.mjs
  - customer-home/package.json
  - vercel.json
verify: cd customer-home && npm run check && npm run harness
attempt: 1
prior_failure: []
open:
  - none
---

# 다국어 서브패스 & 글로벌 SEO (V2) — 1단계: 구조

> 이 문서는 `customer-home/PLAN_MULTILINGUAL_SEO_SUBPATH.md` 를 **대체한다.**
> 목표는 같지만 **메커니즘이 틀렸었다.** 아래 §2 참조.

> ## ⛔ 이번 범위는 **구조뿐이다. 번역 문안은 다음 단계다.**
>
> 8개 언어의 실제 번역 문구를 채우는 것은 **이 작업이 아니다.** 별도 PLAN 으로 끊어서 진행한다.
>
> **이번에 할 것**: 라우팅 · JSON 파일 구조 · 빌드 셸 생성 · hreflang/OG · 폴백 · 검증 게이트
> **이번에 하지 말 것**: 화면 문구를 8개 언어로 번역해 채우는 것
>
> `locales/*.json` 7개(ko 제외)는 **기존 `translations.ts` 에 이미 있는 언어(en/zh/vi)만 그 값을 옮기고,
> 나머지(ms/th/id/ja)는 한국어 값을 그대로 복사해 넣어라.** 폴백이 동작하는지 확인하는 게 목적이다.
> **번역기를 돌리거나 임의로 번역해 채우지 마라.** 검수되지 않은 문구가 섞이면
> 나중에 어디까지가 진짜 번역인지 구분할 수 없게 된다.
>
> 즉 이번 단계가 끝나면 `/ms/` 는 **말레이어 메타를 가진 한국어 화면**이 된다. 그게 정상이다.
> → **단, `seoMeta.ts` 의 언어별 `title`/`description` 은 채워 넣어야 한다.**
>   그게 없으면 §8-4 검증(언어별 메타가 실제로 다른지)을 할 수 없다. 이 8개 문장만 번역한다.

---

## 1. 현재 실태 (2026-09-01 확인)

| 항목 | 상태 |
| :-- | :-- |
| 렌더링 | React 19 + Vite + wouter = **순수 SPA**. SSR 미구현 |
| `docs/ssr-playbook.md` | 54KB 완본 가이드 **문서만** 존재. 코드 0개 |
| `client/index.html` | `<html lang="ko">`, 한국어 `<title>` 하드코딩, **OG 태그 0개** |
| `lib/i18n/translations.ts` | **4개 언어**(KO/EN/ZH/VI), UI 문자열 **17개**뿐 |
| `lib/i18n/useI18n.ts` | 31줄. URL 연동 없음 |
| `LanguageSelector.tsx` | 33줄. 라우팅 연결 안 됨 |
| `App.tsx` | **`:lang` 라우트 없음** |
| `SeoHead.tsx` | 없음 |

**번역 기능은 동작하지 않는 껍데기다.** 파일은 `cb247a2` 에 딸려 커밋됐다.

---

## 2. 🔴 기존 플랜의 메커니즘이 목표를 달성할 수 없었다

기존 플랜은 `SeoHead.tsx` 라는 **React 컴포넌트로 메타 태그를 주입**하려 했다.
그런데 플랜이 내건 목표는 이것이었다:

> 해외 SNS(Zalo, WeChat, Facebook) 공유 시 한국어 메타 태그가 노출되어 마케팅 효율 저하

**Facebook·카카오톡·Zalo·WeChat·LINE 스크래퍼는 자바스크립트를 실행하지 않는다.**
원본 HTML 만 읽는다. 클라이언트에서 주입한 OG 태그는 이들에게 존재하지 않는 것과 같다.
→ 이 방식으로는 SNS 목표가 **0% 달성**된다.

검색엔진도 같다. 구글은 JS 를 렌더하지만 지연·예산 제약이 있고,
플랜이 지목한 **네이버·바이두·얀덱스는 JS 렌더링이 훨씬 약하다.**

**그러므로 `SeoHead.tsx` 를 React 컴포넌트로 만들지 마라.** 잘 만들어도 목표를 못 이룬다.

---

## 3. 채택 방식 — 빌드 타임 언어별 정적 셸

SSR 을 도입하지 않는다. 랜딩 한 장 + 관리자 구조라 요청마다 서버 렌더할 이유가 없다.

```
vite build
  ↓
scripts/build-i18n-shells.mjs   (신규, post-build)
  dist/index.html 을 읽어 언어별로 복제하며 메타만 치환
  ↓
dist/index.html        (ko, 기본)
dist/en/index.html     <html lang="en">  <title>영문</title>  og:* 영문  og:locale=en_US
dist/vi/index.html     ...
dist/zh/ ja/ ru/ th/ mn/
```

**스크래퍼가 받는 원본 HTML 에 이미 올바른 메타가 박혀 있다.** 카톡·페북·Zalo 전부 해결되고,
네이버·바이두도 JS 없이 읽는다. SSR 런타임 0, 새 프레임워크 0, 서버 부하 증가 0.

SPA 는 그대로 하이드레이션되고 wouter 가 이후 라우팅을 처리한다.

---

## 4. 작업 범위

### 4-1. `client/index.html` — 치환 플레이스홀더 삽입

`build-i18n-shells.mjs` 가 찾아 바꿀 수 있도록 마커를 넣는다.
현재 `<title>` 만 있고 OG 태그가 아예 없으므로 **한국어 기준 전체 세트를 먼저 작성**한다.

필요한 태그: `<html lang>`, `<title>`, `meta[name=description]`,
`og:title` `og:description` `og:locale` `og:url` `og:image` `og:type` `og:site_name`,
`twitter:card` `twitter:title` `twitter:description`,
그리고 **8개 언어 + `x-default` 의 `<link rel="alternate" hreflang>`**.

hreflang 세트는 **모든 언어 셸에 동일하게** 들어가야 한다. 자기 자신도 포함한다.

### 4-2. `scripts/build-i18n-shells.mjs` — 신규

- `dist/index.html` 을 읽어 8개 언어 디렉터리에 복제
- 언어별 메타 문자열은 **`lib/i18n/seoMeta.ts` 한 곳에서 가져온다**(아래 4-3).
  스크립트에 문자열을 하드코딩하지 마라. 사전이 두 벌이 되면 반드시 어긋난다.
- 자산 경로가 상대경로면 `/en/` 하위에서 깨진다. **`vite.config` 의 `base` 가 `/` 절대경로인지
  확인하고, 아니면 절대경로로 맞춰라.** 이 항목을 보고에 명시할 것.
- `package.json` 의 `build` 끝에 이 스크립트를 체이닝한다.

### 4-3. 언어 목록 — 매출 데이터 기반으로 확정

기존 플랜의 `ru`(러시아어)·`mn`(몽골어)는 **뺀다.** 코웨이 진출국이 아니다.
대신 **`ms`(말레이어)·`id`(인도네시아어)를 넣는다.**

| 코드 | 근거 (2025 해외법인 실적) |
| :-- | :-- |
| `ko` | 국내 (기본, canonical) |
| `en` | 미국 법인 약 2,293억 — 해외 2위 |
| `ms` | **말레이시아 1조 4,095억 — 해외 압도적 1위** |
| `th` | 태국, 렌털계정 전년비 +40%, 2026년 50만 계정 전망 |
| `id` | 인도네시아 302억, **+74.8% 최고 성장률**, 서비스 법인 설립 추진 |
| `vi` | 베트남 49억, +10.6% |
| `zh` | 중국 본토는 28억·−43.8% 역성장이나 **말레이시아·싱가포르 화교권 수요**로 유지 |
| `ja` | 사업 지역이나 실적 근거 미확인. 구조상 추가 비용이 없어 유지 |

동남아 3국(말레이시아·태국·인도네시아)이 해외 매출의 **87.5%** 를 차지한다.

> **영어로 갈음하지 마라.** 말레이시아 도시권은 영어 이해도가 높지만, 이 작업의 목적은
> 이해 가능성이 아니라 **마케팅 호감도**다. 자국어로 표기된 쪽이 전환에 유리하다.

### 4-4. `client/src/locales/*.json` — 언어별 JSON 분리 (구조 변경)

현재 `translations.ts` 는 TS 객체 하드코딩이다. 문구를 화면 전체로 확장하면 한 파일이
1,000줄을 넘어 `coding-standards.md` 의 200줄 원칙에 걸린다. **언어별 JSON 으로 분리한다.**

```
client/src/locales/ko.json  en.json  ms.json  th.json  id.json  vi.json  zh.json  ja.json
```

- **`ko.json` 이 키의 단일 진실 공급원**이다. 다른 언어는 여기 있는 키만 가진다.
- 누락 키는 **한국어로 폴백**한다. 키 문자열이나 빈칸을 절대 노출하지 마라.
- 폴백 발생 시 개발 모드 콘솔에 경고를 남겨라.
- 기존 `translations.ts` 의 17개 키는 `ko/en/zh/vi` JSON 으로 옮기고 파일은 제거한다.

### 4-5. `client/src/lib/i18n/` — 로더와 메타

- `LANGUAGES` 상수 **한 곳**에 코드·표시명·`ogLocale`(`ko_KR` `en_US` `ms_MY` `th_TH`
  `id_ID` `vi_VN` `zh_CN` `ja_JP`)을 배열로 둔다.
- **언어 추가가 데이터 변경이어야 한다** — `locales/xx.json` 파일 1개 + `LANGUAGES` 에 1줄.
  라우트·hreflang·정적 셸·언어 선택기가 전부 이 배열을 순회해 자동으로 따라오게 짜라.
  **어느 곳에도 언어 코드를 하드코딩하지 마라.** 글로벌 확장이 예정돼 있다.
- `seoMeta.ts` — 언어별 `title`/`description`. 빌드 스크립트와 런타임이 **같은 소스를 본다.**
- `useI18n.ts` — URL 첫 세그먼트에서 언어를 읽는다. 알 수 없는 값이면 `ko` 로 처리하되
  **리다이렉트하지 마라**(무한 루프 및 크롤러 혼선 방지).

### 4-6. `scripts/check-i18n.mjs` — 미번역 키 게이트 (MY-DB 에서 이식)

**MY-DB(코빌원)에 이미 있는 것을 가져온다.** 새로 발명하지 마라.
원본: `코빌원/MY-DB/scripts/check_i18n.js`

원본이 하는 일:
1. `ko.json` 에서 등록된 키 집합을 읽는다
2. `src` 전체 `.ts`/`.tsx` 를 스캔해 코드에서 실제 사용된 번역 키를 추출한다
3. 코드에 있으나 사전에 없는 키를 집계한다
4. `harness/baseline.json` 의 `maxMissingI18nKeys` **래칫 기준선**과 비교해 판정한다

코웨이용으로 옮기며 **추가할 것**: `ko.json` 의 키가 다른 7개 언어 파일에 다 있는지 대조.
없으면 그 언어의 미번역 키로 집계한다.

**래칫으로 걸어라.** 기존 위반을 소급 청산하라는 뜻이 아니라 **더 나빠지는 것만 막는다**는 뜻이다.
초기 기준선은 현재 실측값으로 잡는다.

`01-static-guard.mjs` 에 게이트로 추가한다 (현재 6개 → 7개).

### 4-4. `App.tsx` — `:lang` 라우트

기존 라우트를 **유지한 채** 언어 접두 라우트를 추가한다.

- `/` 와 `/ko` 는 같은 화면. **`/` 를 `/ko` 로 리다이렉트하지 마라** — 기존 유입 링크와
  SNS 에 이미 뿌려진 URL 이 깨진다. `/` 가 정규(canonical)다.
- `/:lang` `/:lang/r/:token` 매핑
- **`/admin/*` 에는 언어 접두를 붙이지 마라.** 관리자는 한국어 전용이고,
  `:lang` 와일드카드가 `/admin` 을 삼키면 인증 라우트가 깨진다. 라우트 순서에 주의할 것.

### 4-5. `LanguageSelector.tsx` — URL 이동

언어 선택 시 **현재 경로를 유지한 채** 언어 세그먼트만 교체한다.
`/vi/r/abc123` 에서 EN 선택 → `/en/r/abc123`. 홈으로 튕기지 마라.

### 4-6. `vercel.json` — 정적 파일 우선

현재 `/(.*)` → `/index.html` catch-all 이 **모든 요청을 삼킨다.**
그대로 두면 `/en/` 요청이 `dist/en/index.html` 이 아니라 한국어 `index.html` 로 간다.
언어 디렉터리가 catch-all **앞에서** 정적으로 서빙되도록 rewrite 순서를 조정하라.
`/api/(.*)` 규칙은 건드리지 마라.

---

## 5. 신규 등록 제품의 번역 — 미결이 아니라 폴백으로 설계한다

관리자가 새 제품을 한국어로 등록하면 8개 언어 화면에서 무엇을 보여줄지가 문제였다.

**결정: 한국어 원본 + 언어별 선택 오버라이드. 없으면 한국어 폴백.**

- 제품 문서에 `nameI18n?: Partial<Record<LanguageCode, string>>` 같은 **선택 필드**를 둔다
- 비어 있으면 한국어를 그대로 노출한다. **빈 화면이나 키 문자열을 절대 노출하지 마라**
- 관리자 화면에 8개 입력칸을 강제하지 마라. 채우고 싶은 언어만 채우게 한다

**이번 범위에서는 폴백 동작까지만 구현한다.** 오버라이드 입력 UI 는 다음 작업이다.
자동 번역 파이프라인은 **만들지 마라** — 제품명·사양 오역은 그대로 고객 오안내가 된다.

> **다음 확인**: 제품이 늘어나 폴백(한국어 노출)이 눈에 거슬리는 시점이 오면
> 그때 오버라이드 입력 UI 를 붙인다. 지금 만들면 안 쓰는 입력칸 8개가 된다.

---

## 6. 법령·계약 조건 처리

**계약의 준거법은 대한민국 법령이다. 표시 언어가 바뀌어도 이건 안 바뀐다.**

- 렌탈료·의무사용기간·위약금 등 **계약 조건 수치는 번역 대상이지만 값은 동일**하다
- 각 언어 페이지 하단에 **준거법 고지를 해당 언어로** 고정 노출한다.
  예) "This agreement is governed by the laws of the Republic of Korea.
  In case of any discrepancy, the Korean version shall prevail."
- **원문 우선 조항을 반드시 넣어라.** 번역본과 한국어본이 다를 경우 한국어가 우선한다는
  문구가 없으면 오역이 그대로 계약 리스크가 된다. 8개 언어 전부에 넣는다.

> **다음 확인**: 해외 거주자 대상 영업으로 확장되면 준거법·소비자보호 규정이 달라질 수 있다.
> 그때는 이 고지 문구부터 법률 검토를 받아야 한다. **지금은 국내 거주 외국인 대상 전제다.**

---

## 7. 하지 말 것 — 단, 이건 해도 된다

- **하지 마라**: `SeoHead.tsx` 를 React 컴포넌트로 만들어 메타를 클라이언트 주입하는 것. §2 참조.
  → **단, 브라우저 탭 제목을 언어에 맞게 바꾸는 용도로 `document.title` 을 갱신하는 것은 해도 된다.**
    그건 UX 용이지 SEO 용이 아니라는 걸 코드 주석에 명시할 것.
- **하지 마라**: SSR 도입(`entry-server.tsx`, `vite.config.ssr.ts` 등). 이번 범위 밖이다.
  → **단, `docs/ssr-playbook.md` 를 읽고 참고하는 것은 해도 된다.**
- **하지 마라**: `/` → `/ko` 리다이렉트. 기존 링크가 깨진다.
- **하지 마라**: `/admin/*` 에 언어 접두 적용. 관리자 인증 라우트가 깨진다.
- **하지 마라**: 자동 번역 API 연동.
  → **단, 번역 문안을 코드에 상수로 채워 넣는 것은 해도 된다.** 그게 이번 작업이다.
- **하지 마라**: `server/_core/trpc.ts`, `client/src/pages/AdminAuth.tsx` 수정.
  오늘 복구한 보안 코드다.
- **하지 마라**: `git push`. 커밋까지만 한다.

---

## 8. 완료 조건

1. `cd customer-home && npm run check` → tsc 0 errors
2. `cd customer-home && npm run harness` → **14개 게이트 전건 PASS, Exit 0**
   (기존 13개 + `check-i18n` 1개). 새 게이트 이름이 출력에 보일 것.
3. `npm run build` 후 **`dist/` 에 언어 디렉터리 7개**(ko 는 루트)가 생성될 것.
   `ls dist/en dist/ms dist/th dist/id dist/vi dist/zh dist/ja` 출력을 붙일 것.

4. **🔴 가장 중요 — JS 없이 원본 HTML 을 검사한다.** 이게 이 작업의 존재 이유다.

   ```bash
   grep -o '<html lang="[^"]*"' dist/ms/index.html      # → ms
   grep -o 'og:locale[^>]*'     dist/th/index.html      # → th_TH
   grep -o '<title>[^<]*'       dist/id/index.html      # → 인도네시아어
   grep -c  'hreflang'          dist/vi/index.html      # → 9 (8개 언어 + x-default)
   ```
   **언어별로 위 4개 출력이 실제로 다른지** 확인하고 전부 보고에 붙일 것.
   한국어가 그대로 나오면 이 작업은 실패다.

   추가로 **말레이어 셸에 실제 말레이어 문장이 들어갔는지** 눈으로 확인할 것:
   ```bash
   grep -o 'og:description[^>]*' dist/ms/index.html
   ```
   영어가 나오면 안 된다. `ms` 는 해외 매출 1위 시장의 언어이고 영어로 갈음하지 않기로 했다.

5. 자산 경로 확인: `dist/en/index.html` 의 `<script src>` `<link href>` 가
   **절대경로(`/assets/...`)** 인지 확인하고 출력을 붙일 것. 상대경로면 `/en/` 에서 깨진다.

6. 폴백 확인: `translations.ts` 에 **일부러 키 하나를 빼고** 해당 언어 화면에서
   한국어가 나오는지(키 문자열이나 빈칸이 아닌지) 확인한 뒤 원복할 것. 출력을 붙일 것.

7. `git show --stat HEAD` → `owns` 밖 파일이 없을 것.

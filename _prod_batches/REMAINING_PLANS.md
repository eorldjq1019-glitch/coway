# 남은 계약서 모음 — 사장님이 직접 agy에 넘길 때 (2026-09-03)

## 지금 상태
- 완료·체크포인트 커밋됨: G1, G2a(1~4), G4(a~c)
- **내 체인이 돌리는 중(건드리지 말 것)**: G2b → G3, 그리고 G10. 진행은 `_prod_batches/chains.log`에서 확인. `체인 종료`가 찍히면 끝.
- 사장님이 넘길 것(순서 고정, 같은 파일을 만지므로 **순차**): **G5a → G5b → G8 → G9**
  - G5a는 G3가 끝난 뒤에만 시작(`chains.log`에 `[G3-fail-loud] 커밋`이 보이면 됨).

## 실행 방법 (둘 중 하나)
### 방법 A — 내 체인 스크립트로 (스냅샷·검증·체크포인트 커밋 자동, 추천)
Git Bash에서:
```bash
cd "C:/Users/cs376/안티그래비티/코웨이/_prod_batches"
bash run-chains.sh "G5a-journey-fixes G5b-i18n-skeleton G8-perf-a11y G9-ops"
```
- 로그는 터미널에 그대로 찍힘. 한 단계 verify FAIL이면 거기서 멈춤 → 그 폴더의 `PROGRESS.md`·`../<폴더>.agy.log`를 보고 다시 같은 명령을 돌리면 이어서 함.
- 모델 바꾸려면 `AGY_MODEL=claude-sonnet-4-6 bash run-chains.sh "..."`.

### 방법 B — agy 대화형으로 직접
각 폴더에서 순서대로:
```bash
cd "C:/Users/cs376/안티그래비티/코웨이/_prod_batches/G5a-journey-fixes"
node "C:/Users/cs376/안티그래비티/_tools/check-handoff.mjs" --snapshot --roots "C:/Users/cs376/안티그래비티/코웨이/customer-home"
agy   # 대화형. 프롬프트: "Read PLAN.md in this directory and implement it completely, step by step. Project is ../../customer-home. Keep PROGRESS.md checkpoints. Run the verify command once at the end."
node "C:/Users/cs376/안티그래비티/_tools/check-handoff.mjs"   # 결과 확인 (B. verify PASS가 완료 조건)
```
끝나면 저한테 "G5a 끝" 이라고만 알려 주시면 diff·하네스 검수하고 커밋합니다.

## 주의
- owns FAIL에 `PROGRESS.md`나 다른 폴더 파일이 찍히는 건 노이즈. **B. 검증 명령(verify) PASS**만 보면 됨.
- 200줄 규정은 모든 계약서에 박혀 있음. agy가 "분리했다"고 하면 `wc -l`로 한 번 확인.
- 아래는 4개 계약서 원문(각 폴더의 PLAN.md와 동일).


---

# ▶ G5a-journey-fixes  (파일: _prod_batches/G5a-journey-fixes/PLAN.md)

```markdown
---
intent: 첫 고객이 바로 부딪히는 결함 — 공유 링크(/r/:token)가 복원되지 않고, 다국어 포털 라우트가 영구 로딩이며, 전화번호가 무검증이고, 날짜·시간 누락 시 버튼이 무반응이며, 오류 화면이 영문 스택트레이스다 — 를 고친다
risk: medium
owns:
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/pages/Home.tsx
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/pages/CustomerPortal.tsx
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/pages/NotFound.tsx
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/hooks/useHomePlan.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/hooks/useHomeDialogs.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/hooks/useConsultValidation.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/hooks/useSharedPlan.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/components/ErrorBoundary.tsx
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/components/ErrorFallback.tsx
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/components/home/ConsultDialog.tsx
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/components/home/ConsultDialogFields.tsx
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/lib/phone.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/lib/phone.test.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/locales/*.json
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/shared/phone.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/server/routers/consultations.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/server/consultations.idempotency.test.ts
verify: cd "C:/Users/cs376/안티그래비티/코웨이/customer-home" && npm test -- client/src/lib/phone.test.ts server/consultations.idempotency.test.ts && npm run harness
attempt: 1
prior_failure:
  - none
open:
  - 대표 전화·카카오채널 CTA는 사장님이 나중에 준다 — 이번 범위 밖
---

# G5a — 고객 여정 결함 수정

> 실행 순서: **G3 완료 후**. 시작 전 `git log --oneline -3 -- server/routers/consultations.ts`에 G3 체크포인트 커밋이 있는지 확인해 보고(없으면 중단하고 보고). 하네스는 마지막에 한 번만. `PROGRESS.md` 체크포인트.

## 사실(파일:줄, 직접 확인함)
- `client/src/pages/Home.tsx:18` `useHomePlan(products, undefined, false)` — 공유 토큰을 넘기지 않는다. `useHomePlan.ts:5,15`는 토큰을 localStorage 복원 스킵 용도로만 쓴다. `server/routers/sharePlan.ts:30-32` `resolve`의 입력은 `token: z.string().min(6).max(16)`, 클라이언트 호출 0건. → `/r/:token`으로 들어온 사람은 빈 홈만 본다.
- `client/src/pages/CustomerPortal.tsx:14` `useRoute("/my-consultation/:token")`만 매칭 — `App.tsx:78`의 `/:lang/my-consultation/:token`에서는 token이 비어 영구 로딩.
- `ConsultDialog.tsx`(219줄, 이미 200줄 초과) `:154-160` 전화 입력 `type="tel"`만. 서버 `consultations.ts:23` `z.string().trim().min(7).max(40)`.
- `useHomeDialogs.ts`(175줄) `:118` `submitConsultation`이 날짜·시간 없으면 조용히 return.
- `ErrorBoundary.tsx`는 **클래스 컴포넌트**(훅 사용 불가), 영문 + `error.stack` 노출. `NotFound.tsx:27-46` 영문 하드코딩.
- 하네스 i18n 게이트(`scripts/check-i18n.mjs`)는 `t("key")` 정적 호출을 `ko.json`+`en,ms,th,id,vi,zh,ja.json` 8개 전부에서 찾는다 — 동적 키 금지.

## 할 일
1. **공유 플랜 복원**: `useSharedPlan.ts` 신설 — `/r/:token`·`/:lang/r/:token` 두 `useRoute`에서 token을 얻고, `trpc.sharePlan.resolve.useQuery({ token }, { enabled: token.length >= 6, retry: false })`. `useHomePlan`에 `initialPlan?: SharedPlan` 인자 추가: **한 번만**(`useRef`로 적용 여부 기억) 선택 상태에 주입하고 그 렌더에서는 localStorage 저장을 건너뛴다(`planPersistenceActive` 로직과의 레이스 방지 — 주입 완료 후에만 저장 재개). 실패(`isError`)면 토스트 `t("home.share.invalid")` 후 빈 홈. `Home.tsx`는 `undefined` 대신 이 훅 결과를 넘긴다.
2. **포털 라우트**: `CustomerPortal.tsx`가 두 `useRoute`(`/my-consultation/:token`, `/:lang/my-consultation/:token`) 중 매칭된 쪽의 token을 쓴다.
3. **전화번호**: `shared/phone.ts` 신설 — `normalizePhone(input: string): string | null`: ① 공백·하이픈·괄호 제거(선두 `+`만 허용) ② 한국 휴대폰 `^01[016789]\d{7,8}$` / 지역번호 `^0(2\d{7,8}|[3-6]\d{8,9})$` / 국제 `^\+\d{8,15}$` 중 하나면 정리된 문자열, 아니면 `null`. `client/src/lib/phone.ts`는 `export { normalizePhone } from "@shared/phone"` + `formatPhoneInput`(입력 중 `010-1234-5678` 마스킹). `ConsultDialog`: 입력 시 마스킹, 제출 전 null이면 인라인 오류 `t("consult.errors.phone")`. `server/routers/consultations.ts:23`: `phone: z.string().transform((v, ctx) => { const n = normalizePhone(v); if (!n) { ctx.addIssue({ code: "custom", message: "invalid phone" }); return z.NEVER; } return n; })` — import는 **`"../../shared/phone.js"`**(하네스 게이트 6). 기존 `cleanedPhone` 블록 삭제. `consultations.idempotency.test.ts`의 목 입력 전화번호를 유효값(`010-1234-5678`)으로 맞춘다. `client/src/lib/phone.test.ts`: 유효 4건(휴대폰·하이픈 포함·서울 지역번호·국제) 무효 4건(문자·6자리·`+`뒤 짧음·중간 `+`).
4. **누락 안내**: `useConsultValidation.ts` 신설 — `validate(form) → { phone?, datetime? }` 오류 키 반환. `useHomeDialogs.ts:118`의 조용한 return을 `fieldErrors` 상태 세팅으로 교체하고(200줄 유지를 위해 검증 로직은 새 훅에), `ConsultDialog`에 `fieldErrors` prop 추가. `ConsultDialog.tsx`(219줄)는 입력 필드 묶음을 `ConsultDialogFields.tsx`로 분리해 **둘 다 200줄 이하**.
5. **ErrorBoundary**: 클래스는 그대로 두고 렌더만 함수형 `ErrorFallback.tsx`(훅 사용 가능)에 위임. 문구 `t("error.boundary.title")`("문제가 발생했습니다. 다시 시도해 주세요"), `error.stack`은 `import.meta.env.DEV`일 때만, 버튼 `t("error.boundary.retry")`(상태 리셋)·`t("error.boundary.home")`(현재 언어 접두 유지한 홈 `/` 또는 `/<lang>/`). `NotFound.tsx` i18n + 홈 링크도 언어 접두 유지.
6. locales 8개(`ko,en,ms,th,id,vi,zh,ja`)에 새 키(`home.share.invalid`, `consult.errors.phone`, `consult.errors.datetime`, `error.boundary.title/retry/home`, `notFound.title/desc/home`). 정적 키만 사용.

## 하지 말 것
- 관리자 화면·서버 다른 라우터 수정 금지. 우클릭 차단(사장님 결정) 유지. **200줄 초과 금지** — ConsultDialog·useHomeDialogs는 분리 필수.

## 보고
diff 요약(파일별 줄 수) / 테스트 출력 / 하네스 마지막 6줄 / `/r/<token>` 복원 흐름 설명 3줄
```

---

# ▶ G5b-i18n-skeleton  (파일: _prod_batches/G5b-i18n-skeleton/PLAN.md)

```markdown
---
intent: 고객 화면에 남은 한글 하드코딩(주거 선택 라벨·토스트·포털 라벨·렌탈 기간 문자열 파싱)을 i18n으로 옮기고, 씬 이미지 로딩 스켈레톤과 이웃 씬 프리페치를 넣는다
risk: low
owns:
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/components/home/1an/HousingSelectionScreen.tsx
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/components/home/1an/HybridShowroom1An.tsx
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/components/home/1an/KitchenSpaceScaleWidget.tsx
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/components/home/1an/CareModeSelectionWidget.tsx
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/components/home/1an/CartBenefitCalculator.tsx
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/components/home/1an/ShowroomRealsceneView.tsx
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/components/home/1an/SceneImage.tsx
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/components/home/PlanSummaryDialog.tsx
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/hooks/useHomePlan.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/hooks/useHomeDialogs.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/pages/CustomerPortal.tsx
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/lib/rentalTerm.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/lib/rentalTerm.test.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/locales/*.json
verify: cd "C:/Users/cs376/안티그래비티/코웨이/customer-home" && npm test -- client/src/lib/rentalTerm.test.ts && npm run harness
attempt: 1
prior_failure:
  - none
open:
  - none
---

# G5b — 하드코딩 한글 제거 + 씬 스켈레톤·프리페치

> 실행 순서: **G5a 완료 후**(같은 훅 파일). 하네스는 마지막에 한 번만. `PROGRESS.md` 체크포인트.

## 사실(파일:줄, 감사에서 확인)
- `HousingSelectionScreen.tsx:137` "1인 가구"/"2인 가구"/"다가구", `:54` "⌂ 02." — t() 밖. `HybridShowroom1An.tsx:57-58` 폴백 `"정수기"`, `KitchenSpaceScaleWidget.tsx:11` `"아이콘 정수기2"`, `CareModeSelectionWidget.tsx:17` `"1인 가구"`.
- `CartBenefitCalculator.tsx:63` `["3년","5년","6년"]`이 상태값이자 표시값, `PlanSummaryDialog.tsx:55` `term.includes("5년")` 등 한글 문자열 파싱에 로직 의존. `useHomePlan.ts:55-58` `budgetFit.label` 한글.
- `useHomeDialogs.ts:82,92,97,101,113` 공유·토스트 문구 한글 고정. `CustomerPortal.tsx:10,39,51,59,69` stageLabel 8종·채널명·`toLocaleString("ko-KR")`.
- `ShowroomRealsceneView.tsx:123-130` 씬 `<img>`에 width/height 없음, `loading="eager"`, 스켈레톤·prefetch 0건. 씬 JPG 460~855KB.
- `LanguageSelector`는 `HousingSelectionScreen.tsx:55`에만 있어 쇼룸 진입 후 언어 변경 불가.

## 할 일
1. **렌탈 기간 enum**: `client/src/lib/rentalTerm.ts` — `export const RENTAL_TERMS = [36, 60, 72] as const; export type RentalTerm = 36|60|72; formatTerm(term, t)`(표시는 i18n 키 `rental.term.months`). `CartBenefitCalculator`·`PlanSummaryDialog`·`useHomePlan`이 문자열 대신 숫자 enum을 저장·비교. 기존 localStorage에 `"5년"` 같은 값이 있으면 `parseLegacyTerm("5년") → 60`으로 읽기 호환. `rentalTerm.test.ts`: 변환·역변환·레거시 파싱.
2. **하드코딩 문구 → t()**: 위 사실의 모든 문자열을 `locales/*.json` 8개에 키 추가하고 t()로 교체. 날짜 포맷은 현재 언어 로케일(`useI18n`의 언어 코드 → `Intl` 로케일 맵: ko-KR/en-US/ms-MY/th-TH/id-ID/vi-VN/zh-CN/ja-JP).
3. **언어 선택기**: `HybridShowroom1An`(쇼룸 상단 바)에도 `LanguageSelector` 노출(기존 컴포넌트 재사용, 작은 아이콘 버튼).
4. **씬 이미지**: `SceneImage.tsx` 신설 — `width={768} height={1376}`, 로드 전 회색 스켈레톤(CSS만), 로드 후 페이드. 현재 씬은 `loading="eager"`·`fetchpriority="high"`, `ShowroomRealsceneView`가 이전/다음 씬 URL을 `<link rel="prefetch">`(또는 `new Image().src`)로 미리 받는다. 기존 `<img>`를 교체.

## 하지 말 것
- 서버·관리자 수정 금지. 우클릭 차단 유지. 이미지 포맷 변환은 G8. **200줄 초과 금지**.

## 보고
추가한 i18n 키 수 / 교체한 문자열 목록 / 테스트 출력 / 하네스 마지막 6줄
```

---

# ▶ G8-perf-a11y  (파일: _prod_batches/G8-perf-a11y/PLAN.md)

```markdown
---
intent: 8개 언어 사전을 전부 로드하고(285KB), 진입 번들 507KB에 청크 분할이 없으며, 씬 JPG 30MB가 WebP 없이 배포되고, 핀치 줌이 막혀 있고, 바텀시트에 dialog 접근성이 없다. 성능·접근성을 실사용 수준으로 올린다
risk: medium
owns:
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/vite.config.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/vite/chunks.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/lib/i18n/useI18n.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/lib/i18n/loadLocale.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/index.html
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/public/assets/**/*.webp
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/scripts/convert-webp.mjs
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/components/home/1an/SceneImage.tsx
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/components/home/1an/MobileCartSheet.tsx
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/components/home/1an/MobileProductModelSheet.tsx
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/components/home/1an/ShowroomRealsceneView.css
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/components/home/1an/ShowroomRealsceneView.tsx
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/package.json
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/scripts/check-bundle-size.mjs
verify: cd "C:/Users/cs376/안티그래비티/코웨이/customer-home" && npm run build && node scripts/check-bundle-size.mjs && npm run harness
attempt: 1
prior_failure:
  - none
open:
  - 우클릭 차단은 사장님 결정으로 유지
---

# G8 — 성능·접근성 (G4c·G5b 완료 후)

> 하네스는 마지막에 한 번만. `PROGRESS.md` 체크포인트. 두 번에 나눠도 된다(1~3 / 4~6).

## 사실(감사에서 확인)
- `client/src/lib/i18n/useI18n.ts:6-13` 8개 로케일 JSON 정적 import → `categoryMapping-*.js` 285KB. `vite.config.ts` `build`에 `manualChunks` 없음, 진입 청크 507KB.
- `client/public/assets` 30MB/74개, 씬 JPG 460~855KB, WebP 없음. `client/index.html` viewport `maximum-scale=1`(WCAG 1.4.4 위반). 외부 폰트 CSS 2개(jsdelivr Pretendard, Google Fonts) 렌더 블로킹.
- `MobileCartSheet.tsx:53-54`, `MobileProductModelSheet.tsx:100-101` div 바텀시트, `role="dialog"`·포커스 트랩·ESC 없음. `ShowroomRealsceneView.css:194-199` 화살표 36px. 1안 쇼룸에 `prefers-reduced-motion` 미적용. `main.tsx:78-82` 우클릭 차단(유지).

## 할 일
1. **로케일 동적 로드**: `loadLocale.ts` — `import(`../../locales/${lang}.json`)`(vite glob `import.meta.glob("../../locales/*.json")`)로 현재 언어만. `useI18n`은 ko를 기본 번들에 두고 나머지는 지연 로드, 로드 전엔 ko 폴백. 언어 셸(`/en/`)에서는 초기 언어를 즉시 로드.
2. **청크 분할**: `vite/chunks.ts` — `manualChunks`: `react`(react, react-dom, wouter), `trpc`(@trpc/*, @tanstack/*), `firebase`, `ui`(radix-ui/*, lucide-react). `vite.config.ts`는 import만. `scripts/check-bundle-size.mjs`: `dist/public/assets/index-*.js` gzip 전 ≤ 260KB, 로케일 청크가 언어별 분리돼 있으면 OK, 아니면 exit 1.
3. **폰트**: Pretendard·Plus Jakarta Sans를 `client/public/fonts/`에 self-host(woff2, 사용 weight만 400/500/600/700), `index.html`에서 CDN `<link>` 제거 → `<link rel="preload" as="font">` + `@font-face`(`font-display: swap`). 라이선스 파일 동봉(OFL).
4. **줌 허용**: `maximum-scale=1` 제거(`width=device-width, initial-scale=1`).
5. **WebP**: `scripts/convert-webp.mjs`(sharp가 devDependencies에 있으면 사용, 없으면 설치하지 말고 보고 후 이 항목 건너뜀) — `client/public/assets/scene_*.jpg` → 같은 이름 `.webp`(품질 82). `SceneImage.tsx`를 `<picture><source type="image/webp">` + jpg 폴백으로. 원본 jpg는 유지.
6. **접근성**: 두 바텀시트를 기존 shadcn `Sheet`(Radix Dialog) 기반으로 교체 — `role="dialog"`·`aria-modal`·포커스 트랩·ESC·배경 스크롤 잠금. 화살표 `.mobile-nav-arrow` 44×44px. `prefers-reduced-motion: reduce`에서 씬 전환 애니메이션 즉시 전환(CSS `@media` + JS 스와이프 애니메이션 duration 0).

## 하지 말 것
- 우클릭 차단 유지. 관리자·서버 수정 금지. **200줄 초과 금지**.

## 보고
빌드 후 진입 청크·로케일 청크 크기 표 / check 출력 / WebP 변환 수(또는 건너뜀 사유) / 하네스 마지막 6줄
```

---

# ▶ G9-ops  (파일: _prod_batches/G9-ops/PLAN.md)

```markdown
---
intent: 백업이 수동뿐이고, 예약 게시가 외부 Forge에 의존하며, 락파일이 2개(Vercel npm ↔ CI pnpm)이고, CI 취약점 검사가 통과 무관이며, 미사용 xlsx가 high 취약점을 안고 있다. 운영 자동화와 의존성을 정리한다 (Vercel Hobby 기준)
risk: medium
owns:
  - C:/Users/cs376/안티그래비티/코웨이/.github/workflows/**
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/vercel.json
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/package.json
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/package-lock.json
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/pnpm-lock.yaml
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/patches/**
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/lib/adminAnalyticsExport.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/components/ui/chart.tsx
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/components/ui/carousel.tsx
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/components/ui/input-otp.tsx
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/components/AIChatBox.tsx
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/server/_core/heartbeat.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/server/_core/app.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/server/routers/adminOps.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/scripts/backupFirestore.mjs
verify: cd "C:/Users/cs376/안티그래비티/코웨이/customer-home" && npm audit --omit=dev --audit-level=high && npm run harness
attempt: 1
prior_failure:
  - none
open:
  - Vercel Hobby: 크론은 하루 1회 제한. Sentry 계정은 나중.
---

# G9 — 운영 자동화·의존성 (G1·G4·G10 완료 후, 마지막에)

## 사실(직접 확인함)
- `scripts/backupFirestore.mjs` + `package.json` `backup:firestore` — 수동 실행만, 워크플로·크론 없음. `@google-cloud/firestore`를 직접 import하지만 package.json에 미선언(firebase-admin 전이 의존).
- 예약 게시: `server/_core/heartbeat.ts:46-58`·`routers/adminOps.ts:167,179`가 외부 Forge(`BUILT_IN_FORGE_API_URL/KEY`)에 크론을 위임, `/api/scheduled/publishScene`은 `sdk.authenticateRequest`의 `isCron` 클레임에 의존. `vercel.json`에 `crons` 없음.
- 락파일 2개: Vercel은 `npm run build`(npm), `.github/workflows/customer-home-ci.yml:34-37`은 `pnpm --frozen-lockfile`. `patches/wouter@3.7.1.patch`는 pnpm `patchedDependencies` 전용 → Vercel(npm) 빌드엔 미적용.
- CI `audit` 스텝 `continue-on-error: true`. `npm audit --omit=dev`: high 1(`xlsx`, 상위 패치 없음), moderate 9. `xlsx` 유일 사용처 `client/src/lib/adminAnalyticsExport.ts`는 import 0건. 미사용 shadcn 래퍼: `ui/chart.tsx`(recharts), `ui/carousel.tsx`(embla), `ui/input-otp.tsx`, `AIChatBox.tsx`(streamdown) — 소비자 0건.

## 할 일
1. **백업 자동화**: `.github/workflows/firestore-backup.yml` — `schedule: cron "0 18 * * *"`(UTC 18:00 = KST 03:00) + `workflow_dispatch`. Node 20, `npm ci`, `npm run backup:firestore`. 시크릿은 `FIREBASE_SERVICE_ACCOUNT_JSON`·`FIRESTORE_BACKUP_BUCKET`(Actions secrets; 값은 사장님이 등록 — 보고에 명시). 백업 실패 시 워크플로 실패로 알림. `package.json`에 `@google-cloud/firestore`를 firebase-admin과 같은 메이저로 명시.
2. **예약 게시를 Vercel Cron으로**: `vercel.json` `crons: [{ path: "/api/scheduled/tick", schedule: "0 0 * * *" }]`(Hobby 제한: 1일 1회). `app.ts`에 `GET /api/scheduled/tick` 추가 — `Authorization: Bearer ${CRON_SECRET}` 검증(env 없으면 503), `scheduledPublications`에서 `status==="scheduled" && publishAt <= now`인 것을 순서대로 기존 게시 로직(`publishScene` 핸들러의 본문을 함수로 추출해 재사용)으로 처리. Forge 위임 코드(`heartbeat.ts` 생성/삭제, `adminOps.ts:167,179`)는 **CRON_SECRET이 설정돼 있으면 건너뛰고**, 아니면 기존 동작(호환). `.env.example`은 G1 소유 → 보고에 `CRON_SECRET` 추가 필요 메모. 예약 시각이 "하루 1회 틱" 해상도라는 점을 관리자 화면 문구가 아닌 보고에 적는다(UI 수정 금지).
3. **락파일 단일화(npm)**: `pnpm-lock.yaml` 삭제, `patches/` 삭제 + `package.json`의 `pnpm.patchedDependencies` 제거. wouter 패치 내용을 읽어 상위 버전에서 해결됐는지 확인(`npm view wouter versions`) — 해결됐으면 업그레이드, 아니면 `patch-package`(devDep) + `postinstall`로 이관. CI 워크플로를 `npm ci`로 통일.
4. **CI 게이트**: `customer-home-ci.yml` audit 스텝을 `npm audit --omit=dev --audit-level=high`로, `continue-on-error` 제거.
5. **미사용 의존성 제거**: `adminAnalyticsExport.ts`+`xlsx`, `ui/chart.tsx`+`recharts`(다른 사용처 grep 0건일 때만), `ui/carousel.tsx`+`embla-carousel-react`, `ui/input-otp.tsx`+`input-otp`, `AIChatBox.tsx`+`streamdown` — 각각 저장소 grep으로 사용처 0건 확인 후 파일 삭제 + `npm uninstall`. 사용처가 있으면 남기고 보고. `vite-plugin-manus-runtime`도 사용 의미를 확인(빌드에 필요한지) 후 보고만.
6. `npm audit --omit=dev --audit-level=high` exit 0, `npm run harness` PASS.

## 하지 말 것
- Sentry DSN 투입(사장님 계정 나중). 관리자 UI 수정 금지. `env.ts` 수정 금지. **200줄 초과 금지**(app.ts에 tick 핸들러를 넣어 넘치면 `scheduledTick.ts`로).

## 보고
워크플로 파일 목록 / `vercel.json` crons / 제거한 패키지와 근거 / audit 출력 / 하네스 마지막 6줄 / 사장님이 등록할 시크릿 목록(GitHub Actions·Vercel)
```

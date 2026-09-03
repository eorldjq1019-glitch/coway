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
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/server/referralTracking.test.ts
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

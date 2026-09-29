# REPORT — PH1 완료 토큰 검증 정정 (P0, partners)

## 1. 개요 및 배경
- **문제**: 상담 신청 성공 후 발급되는 `completionToken` 및 `customerToken`은 `randomBytes(24).toString("base64url")`(32자) 형식이나, `partners-recruiting/server/routers.ts`의 5개 엔드포인트(`completion`, `customerPortal`, `onboardingToggle`, `survey`, `submitSurvey`)에서 `token: z.string().uuid()`로 검증하고 있어 base64url 32자 토큰이 zod 검증 오류로 거부됨.
- **조치**:
  1. `partners-recruiting/server/leadToken.ts`를 생성하여 `leadTokenSchema = z.string().regex(/^[A-Za-z0-9_-]{20,64}$/)` 정의.
  2. `partners-recruiting/server/routers.ts`에서 `leadTokenSchema`를 import하고, 대상 5개 엔드포인트의 `token: z.string().uuid()`를 `token: leadTokenSchema`로 변경.
  3. `partners-recruiting/server/lead.token.test.ts` 신규 단위 테스트를 작성하여 32자 base64url, 36자 uuid, 20자/64자 경계값 통과 및 19자/65자/공백/경로순회/빈문자열 거부 검증.

---

## 2. 파일 목록 (owns 대조)

| 파일 | owns 명시 | 변경 유형 | 라인 수 | 200줄 준수 |
|---|---|---|---|---|
| `partners-recruiting/server/leadToken.ts` | O | 신규 생성 | 3줄 | O (< 200줄) |
| `partners-recruiting/server/routers.ts` | O | 수정 | 153줄 | O (< 200줄) |
| `partners-recruiting/server/lead.token.test.ts` | O | 신규 생성 | 38줄 | O (< 200줄) |
| `REPORT_PH1_TOKEN.md` | O | 신규 생성 | - | - |

> owns 밖의 파일(예: `ApplyComplete.tsx`, `audit-baseline.json` 등)은 일절 수정하지 않음.

---

## 3. 변경 diff 요약

### `partners-recruiting/server/routers.ts`
```diff
--- a/partners-recruiting/server/routers.ts
+++ b/partners-recruiting/server/routers.ts
@@ -21,6 +21,7 @@ import {
   contentTypeSchema,
   trackingEventSchema,
 } from "./partnersSchemas.js";
+import { leadTokenSchema } from "./leadToken.js";
 import { listPublicHeroSlides, listPublicCareerCards } from "./db/frontendContent.js";
 import { assertRateLimit } from "./rateLimit.js";
 import { getRecruitingClaims, getBusinessInfo, getCommissionConfig, getCommissionTable } from "./db/settingsConfig.js";
@@ -96,9 +97,9 @@ export const appRouter = router({
       await recordTrackingEvent({ eventType: "form_submitted", path: "/", visitorId: `lead-${created.id}`, referralCode: input.referralCode, utmSource: input.utmSource, utmMedium: input.utmMedium, utmCampaign: input.utmCampaign });
       return created;
     }),
-    completion: publicProcedure.input(z.object({ token: z.string().uuid() })).query(async ({ input }) => getConsultationCompletion(input.token)),
-    customerPortal: publicProcedure.input(z.object({ token: z.string().uuid() })).query(async ({ input }) => getCustomerPortal(input.token)),
-    onboardingToggle: publicProcedure.input(z.object({ token: z.string().uuid(), taskKey: z.string().min(2).max(48), completed: z.boolean() })).mutation(async ({ input, ctx }) => {
+    completion: publicProcedure.input(z.object({ token: leadTokenSchema })).query(async ({ input }) => getConsultationCompletion(input.token)),
+    customerPortal: publicProcedure.input(z.object({ token: leadTokenSchema })).query(async ({ input }) => getCustomerPortal(input.token)),
+    onboardingToggle: publicProcedure.input(z.object({ token: leadTokenSchema, taskKey: z.string().min(2).max(48), completed: z.boolean() })).mutation(async ({ input, ctx }) => {
       const ip = (ctx.req?.ip || "unknown").split(",")[0].trim();
       await assertRateLimit(`onboarding:${ip}`, { maxRequests: 30, windowMs: 15 * 60 * 1000 });
       const portal = await getCustomerPortal(input.token);
@@ -108,8 +109,8 @@ export const appRouter = router({
     }),
     content: publicProcedure.input(z.object({ type: contentTypeSchema.optional(), locale: z.string().min(2).max(8).default("ko") })).query(({ input }) => listContent(input.type, input.locale, true)),
     campaign: publicProcedure.input(z.object({ slug: z.string().min(3).max(80) })).query(({ input }) => getCampaign(input.slug)),
-    survey: publicProcedure.input(z.object({ token: z.string().uuid() })).query(({ input }) => getLeadSurvey(input.token)),
-    submitSurvey: publicProcedure.input(z.object({ token: z.string().uuid(), score: z.number().int().min(1).max(5), feedback: z.string().trim().max(1000).optional() })).mutation(async ({ input, ctx }) => {
+    survey: publicProcedure.input(z.object({ token: leadTokenSchema })).query(({ input }) => getLeadSurvey(input.token)),
+    submitSurvey: publicProcedure.input(z.object({ token: leadTokenSchema, score: z.number().int().min(1).max(5), feedback: z.string().trim().max(1000).optional() })).mutation(async ({ input, ctx }) => {
       const ip = (ctx.req?.ip || "unknown").split(",")[0].trim();
       await assertRateLimit(`survey:${ip}`, { maxRequests: 5, windowMs: 15 * 60 * 1000 });
       return submitLeadSurvey(input.token, input.score, input.feedback);
@@ -148,4 +149,5 @@ export const appRouter = router({
 });
 
 export type AppRouter = typeof appRouter;
+export { leadTokenSchema };
```

---

## 4. 단위 테스트 실행 결과 (`npx vitest run server/lead.token.test.ts`)

```
 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/partners-recruiting

 ✓ server/lead.token.test.ts (2 tests) 5ms

 Test Files  1 passed (1)
      Tests  2 passed (2)
   Start at  06:21:28
   Duration  1.68s (transform 122ms, setup 85ms, collect 329ms, tests 5ms, environment 1ms, prepare 586ms)
```

---

## 5. `verify` 명령 실행 결과 (`cd partners-recruiting && npm run harness`)

### 실행 명령 및 종료 코드
- **명령**: `cd partners-recruiting && npm run harness`
- **종료 코드**: `exit 1` (Gate 1~9 PASS, Gate 10 FAIL)

### 출력 원문
```
============================================================
🛡️  [PARTNERS PLATFORM] 검증 하네스 (Verification Harness)
============================================================

  ✅ PASS : 1. typecheck (7.25s)
  ✅ PASS : 2. fake-fallback (1.34s)
  ✅ PASS : 3. i18n (1.47s)
  ✅ PASS : 4. assets (1.15s)
  ✅ PASS : 5. prebuild-test (1.73s)
  ✅ PASS : 6. build (11.42s)
  ✅ PASS : 7. brand (0.92s)
  ✅ PASS : 8. test (31.54s)
  ✅ PASS : 9. line-guard (0.09s) - 200줄 초과 파일 10개 / baseline 10개 이하 준수
  ❌ FAIL : 10. audit (2.96s)
      ⚠️  high+critical 취약점 3건(high 2, critical 1)이 baseline(2건)을 초과했습니다.

------------------------------------------------------------
📊  검증 결과: 총 10개 게이트 중 9개 통과 / 1개 실패 (소요 시간: 59.87초)
------------------------------------------------------------

| # | 게이트 | 상태 | 소요 시간 | 명령/내용 |
|---|---|---|---|---|
| 1 | typecheck | ✅ PASS | 7.25s | `npm run check` |
| 2 | fake-fallback | ✅ PASS | 1.34s | `npm run check:fake-fallback` |
| 3 | i18n | ✅ PASS | 1.47s | `npm run check:i18n` |
| 4 | assets | ✅ PASS | 1.15s | `npm run check:assets` |
| 5 | prebuild-test | ✅ PASS | 1.73s | `node scripts/prebuild.test.mjs` |
| 6 | build | ✅ PASS | 11.42s | `npm run build` |
| 7 | brand | ✅ PASS | 0.92s | `npm run check:brand` |
| 8 | test | ✅ PASS | 31.54s | `vitest run` |
| 9 | line-guard | ✅ PASS | 0.09s | `client/src·server 200줄 초과 래칫` |
| 10 | audit | ❌ FAIL | 2.96s | `npm audit high+critical 래칫` |

🚨  [검증 실패] 1개 게이트에서 오류가 발생했습니다.

  - [audit] high+critical 취약점 3건(high 2, critical 1)이 baseline(2건)을 초과했습니다.
```

### 10번 게이트(audit) 실패 원인 분석
- `scripts/harness/audit-baseline.json`의 기존 baseline은 2026-09-13 기준 `totalHighCritical: 2` (high 1, critical 1)로 설정되어 있음.
- 2026-09-15 이후 npm registry에 기존 devDependency인 `vite <= 6.4.2`에 대한 신규 보안 권고(`GHSA-fx2h-pf6j-xcff`: `vite: server.fs.deny bypass on Windows alternate paths`, High)가 등록되면서 현재 high 2, critical 1 (총 3건)으로 보고됨.
- 계약 규칙상 `audit-baseline.json` 및 `package.json`은 `owns` 목록에 없으며, 임계값을 임의로 완화하거나 게이트를 수정할 수 없으므로 사실 그대로 보고함.

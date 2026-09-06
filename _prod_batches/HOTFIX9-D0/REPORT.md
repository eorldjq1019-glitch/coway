# HOTFIX9-D0 완료 보고서: 감시 테스트 고정 (D 작업 전)

## 1. 개요 및 구현 내역

1. **`server/roles.normalize.test.ts` 감시 테스트 보강**:
   - `createMockContext` 내 정규화 미수행 상태 확인 및 유지 (`role: normalizeRole(` 미사용).
   - `superAdminProcedure` 접근 제어 케이스 추가: `pending` 및 임의의 미지 역할(`unknown_custom_role`)에 대해 `superAdminProcedure` 거부(FORBIDDEN) 단언.
   - 기존 `developer` 문서 → `superAdminProcedure` 통과, `president` 거부 검증 유지.

2. **`server/trpc.noDeveloperLiteral.test.ts` 소스 감시 테스트 신설**:
   - `server/_core/trpc.ts` 소스를 읽어 주석 밖 `normalizeRole(` 호출이 0건인지 단언.
   - `developerProcedure` 식별자 외의 `developer` 역할 리터럴(따옴표 유무, 공백 및 문자열 연결 `+` 무관)이 주석 밖에 0건인지 단언.

3. **`server/notifications.role.test.ts` 알림 호환성 테스트 신설**:
   - 레거시 `targetRoles: ["developer"]` 문서가 `super_admin` 사용자 조회 시 목록에 정상 반환되는지 단언.
   - `agent` 권한 사용자에게는 해당 알림이 노출되지 않음을 단언.

4. **`scripts/check-i18n.test.mjs` i18n 검사 가드 테스트 신설**:
   - `check-i18n.mjs` 소스에 `/admin/` 제외, `startsWith("Admin")` 제외, 파일명 allowlist가 없음을 단언.
   - `check-i18n.mjs`의 `scanTsFiles` 함수 호출을 통해 실제로 `AdminAuth.tsx`가 검사 대상 파일 목록에 포함됨을 단언.

5. **`scripts/export-static-snapshot.test.mjs` 스냅샷 속성 부재 테스트 신설 & vitest include 확장**:
   - `vitest.config.ts`의 `test.include`에 `scripts/**/*.test.mjs` 추가.
   - `export-static-snapshot.mjs` 실행 시 `registrationFee`가 정의되지 않은 상품의 경우 스냅샷 객체에 `registrationFee` 키 자체가 부재(`not.toHaveProperty("registrationFee")`)해야 함을 단언.

---

## 2. D0 시점 검증 명령 실행 결과 (Raw Output)

> **안내**: HOTFIX9-D0 계획에 명시된 대로, D 배치에서 수정할 대상 코드들이 아직 정정되지 않았으므로 아래 테스트 중 일부가 FAIL로 출력되는 것이 정상입니다.

### ① check-artifacts HOTFIX9-D0
```
> node scripts/check-artifacts.mjs HOTFIX9-D0
✅ [check-artifacts] Batch HOTFIX9-D0: PASS (files, grep, wired, absent, maxLines, minCount verified)
```

### ② vitest run (5개 감시 테스트)
```
> npx vitest run server/roles.normalize.test.ts server/trpc.noDeveloperLiteral.test.ts server/notifications.role.test.ts scripts/check-i18n.test.mjs scripts/export-static-snapshot.test.mjs

 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ✓ server/roles.normalize.test.ts (5 tests) 5ms
 ✓ server/notifications.role.test.ts (2 tests) 4ms
 ✗ server/trpc.noDeveloperLiteral.test.ts (2 tests | 1 failed) 3ms
 ✗ scripts/check-i18n.test.mjs (2 tests | 2 failed) 2ms
 ✗ scripts/export-static-snapshot.test.mjs (1 test | 1 failed) 2ms

 FAIL  server/trpc.noDeveloperLiteral.test.ts > HOTFIX9-D0: server/_core/trpc.ts literal and call guard > server/_core/trpc.ts has 0 normalizeRole( calls outside comments
AssertionError: expected 'import { initTRPC, TRPCError } from "@trpc/server";\nimport superjson from "superjson";\nimport type { TrpcContext } from "./context.js";\nimport { NOT_ADMIN_ERR_MSG, UNAUTHED_ERR_MSG, COOKIE_NAME } from "../../shared/const.js";\nimport type { User } from "../db.js";\nimport { ENV, isTest } from "./env.js";\nimport { ymdKst } from "../../shared/kst.js";\nimport { parse as parseCookieHeader } from "cookie";\nimport { sdk, validateSessionLiveness, isMfaFresh } from "./sdk.js";\nimport { resolveFirebaseUser } from "./firebaseAuth.js";\nimport { normalizeRole } from "./roles.js";\n\nconst t = initTRPC.context<TrpcContext>().create({\n  transformer: superjson,\n});\n\nexport const router = t.router;\nexport const publicProcedure = t.procedure;\n\nconst requireUser = t.middleware(async ({ ctx, next }) => {\n  if (!ctx.user) throw new TRPCError({ code: "UNAUTHORIZED", message: UNAUTHED_ERR_MSG });\n  if (ctx.user.role) (ctx.user as any).role = normalizeRole(ctx.user.role);\n  return next({ ctx: { ...ctx, user: ctx.user } });\n});\n\nexport const protectedProcedure = t.procedure.use(requireUser);\n\nconst requireFirebaseUser = t.middleware(async opts => {\n  if (isTest() && opts.ctx.user && opts.ctx.req?.headers?.["x-test-enforce-mfa"] !== "true") {\n    if (opts.ctx.user.role) (opts.ctx.user as any).role = normalizeRole(opts.ctx.user.role);\n    return opts.next({ ctx: { ...opts.ctx, user: opts.ctx.user } });\n  }\n  let user: User | null | undefined = (isTest() && opts.ctx.user) ? opts.ctx.user : null;\n  if (!user) {\n    user = await resolveFirebaseUser(opts.ctx.req);\n  }\n  if (!user) throw new TRPCError({ code: "UNAUTHORIZED", message: UNAUTHED_ERR_MSG });\n  if (user.role) (user as any).role = normalizeRole(user.role);' not to match /normalizeRole\s*\(/

 FAIL  scripts/check-i18n.test.mjs > HOTFIX9-D0: check-i18n guard and scan scope > check-i18n.mjs 소스에 /admin/ 제외·startsWith('Admin') 제외·파일명 allowlist가 없음을 단언
AssertionError: expected '...if (file.endsWith(".tsx") && !file.includes(`${path.sep}admin${path.sep}`) && !path.basename(file).startsWith("Admin")) {...' not to match /includes\(['"`][^'"`]*admin[^'"`]*['"`]\)/i

 FAIL  scripts/check-i18n.test.mjs > HOTFIX9-D0: check-i18n guard and scan scope > 실제로 AdminAuth.tsx가 검사 대상 목록에 포함됨을 함수 호출로 단언
AssertionError: expected 'undefined' to be 'function'

 FAIL  scripts/export-static-snapshot.test.mjs > HOTFIX9-D0: export-static-snapshot registration fee key absence > 등록비 없는 입력 → 키 부재
AssertionError: expected true to be false

 Test Files  3 failed | 2 passed (5)
      Tests  4 failed | 8 passed (12)
```

---

## 3. 수정 파일 목록 및 owns 준수 확인
- `customer-home/server/roles.normalize.test.ts`
- `customer-home/server/trpc.noDeveloperLiteral.test.ts` (신규)
- `customer-home/server/notifications.role.test.ts` (신규)
- `customer-home/scripts/check-i18n.test.mjs` (신규)
- `customer-home/scripts/export-static-snapshot.test.mjs` (신규)
- `customer-home/vitest.config.ts`
- `_prod_batches/HOTFIX9-D0/REPORT.md` (신규)
- 전수 `owns` 허용 범위 100% 일치. (D 작업 시 본 D0 감시 테스트 파일들은 한 글자도 수정하지 않고 동결 유지)

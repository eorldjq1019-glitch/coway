---
intent: 무인증 요청이 관리자 프로시저에 도달하는지를 실제로 호출해서 검사하는 런타임 게이트를 추가한다
risk: medium
owns:
  - customer-home/scripts/harness/02-business-guard.ts
verify: cd customer-home && npm run harness
attempt: 1
prior_failure: []
open:
  - none
---

# 무인증 접근 차단 런타임 게이트

## 배경 — 기존 게이트가 인증 우회를 통과시켰다

커밋 `cb247a2` 는 관리자 인증을 클라이언트·서버 양쪽에서 제거한 채 프로덕션에 배포됐다.
그런데 `npm run harness` 는 그 상태에서 **12개 게이트 전건 PASS** 를 찍었다.
그중에는 `4-Tier Stealth RBAC 권한 매트릭스 (trpc.ts)` 라는 게이트도 있었다.

이유는 그 게이트가 **소스 텍스트 문자열 매칭만** 하기 때문이다.

```ts
const trpcContent = fs.readFileSync(trpcPath, "utf8");
const hasAgent = trpcContent.includes('export const agentProcedure')
              && trpcContent.includes('role === "agent"');
```

우회된 버전에도 `export const agentProcedure` 와 `role === "agent"` 는 그대로 있었다.
추가된 것은 `DEV_MASTER_USER` 폴백이었는데, 이 게이트는 그걸 보지 않는다.

**즉 "권한 매트릭스가 정의돼 있는가"만 묻고 "인증을 안 거치고 거기 도달할 수 있는가"는 묻지 않는다.**
게이트가 재는 대상이 지켜야 할 것과 어긋나 있었다.

## 고칠 방법 — 문자열이 아니라 실제로 호출한다

기존 문자열 게이트는 **그대로 둔다**(정의 누락은 여전히 잡아준다).
그 옆에 **런타임 게이트를 하나 추가**한다.

### 왜 `appRouter` 를 쓰지 않는가

`server/routers.ts` 의 `appRouter` 를 import 하면 19개 하위 라우터가 딸려 오면서
Firestore·Supabase 클라이언트 초기화까지 끌려온다. 하네스 자식 프로세스에서
자격증명 없이 터질 수 있고 느리다.

대신 **`trpc.ts` 가 export 하는 프로시저만 가져다 최소 프로브 라우터를 즉석에서 만든다.**
검사 대상은 어차피 미들웨어이지 라우터 내용물이 아니다.

```ts
import { router, publicProcedure, protectedProcedure, agentProcedure,
         presidentProcedure, developerProcedure } from "../../server/_core/trpc.js";

const probe = router({
  open:          publicProcedure.query(() => "ok"),
  needsUser:     protectedProcedure.query(() => "ok"),
  agentOnly:     agentProcedure.query(() => "ok"),
  presidentOnly: presidentProcedure.query(() => "ok"),
  devOnly:       developerProcedure.query(() => "ok"),
});
```

컨텍스트는 `TrpcContext` 형태 `{ req, res, user }` 이고,
`getBearerToken(req)` 이 `req.headers.authorization` 만 읽으므로 가짜 req 는 이걸로 충분하다:

```ts
const noAuthCtx = { req: { headers: {} }, res: {}, user: null } as any;
```

### 검사 항목 5가지

`probe.createCaller(ctx)` 로 호출하고 결과를 단언한다.

| # | 호출 | 컨텍스트 | 기대 |
| :-- | :-- | :-- | :-- |
| 1 | `open()` | 토큰 없음, `user: null` | **성공해야 한다** |
| 2 | `needsUser()` | 토큰 없음, `user: null` | `UNAUTHORIZED` 로 거부 |
| 3 | `agentOnly()` | 토큰 없음, `user: null` | `UNAUTHORIZED` 로 거부 |
| 4 | `presidentOnly()` | 토큰 없음, `user: null` | `UNAUTHORIZED` 로 거부 |
| 5 | `agentOnly()` | 토큰 없음, **`user: { role: "president" }` 주입** | `UNAUTHORIZED` 로 거부 |

**1번이 중요하다** — 과교정으로 공개 엔드포인트까지 막아버리는 것을 잡는다.
공개 상담 신청 폼이 죽으면 그것도 사고다.

**5번이 이번 사고의 핵심 벡터다.** `cb247a2` 는 `ctx.user ?? DEV_MASTER_USER` 로
컨텍스트에 유저를 끼워 넣어 토큰 검증을 건너뛰었다. 토큰이 없으면 컨텍스트에 무엇이 들어 있든
거부해야 한다.

거부 판정은 **에러 코드로** 하라. 메시지 문자열로 판정하지 마라 — 문구가 바뀌면 게이트가 깨진다.

```ts
catch (e: any) { if (e?.code === "UNAUTHORIZED") { /* 통과 */ } }
```

게이트 이름은 `무인증 요청 차단 (런타임 tRPC 호출)` 로 하고,
실패 시 `error` 에 **몇 번 검사가 어떤 결과였는지** 적어라. "실패"만 적으면 진단이 안 된다.

## 🔴 필수 — 깨뜨려서 검증하라

**이 게이트가 실제 우회를 잡는지 증명하지 않으면 완료가 아니다.**
오늘 하루 "게이트는 통과했는데 실제로는 틀린" 사례가 세 건 나왔다.

다행히 정확한 재현 픽스처가 git 에 있다. 커밋 `cb247a2` 가 바로 그 우회 버전이다.

```bash
# 1) 우회 버전 주입
git checkout cb247a2 -- customer-home/server/_core/trpc.ts
cd customer-home && npm run harness        # ← 새 게이트가 FAIL 해야 한다

# 2) 반드시 원복
cd .. && git checkout HEAD -- customer-home/server/_core/trpc.ts
git diff HEAD -- customer-home/server/_core/trpc.ts   # ← 출력이 비어야 한다
cd customer-home && npm run harness        # ← 전건 PASS 로 복귀
```

**1) 에서 새 게이트가 PASS 하면 게이트가 무용지물이므로 실패로 보고하라.**
**2) 의 원복을 빠뜨리면 인증 우회를 다시 심는 것이다. 반드시 확인하라.**

## 하지 말 것 — 단, 이건 해도 된다

- **하지 마라**: `server/_core/trpc.ts` 수정. 방금 복구한 보안 코드다. 게이트만 만든다.
  → **단, 읽고 import 하는 것은 당연히 해도 된다.**
- **하지 마라**: 기존 `4-Tier Stealth RBAC 권한 매트릭스` 문자열 게이트 삭제·수정.
  정의 누락은 그게 잡아준다. 두 게이트는 보완재다.
  → **단, 그 아래에 새 게이트를 추가하는 것은 해도 된다.**
- **하지 마라**: `01-static-guard.mjs`, `03-lifecycle-simulation.ts`, `harness.mjs` 수정.
- **하지 마라**: 새 npm 패키지 추가. `@trpc/server` 는 이미 있다.
- **하지 마라**: 게이트를 통과시키려고 단언을 느슨하게 만드는 것.
  → **단, 검사 5번에서 주입할 유저 객체에 `User` 타입이 요구하는 필드를 채워 넣느라
    `as any` 를 쓰는 것은 해도 된다.** 타입 만족이 목적이지 우회가 아니다.

## 완료 조건 — 전부 실제 출력을 붙일 것

1. `cd customer-home && npm run harness` → **13개 게이트 전건 PASS, Exit 0**
   (기존 12개 + 신규 1개). 새 게이트 이름이 출력에 보여야 한다.

2. **깨뜨리기 증명** — 위 "필수" 절차의 출력 3개를 그대로 붙일 것:
   - `cb247a2` 주입 후 harness 출력 (**새 게이트 FAIL 이 보여야 함**)
   - `git diff HEAD -- customer-home/server/_core/trpc.ts` (**출력 없음**)
   - 원복 후 harness 출력 (**13/13 PASS**)

3. `cd customer-home && npm run check` → tsc 0 errors

4. `git show --stat HEAD` → 변경 파일이 **`02-business-guard.ts` 하나뿐**이어야 한다.

5. **`git push` 금지.** 커밋까지만 한다. 검증 후 사람이 푸시한다.

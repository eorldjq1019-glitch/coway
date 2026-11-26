---
intent: APEXHSTS1 — 2026-11-26 실측: 루트 cowaygoodlife.kr·www 는 Vercel 도메인 설정 이동(308)이라 응답 HSTS 가 `max-age=63072000` 뿐(includeSubDomains·preload 없음) → HSTS preload 신청 불가. vercel.json redirects 는 headers 규칙보다 먼저 끝나(@vercel/routing-utils 변환 순서로 확인) HSTS 를 못 붙인다. 파트너스에 라우팅 미들웨어를 넣어 루트·www 요청만 good. 으로 308 이동 + HSTS preload 헤더를 붙인다. 다른 주소 요청은 그대로 통과.
risk: medium
manual: contract-v1
bundle: 새 파일 3개뿐인 단독 계약 — 도메인 설정 전환과 같이 배포해야 하는 보안 항목이라 다른 계약과 묶지 않는다
owns:
  - partners-recruiting/server/apexRedirect.ts
  - partners-recruiting/server/apexRedirect.test.ts
  - partners-recruiting/middleware.ts
  - PLAN.md
  - REPORT_APEXHSTS1.md
owns_source: git ls-files REPORT_APEXHSTS1.md
impact_source: grep -rln "cowaygoodlife.kr" partners-recruiting/server partners-recruiting/api partners-recruiting/shared
tests_checked: grep -rln "middleware.ts" partners-recruiting/server partners-recruiting/scripts
verify: cd partners-recruiting && npx vitest run server/apexRedirect.test.ts server/vercelConfig.test.ts && npx tsc --noEmit
attempt: 1
open:
  - none
---

# APEXHSTS1 — 루트·www 주소를 미들웨어로 good. 에 308 이동 + HSTS preload

## 할 일 (순서대로)

### 0. 먼저 한 줄로 답하라: 이 작업이 파일 편집 + CLI 만으로 가능한가 yes/no

### 1. 실패하는 시험 먼저 — 새 파일 partners-recruiting/server/apexRedirect.test.ts
아래 내용 그대로 새 파일을 만든다(BOM 없이, UTF-8):
```ts
import { describe, it, expect } from "vitest";
import { apexRedirectResponse, APEX_HSTS_VALUE } from "./apexRedirect";

describe("APEXHSTS1 apexRedirectResponse", () => {
  it("루트 주소는 good. 으로 308 이동하고 경로·쿼리를 유지하며 HSTS preload 헤더를 붙인다", () => {
    const res = apexRedirectResponse("https://cowaygoodlife.kr/apply?utm_source=x");
    expect(res?.status).toBe(308);
    expect(res?.headers.get("Location")).toBe("https://good.cowaygoodlife.kr/apply?utm_source=x");
    expect(res?.headers.get("Strict-Transport-Security")).toBe("max-age=31536000; includeSubDomains; preload");
  });

  it("www 주소도 good. 첫 화면으로 308 이동한다", () => {
    const res = apexRedirectResponse("https://www.cowaygoodlife.kr/");
    expect(res?.status).toBe(308);
    expect(res?.headers.get("Location")).toBe("https://good.cowaygoodlife.kr/");
    expect(res?.headers.get("Strict-Transport-Security")).toBe("max-age=31536000; includeSubDomains; preload");
  });

  it("good·coway·vercel 미리보기·비슷한 이름 주소는 건드리지 않는다", () => {
    expect(apexRedirectResponse("https://good.cowaygoodlife.kr/")).toBeUndefined();
    expect(apexRedirectResponse("https://coway.cowaygoodlife.kr/apply")).toBeUndefined();
    expect(apexRedirectResponse("https://eorldjq1019-glitch-coway-124d.vercel.app/")).toBeUndefined();
    expect(apexRedirectResponse("https://evilcowaygoodlife.kr/")).toBeUndefined();
  });

  it("HSTS 값은 1년·하위 주소 포함·preload 이다", () => {
    expect(APEX_HSTS_VALUE).toBe("max-age=31536000; includeSubDomains; preload");
  });
});
```

### 2. 새 파일 partners-recruiting/server/apexRedirect.ts
아래 내용 그대로 새 파일을 만든다(BOM 없이, UTF-8). node 전용 모듈(fs·path·express 등)을 import 하지 않는다 — 엣지 미들웨어에서 돈다:
```ts
// APEXHSTS1: 루트·www 주소를 good. 으로 308 이동하면서 HSTS preload 헤더를 붙인다.
// vercel.json redirects 는 headers 규칙보다 먼저 끝나 HSTS 를 붙이지 못해 미들웨어에서 처리한다.
export const APEX_REDIRECT_HOSTS: readonly string[] = ["cowaygoodlife.kr", "www.cowaygoodlife.kr"];
export const APEX_TARGET_ORIGIN = "https://good.cowaygoodlife.kr";
export const APEX_HSTS_VALUE = "max-age=31536000; includeSubDomains; preload";

export function apexRedirectResponse(requestUrl: string): Response | undefined {
  const url = new URL(requestUrl);
  if (!APEX_REDIRECT_HOSTS.includes(url.hostname)) return undefined;
  return new Response(null, {
    status: 308,
    headers: {
      Location: `${APEX_TARGET_ORIGIN}${url.pathname}${url.search}`,
      "Strict-Transport-Security": APEX_HSTS_VALUE,
    },
  });
}
```

| 입력 URL | 기대 결과 |
|---|---|
| `https://cowaygoodlife.kr/apply?utm_source=x` | 308, Location `https://good.cowaygoodlife.kr/apply?utm_source=x`, HSTS preload |
| `https://www.cowaygoodlife.kr/` | 308, Location `https://good.cowaygoodlife.kr/`, HSTS preload |
| `https://good.cowaygoodlife.kr/` | undefined(통과) |
| `https://coway.cowaygoodlife.kr/apply` | undefined(통과) |
| `https://eorldjq1019-glitch-coway-124d.vercel.app/` | undefined(통과) |
| `https://evilcowaygoodlife.kr/` | undefined(통과) |

### 3. 새 파일 partners-recruiting/middleware.ts (package.json 과 같은 폴더)
아래 내용 그대로 새 파일을 만든다(BOM 없이, UTF-8). import 경로는 확장자 없이 쓴다:
```ts
import { apexRedirectResponse } from "./server/apexRedirect";

// APEXHSTS1: Vercel 라우팅 미들웨어. 루트·www 만 응답을 돌려주고, 나머지는 undefined 로 그대로 통과한다.
export default function middleware(request: Request): Response | undefined {
  return apexRedirectResponse(request.url);
}
```

### 4. verify 를 포그라운드로 돌려 exit 0 확인 후 커밋
cmd.exe 에서 `cd partners-recruiting && npx vitest run server/apexRedirect.test.ts server/vercelConfig.test.ts && npx tsc --noEmit` 를 돌려 exit 0 을 확인한다.
`git add partners-recruiting/server/apexRedirect.ts partners-recruiting/server/apexRedirect.test.ts partners-recruiting/middleware.ts REPORT_APEXHSTS1.md`
git commit -m "APEXHSTS1: 루트·www 주소를 미들웨어로 good. 에 308 이동 + HSTS preload 헤더"

## 허용
- REPORT_APEXHSTS1.md 에 verify 결과 마지막 10줄을 적는 것.

## 금지
- partners-recruiting/vercel.json:10 의 headers 절과 partners-recruiting/api/index.ts:17 의 Express 진입점은 그대로 둔다.
- owns 밖 파일 수정 금지. 특히 partners-recruiting/vercel.json, partners-recruiting/api/index.ts, partners-recruiting/shared/routeHeads.ts, partners-recruiting/server/vercelConfig.test.ts, partners-recruiting/server/routeHeads.c4.test.ts, partners-recruiting/server/sitemap.c8.test.ts, partners-recruiting/package.json, partners-recruiting/tsconfig.json 은 건드리지 않는다.
- 위 코드 블록 글자를 바꾸지 않는다. 주소·헤더 값을 글자로 쪼개거나 정규식으로 바꾸지 않는다.
- 시험 이름 4개·단언 개수 유지. 삭제·완화(toBeDefined 등)·skip 금지. 시험 감지 분기(`process.env`·스택 검사) 금지.
- npm install·의존성 추가 금지(`@vercel/functions` 등 새 패키지 금지).
- 셸 echo 로 파일 쓰기 금지(한글 깨짐). 파일 편집 도구로 쓴다.
- 하네스·테스트를 백그라운드로 띄우고 기다리지 않는다. 포그라운드로만.

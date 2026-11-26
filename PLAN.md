---
intent: CSPGA1 — GA4 가 수집 요청을 보내는 https://analytics.google.com·https://stats.g.doubleclick.net 이 connect-src 에 없어 11-26 QA 에서 화면마다 CSP 위반 보고 2건이 쌓여 /api/csp-report 429 가 났다. 고객·파트너스 CSP 의 connect-src 에 두 주소를 더해 GA4 수집이 막히지 않고 위반 보고가 사라지게 한다.
risk: medium
manual: contract-v1
owns:
  - customer-home/shared/csp.ts
  - customer-home/vercel.json
  - customer-home/server/gtmCsp.test.ts
  - partners-recruiting/vercel.json
  - partners-recruiting/server/cspGa4.test.ts
  - PLAN.md
  - REPORT_CSPGA1.md
owns_source: git ls-files customer-home/shared/csp.ts customer-home/vercel.json customer-home/server/gtmCsp.test.ts partners-recruiting/vercel.json
impact_source: grep -rln "analytics.google.com" customer-home/shared customer-home/server customer-home/scripts customer-home/vercel.json partners-recruiting/server partners-recruiting/vercel.json
tests_checked: grep -rln "connect-src\|CSP_HEADER_VALUE" customer-home/server customer-home/scripts partners-recruiting/server
verify: cd customer-home && npx vitest run server/gtmCsp.test.ts server/csp.test.ts && node scripts/check-csp.mjs && cd ../partners-recruiting && npx vitest run server/vercelConfig.test.ts server/cspGa4.test.ts
attempt: 1
open:
  - none
---

# CSPGA1 — 고객·파트너스 CSP connect-src 에 GA4 수집 주소 두 개 추가

## 할 일 (순서대로)

### 0. 먼저 한 줄로 답하라: 이 작업이 파일 편집 + CLI 만으로 가능한가 yes/no

### 1. 실패하는 시험 먼저

1-1. customer-home/server/gtmCsp.test.ts:32 `it("GTM5: connect-src 에 GTM·GA4 수집 출처가 있다", () => {` 줄 바로 위에 아래 6줄을 넣는다(글자 그대로, 들여쓰기 공백 2칸):
```ts
  it("GTM6: connect-src 에 GA4 수집 주소 analytics.google.com·stats.g.doubleclick.net 이 있다 (CSPGA1)", () => {
    for (const src of ["https://analytics.google.com", "https://stats.g.doubleclick.net"]) {
      expect(CSP_DIRECTIVES.connectSrc).toContain(src);
      expect(directive("connect-src").split(" ")).toContain(src);
    }
  });
```

1-2. 새 파일 partners-recruiting/server/cspGa4.test.ts 를 아래 글자 그대로 만든다:
```ts
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const vercel = JSON.parse(fs.readFileSync(path.resolve(here, "../vercel.json"), "utf-8"));
const csp: string = vercel.headers?.[0]?.headers?.find((h: { key: string }) => h.key === "Content-Security-Policy")?.value ?? "";
const connectSrc = (csp.match(/connect-src\s+([^;]+)/)?.[1] ?? "").split(/\s+/);

describe("CSPGA1 파트너스 GA4 수집 주소", () => {
  it("CSPGA1: connect-src 에 analytics.google.com·stats.g.doubleclick.net 이 있다", () => {
    expect(connectSrc).toContain("https://analytics.google.com");
    expect(connectSrc).toContain("https://stats.g.doubleclick.net");
  });
});
```

이 단계에서 두 시험은 `to include 'https://analytics.google.com'` 메시지로 실패해야 한다.

### 2. customer-home/shared/csp.ts — CSP_DIRECTIVES.connectSrc 배열
customer-home/shared/csp.ts:23 `"https://*.analytics.google.com",` 줄 바로 아래에 아래 2줄을 넣는다(들여쓰기 공백 4칸, 글자 그대로):
```ts
    "https://analytics.google.com",
    "https://stats.g.doubleclick.net",
```

### 3. customer-home/shared/csp.ts — buildCspHeaderString 의 connect-src 문자열
customer-home/shared/csp.ts:39 `https://*.google-analytics.com https://*.analytics.google.com"` 를 아래로 바꾼다(글자 그대로):
```text
https://*.google-analytics.com https://*.analytics.google.com https://analytics.google.com https://stats.g.doubleclick.net"
```

### 4. customer-home/vercel.json — CSP 헤더 값
customer-home/vercel.json:41 `https://*.analytics.google.com; frame-src` 를 아래로 바꾼다(글자 그대로):
```text
https://*.analytics.google.com https://analytics.google.com https://stats.g.doubleclick.net; frame-src
```

### 5. partners-recruiting/vercel.json — CSP 헤더 값
partners-recruiting/vercel.json:36 `https://*.analytics.google.com https://www.googletagmanager.com https://www.facebook.com` 를 아래로 바꾼다(글자 그대로):
```text
https://*.analytics.google.com https://analytics.google.com https://stats.g.doubleclick.net https://www.googletagmanager.com https://www.facebook.com
```

| 확인 | 기대 결과 |
|---|---|
| customer-home/vercel.json CSP 값과 CSP_HEADER_VALUE | 글자 100% 같음(csp.test.ts:68, check-csp.mjs:25) |
| 고객 connect-src 토큰 | 기존 10개 그대로 + 끝에 2개 = 12개 |
| 파트너스 connect-src 토큰 | 기존 것 그대로 + analytics.google.com 뒤에 2개 |
| 다른 지시어(script-src·frame-src 등) | 한 글자도 안 바뀜 |

### 6. verify 를 포그라운드로 돌려 exit 0 확인 후 커밋
`git add customer-home/shared/csp.ts customer-home/vercel.json customer-home/server/gtmCsp.test.ts partners-recruiting/vercel.json partners-recruiting/server/cspGa4.test.ts`
git commit -m "CSPGA1: 고객·파트너스 CSP connect-src 에 GA4 수집 주소 analytics.google.com·stats.g.doubleclick.net 추가"

## 허용
- REPORT_CSPGA1.md 에 verify 결과 마지막 10줄을 적는 것.

## 금지
- owns 밖 파일 수정 금지(특히 customer-home/scripts/check-csp.mjs:25 드리프트 비교, customer-home/server/csp.test.ts:68 드리프트 단언, customer-home/server/_core/app.ts:89 보고 한도, partners-recruiting/server/vercelConfig.test.ts:84 GA4 시험).
- 기존 시험(customer-home/server/gtmCsp.test.ts GTM1~GTM5, customer-home/server/csp.test.ts 전체, partners-recruiting/server/vercelConfig.test.ts 전체) 삭제·완화·skip 금지. 시험 이름·단언 개수 유지.
- connect-src 에 위 두 주소 말고 다른 출처 추가 금지, 와일드카드(`https://*`·`*`) 추가 금지, 'unsafe-inline'·'unsafe-eval' 추가 금지, 기존 출처 삭제 금지.
- CSP 를 Report-Only 로 바꾸거나 report-uri 를 지우는 것 금지.
- 시험 감지 분기(process.env·스택 검사) 금지. BOM 없이 저장, 한글은 파일 편집 도구로(셸 echo 금지). 하네스·시험은 포그라운드로만.

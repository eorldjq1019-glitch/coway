---
intent: COOPHDR1 — 2026-11-26 실측: 코웨이 고객(coway.)·파트너스(good.) 응답에 Cross-Origin-Opener-Policy 헤더가 없다(외부 보안 평가 지적, 코빌 홈은 93c2819 로 이미 넣음). 두 앱 vercel.json 전 경로 헤더에 `Cross-Origin-Opener-Policy: same-origin` 을 넣는다. 두 앱에 외부 팝업 로그인이 없고(grep signInWithPopup 0건) window.open 은 같은 사이트 주소·about:blank 만이라 깨지지 않는다.
risk: medium
manual: contract-v1
owns:
  - customer-home/vercel.json
  - partners-recruiting/vercel.json
  - customer-home/server/coopHeader.test.ts
  - partners-recruiting/server/coopHeader.test.ts
  - PLAN.md
  - REPORT_COOPHDR1.md
owns_source: git ls-files customer-home/vercel.json partners-recruiting/vercel.json
impact_source: grep -rln "X-Frame-Options" customer-home/vercel.json partners-recruiting/vercel.json
tests_checked: grep -rln "X-Frame-Options" customer-home/server partners-recruiting/server
verify: cd customer-home && npx vitest run server/coopHeader.test.ts server/vercelConfig.test.ts server/csp.test.ts && cd ../partners-recruiting && npx vitest run server/coopHeader.test.ts server/vercelConfig.test.ts server/cspGa4.test.ts
attempt: 1
open:
  - none
---

# COOPHDR1 — 코웨이 두 앱에 COOP same-origin 헤더

## 할 일 (순서대로)

### 0. 먼저 한 줄로 답하라: 이 작업이 파일 편집 + CLI 만으로 가능한가 yes/no

### 1. 실패하는 시험 먼저 — 새 파일 두 개
새 파일 customer-home/server/coopHeader.test.ts 와 partners-recruiting/server/coopHeader.test.ts 를 아래 내용 그대로 만든다(두 파일 내용 같음, BOM 없이, UTF-8):
```ts
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const vercelConfigPath = path.join(path.resolve(__dirname, ".."), "vercel.json");

describe("COOPHDR1 vercel.json COOP 헤더", () => {
  it("전 경로 헤더에 Cross-Origin-Opener-Policy same-origin 이 정확히 1개 있다", () => {
    const config = JSON.parse(fs.readFileSync(vercelConfigPath, "utf-8"));
    const allPaths = config.headers.find((h: { source: string }) => h.source === "/(.*)");
    const coop = allPaths.headers.filter((h: { key: string }) => h.key === "Cross-Origin-Opener-Policy");
    expect(coop).toHaveLength(1);
    expect(coop[0].value).toBe("same-origin");
  });
});
```

### 2. customer-home/vercel.json:28 전 경로 헤더 — X-Frame-Options 바로 뒤에 COOP 추가
지금의
```json
          "key": "X-Frame-Options",
          "value": "DENY"
        },
```
를 아래로 바꾼다(글자 그대로, 들여쓰기 유지):
```json
          "key": "X-Frame-Options",
          "value": "DENY"
        },
        {
          "key": "Cross-Origin-Opener-Policy",
          "value": "same-origin"
        },
```

### 3. partners-recruiting/vercel.json:23 전 경로 헤더 — 2번과 똑같이
지금 글자와 바꿀 글자는 2번과 같다. 이 파일에서 `"key": "X-Frame-Options",` 는 한 번만 나온다.

| 파일 | 기대 결과 |
|---|---|
| customer-home/vercel.json | source `/(.*)` 헤더에 COOP same-origin 1개, 나머지 헤더·순서 그대로 |
| partners-recruiting/vercel.json | source `/(.*)` 헤더에 COOP same-origin 1개, 나머지 헤더·순서 그대로 |
| 다른 source 묶음 헤더 | 바뀌지 않음 |

### 4. verify 를 포그라운드로 돌려 exit 0 확인 후 커밋
cmd.exe 에서 verify 명령을 돌려 exit 0 을 확인한다.
`git add customer-home/vercel.json partners-recruiting/vercel.json customer-home/server/coopHeader.test.ts partners-recruiting/server/coopHeader.test.ts REPORT_COOPHDR1.md`
git commit -m "COOPHDR1: 코웨이 고객·파트너스 vercel.json 에 Cross-Origin-Opener-Policy same-origin"

## 허용
- REPORT_COOPHDR1.md 에 verify 결과 마지막 10줄을 적는 것.

## 금지
- customer-home/vercel.json:17 과 partners-recruiting/vercel.json:12 의 source `/(.*)` 헤더 묶음 밖(다른 source 묶음, rewrites, functions)은 건드리지 않는다.
- 기존 헤더(Strict-Transport-Security·Content-Security-Policy 등) 값·순서 변경 금지. JSON 들여쓰기(공백 2칸 단위) 유지.
- owns 밖 파일 수정 금지. 특히 customer-home/server/_core/app.ts, customer-home/server/vercelConfig.test.ts, partners-recruiting/server/vercelConfig.test.ts(199줄, 200줄 래칫), partners-recruiting/middleware.ts, partners-recruiting/server/apexRedirect.ts 는 건드리지 않는다.
- 시험 이름·단언 개수 유지, 삭제·완화·skip 금지. 시험 감지 분기 금지.
- Cross-Origin-Embedder-Policy·Cross-Origin-Resource-Policy 같은 다른 헤더 추가 금지.
- npm install 금지. 셸 echo 로 파일 쓰기 금지. 하네스·테스트는 포그라운드로만.

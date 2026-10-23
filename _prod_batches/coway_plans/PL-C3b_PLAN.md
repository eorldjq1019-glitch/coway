---
intent: PL-C3b — PL-C3 레인(plc3, 0cb72ac) 클로드 검수에서 전체 시험 실패 3건. ① 고객·세컨드잡 bodyLimit.test.ts 가 앱을 만든 **뒤에** `/test-body-limit` 라우트를 붙이는데, C3 가 앱 끝에 404 처리기를 달아 그 라우트에 닿기 전에 404 가 난다(expected 404 to be 200). ② 세컨드잡 notFound.c3.test.ts "존재하는 서버 경로 GET /api/health → 200" 이 실제 DS 건강 검사(Firestore 접속)를 불러 20초 시간 초과. 운영 코드(404 처리기 위치)는 맞다 — 시험만 고친다. **prelaunch 브랜치 전용(plc3 레인 위에서 이어서).**
risk: low
owns:
  - customer-home/server/bodyLimit.test.ts
  - partners-recruiting/server/bodyLimit.test.ts
  - partners-recruiting/server/notFound.c3.test.ts
  - _prod_batches/REPORT_PL-C3b.md
owns_source: 클로드 확인(plc3 0cb72ac, 전체 vitest) — customer-home/server/bodyLimit.test.ts:7 `const { app } = createApp();` 다음 :8 `app.post("/test-body-limit", …)` / customer-home/server/_core/app.ts:172-173 `app.use(apiNotFoundHandler); app.use(notFoundHandler);`(C3 추가, 그 뒤 jsonErrorHandler) / partners-recruiting/server/bodyLimit.test.ts:3 `import app from "../api/index.js"` 후 :7 `app.post("/test-body-limit", …)` / partners-recruiting/api/index.ts:53-54 `app.use(partnersApiNotFoundHandler); app.use(partnersNotFoundHandler);` / partners-recruiting/server/notFound.c3.test.ts:71 "존재하는 서버 경로 GET /api/health -> 200" — api/index.ts:51 `app.get("/api/health", buildDsHealthHandler())`(server/ds/health.js). express ^4.21.2(`app._router.stack`).
verify: cd partners-recruiting && npm run check && npm run harness && npm test && npm run build && cd ../customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 2
prior_failure:
  - C3 레인이 새 시험 파일만 돌려 '통과'라 했지만 전체 vitest 에서 기존 bodyLimit 시험 2개와 새 health 시험 1개가 실패했다 — 이번엔 verify 의 전체 하네스를 끝까지 돌려 원문을 REPORT 에 붙여라
open:
  - none
---

# PL-C3b — C3 이후 깨진 시험 3건

owns 밖 수정 금지(특히 운영 코드 app.ts·api/index.ts·notFoundHtml.ts·vercel.json 은 건드리지 마라), push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. 하네스는 **포그라운드로** 끝까지 돌린다(이번엔 관리자 QA 레인이 돌지 않는다). 커밋 항목별 `fix(coway): PL-C3b-<번호> …` + REPORT(verify 출력 원문 끝 40줄 — 두 하네스의 '검증 결과' 줄 포함).

## 할 일
1. **두 bodyLimit.test.ts**: 시험 라우트를 붙인 직후, 그 라우트 레이어를 404 처리기 앞으로 옮긴다 — `const stack = (app as any)._router.stack; const layer = stack.pop(); const idx = stack.findIndex((l: any) => l.name === "<404 처리기 함수 이름>"); stack.splice(idx, 0, layer);` (고객은 `apiNotFoundHandler`, 세컨드잡은 `partnersApiNotFoundHandler` — 실제 export 함수 이름을 notFoundHtml.ts 에서 확인해 쓴다). `idx === -1` 이면 시험이 실패하도록 `expect(idx).toBeGreaterThan(-1)` 을 먼저 단언. 기존 단언(500KB → 200·size, 큰 요청 → 413)은 그대로 둔다.
2. **세컨드잡 notFound.c3.test.ts**: 파일 맨 위에 `vi.mock("../server/ds/health.js", () => ({ buildDsHealthHandler: () => (_req: any, res: any) => res.json({ status: "ok" }) }))` 를 넣어(경로는 api/index.ts 의 import 와 같은 모듈로) /api/health 가 즉시 200 을 돌려주게 한다. 단언(200)은 그대로.
3. verify 를 끝까지 돌리고 **두 하네스 모두 실패 0** 을 확인. 다른 실패가 나오면 고치지 말고 REPORT 에 원문을 적고 멈춰라.

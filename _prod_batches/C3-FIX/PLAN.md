---
intent: C3가 만든 파트너스 `/api/csp-report` 라우트가 프로덕션에서 여전히 404 — `server/_core/app.ts`의 `createApp()`에 라우트를 넣고 테스트했지만 Vercel 진입점 `api/index.ts`는 그 함수를 쓰지 않는다(별도 express 앱). 테스트는 통과했으나 실제 서버에 연결되지 않은 죽은 코드
risk: low
owns:
  - partners-recruiting/api/index.ts
  - partners-recruiting/server/_core/app.ts
  - partners-recruiting/server/cspReport.test.ts
  - _prod_batches/C3-FIX/**
verify: cd partners-recruiting && npm run check && npm test && npm run build && node -e "const s=require('fs').readFileSync('api/index.ts','utf8'); if(!/csp-report|registerCspReport|createApp/.test(s)) { console.error('api/index.ts not wired'); process.exit(1) } console.log('wired')"
attempt: 1
prior_failure:
  - C3: 라우트를 새 `createApp()`에만 등록하고 진입점에 연결하지 않았다. 새 라우트는 반드시 실제 진입점(`api/index.ts`)에서 호출되는 경로에 있어야 하며, 테스트는 진입점 앱을 import해 검증한다
open:
  - none
---
# C3-FIX — csp-report 라우트를 실제 진입점에 연결
1. `server/_core/app.ts`의 CSP 리포트 라우트를 `registerCspReport(app: Express)` 함수로 바꾸고(또는 유지하되), **`api/index.ts`의 실제 `app`에 `registerCspReport(app)`를 tRPC 미들웨어보다 앞에서 호출**한다. `express.json`은 이미 1mb로 전역 적용돼 있으므로 라우트 전용 파서는 `application/csp-report`·`application/reports+json` 타입만 추가.
2. `cspReport.test.ts`는 `api/index.ts`의 default export(실제 앱)를 import해 `POST /api/csp-report` 204를 검증하도록 바꾼다(별도 createApp 검증만 남기지 말 것).
3. 커밋 1개 `C3-FIX: csp-report 라우트를 Vercel 진입점(api/index.ts)에 연결`. REPORT에 verify 출력 원문.
규칙: 재해석 금지. push 금지. 세컨드브레인 접근 금지. 대화형 명령 금지. 검증은 포그라운드로 실행.

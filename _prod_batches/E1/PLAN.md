---
intent: 사장님 요청(2026-09-08) "환경변수가 너무 많다 — 필수/선택 분류표". 두 앱의 env 변수를 한 문서에 필수·선택·레거시로 분류하고, 코드에서 쓰는 변수가 문서에 빠지면 하네스가 실패하게 한다(문서만 쓰면 다음 달에 어긋난다)
risk: low
owns:
  - docs/ENV_VARIABLES.md
  - customer-home/scripts/check-env-doc.mjs
  - customer-home/scripts/check-env-doc.test.mjs
  - customer-home/scripts/harness.mjs
  - customer-home/.env.example
  - partners-recruiting/.env.example
  - _prod_batches/E1/**
verify: cd customer-home && node --import=../_prod_batches/E1/patch-artifacts.mjs scripts/check-artifacts.mjs E1 && node scripts/check-env-doc.mjs && npx vitest run scripts/check-env-doc.test.mjs && npm run harness
attempt: 1
prior_failure:
  - none
open:
  - none
---
# E1 — 환경변수 분류표 + 문서 정합 게이트

## 공통 규칙
재해석 금지. 미커밋 변경 원복 금지. push 금지. 세컨드브레인 접근 금지. **`.env.local`은 읽지도 인용하지도 말 것 — 값은 어떤 파일에도 적지 않는다(이름만).** 코드(server/client/api) 수정 금지. 검증 포그라운드. 커밋 1개 `E1: 환경변수 분류표(필수/선택/레거시) + check-env-doc 게이트`. REPORT는 명령 출력 원문.

## 사실(클로드 확인)
- `process.env.X` 사용 고유 키: customer-home 40개, partners-recruiting 18개. `import.meta.env.VITE_*` 고유 15개. `.env.example`: customer-home 40줄, partners 2줄(부족).
- G1b(`_prod_batches/G1b-env-optional`)에서 customer-home 서버 필수를 JWT·서비스계정으로 줄이고 R2·Upstash·OAuth는 선택(기동 경고 + 헬스체크 표시)으로 낮췄다 — `server/_core/env.ts`. 분류는 이 코드의 실제 판정과 일치해야 한다(문서가 코드와 다르면 코드가 맞다).
- Sentry는 자체 오류 수집(C5)으로 대체됐다 → `SENTRY_DSN`류는 레거시.

## 할 일
1. `docs/ENV_VARIABLES.md`(코웨이 루트 `docs/`, 한글): 표 열 = 변수명 · 앱(customer/partners/공통) · 분류(**필수**/선택/레거시) · 용도 한 줄 · 없을 때 동작(503/경고/기능 비활성) · 근거 file:line. 분류 기준: 필수 = 없으면 기동 실패 또는 API 전체 503(`env.ts`가 throw하는 것), 선택 = 기능 단위 비활성·경고, 레거시 = 코드에서 읽지만 대체된 기능(Sentry, OAuth 서버 등). 상단에 3줄 요약(필수 N개 / 선택 N개 / 레거시 N개, 앱별). Vercel에 실제로 넣어야 하는 최소 목록을 별도 절로.
2. `.env.example` 두 파일을 문서와 같은 키 집합으로 정리(값은 빈 문자열 또는 `<설명>` 플레이스홀더, 실제 값 금지). 분류를 주석으로.
3. 게이트 `customer-home/scripts/check-env-doc.mjs`: 두 앱의 `server/**`, `api/**`, `shared/**`, `client/src/**`(테스트·`node_modules`·`dist` 제외)에서 `process.env.X`·`import.meta.env.X` 키를 정규식으로 수집 → `docs/ENV_VARIABLES.md` 표에 없는 키가 있으면 목록 출력 후 exit 1, 문서에만 있고 코드에 없는 키도 exit 1(유령 변수). `NODE_ENV`·`VERCEL*`·`CI`는 플랫폼 제공으로 허용 목록. 하네스 1계층에 등록(26번째 게이트, `check-null-money` 옆 패턴 그대로). 깨뜨려 확인: 문서에서 키 하나 지우고 FAIL 출력 후 되돌림(REPORT에 원문).
4. 테스트 `check-env-doc.test.mjs`: 수집 함수에 샘플 소스 문자열 → 키 추출 3케이스(process.env 점 표기, 대괄호 문자열, import.meta.env), 허용 목록 제외.
5. 허용: `harness.mjs` import 1줄 + gates 배열 1항목 추가만. 다른 게이트 수정 금지.

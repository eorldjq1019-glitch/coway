---
intent: PL-INT1 — 1·2차 물결 통합 보정. 레인들이 owns 경계를 지키느라 남긴 공용 원장·게이트 FAIL 을 한 번에 닫는다 — 관리자 도움말 원장(sourceHash·reviewedAt), 파트너스 하네스 line-guard(200줄 초과 시험 2개)·audit(vite high 1건, main 에도 있던 위반).
risk: low
owns:
  - customer-home/client/src/lib/adminHelp/screens/**
  - partners-recruiting/server/publicMappers.test.ts
  - partners-recruiting/server/publicMappers.campaign.test.ts
  - partners-recruiting/server/publicMappers.content.test.ts
  - partners-recruiting/server/assignPool.test.ts
  - partners-recruiting/server/assignPool.extra.test.ts
  - partners-recruiting/package.json
  - partners-recruiting/package-lock.json
  - _prod_batches/REPORT_PL-INT1.md
owns_source: 클로드 확인 — main 48cba58(+ 이 계약 디스패치 직전 main) 에서 customer-home `HARNESS_SKIP_FACTS=1 npm run harness` 가 check-admin-help 만 FAIL(/inbox ← AdminInbox.tsx, /pricing-rules ← AdminPricingRules.tsx; 이후 합류하는 배치가 바꾼 화면이 더 있을 수 있다 — 하네스가 보고하는 목록 전부가 대상), 원장 파일은 client/src/lib/adminHelp/screens/*.ts(today.ts·operations.ts 등). 파트너스 `npm run harness` 는 main 에서 line-guard(server/assignPool.test.ts 260줄 — 원래 위반, server/publicMappers.test.ts 297줄 — PL-W1A 가 만든 파일)·audit(vite 7.3.6 high, 범위 7.0.0-7.3.6, 같은 메이저에 수정판 있음) FAIL. 레인에서 `npm run harness` 출력으로 재확인.
verify_note: 이 계약은 게이트 FAIL 을 닫는 것이 목적이다. HARNESS_SKIP_FACTS=1 은 레인 실주행 결과 의존 게이트만 건너뛰는 확립된 레인 모드.
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness && cd ../partners-recruiting && npm run check && npm run harness && npm test && npm run build
attempt: 1
open:
  - none
---

# PL-INT1 — 통합 보정

## 공통 규칙
1. 재해석 금지. owns 밖 수정 금지. 미커밋 변경 원복 금지, push 금지, 금고 접근 금지, BOM 금지.
2. **명령 실행**: 시작 전 기준선 하네스를 돌리지 마라(목록은 이 계약에 있다). 모든 명령은 동기로 끝까지 기다린다 — 백그라운드로 넘어가면 command_status 로 끝날 때까지 확인. "기다리는 중"으로 끝내기 금지.
3. **node_modules 를 바꾸는 `npm install` 금지**(레인 node_modules 는 공용 정션 — 바꾸면 main 이 깨진다). 의존성은 `--package-lock-only` 로 잠금 파일만.
4. 커밋은 항목 1~3 각각 독립(`chore(coway): PL-INT1-<번호> …`), 마지막 REPORT(verify 출력 원문 끝 30줄·항목별 판정).

## 할 일
1. **관리자 도움말 원장**: `cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness` 의 check-admin-help 가 '도움말 낡음' 으로 보고하는 화면마다 — ① 바뀐 화면 파일의 git diff 를 읽고 그 화면 도움말 문구(같은 원장 파일 항목)가 새 동작과 어긋나면 문구를 고친다(예: 상담 목록의 '더 보기'·상한 안내, 가격 규칙 화면의 조회 실패 시 저장 비활성, 홈 에디터 충돌 안내·점검 실패) — 어긋나지 않으면 문구는 그대로 ② `node scripts/admin-help-hash.mjs <경로>` 출력값으로 sourceHash, reviewedAt 은 오늘 KST 날짜. REPORT 에 화면별 '문구 변경 여부 + 이유' 표.
2. **파트너스 line-guard**: `server/publicMappers.test.ts`(297줄)를 campaign·content 단위로 `publicMappers.campaign.test.ts`·`publicMappers.content.test.ts` 등으로 나눠 각 200줄 이하, `server/assignPool.test.ts`(260줄)를 `assignPool.extra.test.ts` 로 나눠 각 200줄 이하. **시험 케이스·expect 를 지우거나 합치지 마라** — 옮기기만(REPORT 에 분리 전후 `it(` 개수와 expect 개수가 같음을 출력으로).
3. **파트너스 audit**: `cd partners-recruiting && npm install vite@7 --save-dev --package-lock-only`(package.json 범위가 바뀌면 그대로 커밋) → `npm audit --omit=optional` 에서 high+critical 0 확인 출력을 REPORT 에. 메이저 업그레이드 금지(7.x 안에서).

## 절대 하지 마라 / 해도 되는 것
- 하지 마라: 화면·서버 코드 수정, 시험 내용 수정(분리 이동만), node_modules 를 바꾸는 설치, 래칫 baseline 파일 수정으로 게이트 통과시키기, push.
- 해도 된다: 도움말 문구 수정, 시험 파일 분리, 잠금 파일 갱신.

---
intent: PL-B7a — 파트너스가 고객앱(customer-home) 소스를 런타임에 직접 import 하는 의존(서버 코드 4건)을 끊는다(하네스의 고객앱 스크립트 실행은 별도 계약). 파트너스 단독 배포·빌드가 고객앱 폴더에 묶여 있어 한쪽 변경이 다른 쪽을 조용히 깨기 때문. 방식은 DS 복사본 쌍과 같은 '바이트 동일 복사 + 양쪽 동일성 검사'.
risk: medium
owns:
  - partners-recruiting/shared/consultationCore.ts
  - partners-recruiting/shared/tokenHash.ts
  - partners-recruiting/shared/phoneHash.ts
  - partners-recruiting/shared/stripUndefined.ts
  - partners-recruiting/shared/phoneNormalize.ts
  - partners-recruiting/shared/sharedCopyParity.test.ts
  - partners-recruiting/server/db/core.ts
  - partners-recruiting/server/db/operationsSurveys.ts
  - partners-recruiting/server/leadFlow.idempotent.test.ts
  - partners-recruiting/server/leadFlow.parity.test.ts
  - partners-recruiting/server/publicMappers*.test.ts
  - partners-recruiting/server/tokenAtRest.test.ts
  - partners-recruiting/server/tokenAtRest.reRequest.test.ts
  - customer-home/scripts/harness/ds/shared-copy-parity.gate.mjs
  - customer-home/scripts/harness/ds/shared-copy-parity.gate.test.mjs
  - _prod_batches/REPORT_PL-B7a.md
owns_source: 클로드 확인(main 6074b9f, PL-INT1 합류 후) — 런타임 import 4건: partners-recruiting/server/db/core.ts:7(../../../customer-home/shared/consultationCore.js)·:10(tokenHash.js)·:11(phoneHash.js), server/db/operationsSurveys.ts:7(tokenHash.js) / consultationCore.ts 의존: ./collections.js(CONSULTATIONS·CONSULTATION_ACTIVITIES — partners-recruiting/shared/collections.ts:1·10 에 같은 이름 존재), ./stripUndefined.js, ./tokenHash.js(동적), ../server/_core/firestore.js(동적, options.firestore 없을 때만 — partners core.ts:124 는 firestore 를 넘김, partners-recruiting/server/_core/firestore.ts:32 도 `export const firestore`) / phoneHash.ts → ./phoneNormalize.js / 시험이 customer-home 경로를 목·import: leadFlow.idempotent.test.ts:99, leadFlow.parity.test.ts:97·100, publicMappers*.test.ts(분리 후 파일들, 원래 :125), tokenAtRest.reRequest.test.ts:118, tokenAtRest.test.ts:118·123 / package.json:17-18 check:fake-fallback·check:i18n 이 ../customer-home/scripts 실행, scripts/harness.mjs:69 게이트 11 이 ../customer-home/scripts/check-node-engines.mjs 실행 — 이 스크립트들은 `path.resolve(__dirname, "..")` 를 기준 폴더로 써서 **지금은 파트너스가 아니라 고객앱을 검사하고 있다**(check-fake-fallback.mjs:7, check-i18n.mjs:7) / 기존 쌍 장치 customer-home/scripts/harness/ds/copy-parity.gate.mjs(server/ds 고정, ds-gates.mjs:20 가 *.gate.mjs 자동 로드) 와 partners-recruiting/server/ds/copyParity.test.ts. 남겨 두는 교차 참조(이 계약 범위 밖): leadFlow.parity.test.ts:100 의 customer-home listPartnerLeads import(두 앱 정합 시험이라 의도된 것), shared/categoryLabels.test.ts·collections.parity.test.ts(내용 비교 시험), scripts/copy-shared.mjs(대체 커밋본 있음).
verify: cd partners-recruiting && npm run check && npm run harness && npm test && npm run build && cd ../customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-B7a — 파트너스 ↔ 고객앱 의존 분리

## 공통 규칙
1. 재해석 금지. owns 밖 수정 금지. 미커밋 변경 원복 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지.
2. **명령 실행**: 시작 전 기준선 하네스를 돌리지 마라. 모든 명령은 동기로 끝까지 기다린다 — 백그라운드로 넘어가면 command_status 로 끝날 때까지 확인. "기다리는 중"으로 끝내기 금지.
3. 커밋은 항목별(`chore(coway): PL-B7a-<번호> …`), 마지막 REPORT(verify 출력 원문 끝 30줄·항목별 판정).
4. **customer-home/shared/*.ts 원본은 한 글자도 고치지 마라**(첫 줄 주석 추가도 금지). 복사는 `cp` 로 바이트 그대로.
5. 시험을 속이지 마라: expect 삭제 금지, 목 경로만 바꾼다.

## 할 일
1. **복사본 5개**: `customer-home/shared/{consultationCore,tokenHash,phoneHash,stripUndefined,phoneNormalize}.ts` 를 `partners-recruiting/shared/` 로 `cp`. `cmp` 로 5개 모두 동일 출력. 파트너스 collections.ts 에 consultationCore 가 쓰는 두 상수가 있어 수정 없이 컴파일돼야 한다 — 안 되면 고치지 말고 오류 원문을 적고 멈춰라.
2. **import 교체**: core.ts:7·10·11 → `../../shared/consultationCore.js`·`../../shared/tokenHash.js`·`../../shared/phoneHash.js`, operationsSurveys.ts:7 → `../../shared/tokenHash.js`. 두 파일의 다른 줄은 바꾸지 마라.
3. **시험 목 경로**: owns 의 시험에서 `vi.mock("../../customer-home/server/_core/firestore.js", …)` 는 복사본이 실제로 부르는 경로(`./_core/firestore.js` — 이미 같은 목이 있으면 중복 제거만)로, `../../customer-home/shared/tokenHash.js` import 는 `../shared/tokenHash.js` 로. **예외: leadFlow.parity.test.ts 는 손대지 마라** — :100 의 customer-home listPartnerLeads 가 customer-home 의 실제 Firestore 모듈을 부르므로 :97 의 customer-home firestore 목이 그대로 필요하다(두 앱 정합 시험). 이 파일에는 복사본 경로 목을 **추가만** 할 수 있다(지우기 금지). 바꾼 뒤 각 파일의 `it(`·`expect(` 개수가 전후 같음을 출력.
4. **동일성 검사 양쪽**: (a) 새 `partners-recruiting/shared/sharedCopyParity.test.ts` — 5개 파일을 `../../customer-home/shared/<이름>` 과 바이트 비교(Buffer.equals), 하나라도 다르면 실패 메시지에 파일명 (b) 새 `customer-home/scripts/harness/ds/shared-copy-parity.gate.mjs` — copy-parity.gate.mjs 와 같은 export 모양(name·PAIRS·run(baseDir)), 비교 폴더는 `customer-home/shared` ↔ `../partners-recruiting/shared`, **첫 줄 주석 검사 없음**, 파일 존재·바이트 동일만 (c) `shared-copy-parity.gate.test.mjs` — copy-parity.gate.test.mjs 방식으로 PAIRS 5개 고정 단언 + 임시 폴더에 한 바이트 다른 사본을 만들어 run 이 pass:false 를 내는지(깨뜨려서 확인). customer-home 하네스 출력에 새 게이트 이름이 PASS 로 찍힌 줄을 REPORT 에.
5. (범위 밖 — 하지 마라) 하네스가 `../customer-home/scripts/*` 를 실행하는 부분(package.json:17-18, harness.mjs:69)은 그대로 둔다. 그 스크립트들은 customer-home 기준 경로를 가정해 그대로 복사하면 검사 대상 0개로 통과하는 fail-open 이 된다(check-fake-fallback.mjs:39) — 별도 계약에서 다룬다.
6. 비시험 런타임 import 검사: `grep -rnE "from ['\"][^'\"]*customer-home|import\([^)]*customer-home" partners-recruiting/server partners-recruiting/api --include=*.ts | grep -v "\.test\.ts"` 결과가 **0줄**이어야 한다(출력 원문을 REPORT 에).

## 하지 마라 / 해도 된다
- 하지 마라: customer-home/shared 원본 수정, 기존 copy-parity.gate.mjs·copyParity.test.ts 수정, 복사본 내용 수정, 동의 버전·재신청 병합·알림 역할(PL-B7b), CI 워크플로 수정.
- 해도 된다: 새 파일 생성, 목 경로 교체(leadFlow.parity.test.ts 는 추가만).

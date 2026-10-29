---
intent: PL-DS4R — 사장님 10-29 승인("추천대로" 4번) "DS4 제어 레코드 만들기, 주 저장소 = Firestore". 운영 health 가 `ds_control_missing` 경고를 계속 낸다(server/ds/boot.ts:25). 제어 레코드 `_ds/control`(Firestore) 한 건을 만드는 **스크립트만** 이 계약에서 만든다(운영 실행은 클로드 검수 뒤 별도 계약). 동작은 바뀌지 않는다 — 펜스를 호출하는 쓰기 코드가 아직 없다(DS4_PLAN intent).
risk: medium
owns:
  - customer-home/scripts/ds/seed-control.mjs
  - customer-home/scripts/ds/seed-control.test.mjs
  - _prod_batches/REPORT_PL-DS4R.md
owns_source: 클로드 확인(main db2a4e6) — 제어 레코드 경로 server/ds/protocol.ts:9 `DS_CONTROL_PATH = "_ds/control"`, :3 `DS_PROTOCOL = 1`. 형식·검증 server/ds/control.ts `parseControl`(:54, 필드 n·primary·open·frozenAtUs·protocol·rehearsal·switching·rehearsalUsed). PG 쪽 기본값 server/_core/db/meta.sql:9 `('control', '{"n": 1, "primary": "firestore", "open": true, "frozenAtUs": null, "protocol": 1, "rehearsal": null, "switching": false}')`. 읽기 배선 server/ds/wiring.ts(Firestore `firestore.doc(DS_CONTROL_PATH).get()`, PG `SELECT value FROM fs.meta WHERE key = 'control'`). 운영 스크립트 인자 관례 scripts/replay-degraded-leads.mjs:7-38(`--project` 필수, `--apply` 없으면 미리보기, 운영 apply 는 `--allow-prod` 필수, `node --env-file=.env --env-file=.env.local --import tsx`). 프로젝트 상수 scripts/ds/lib/project.mjs. 하네스가 새 scripts/*.mjs 를 잡는 게이트가 있으면(셔뱅 금지 — 메모리 shebang-crlf) 그 규칙을 따른다.
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 2
prior_failure:
  - 1차는 replay-degraded-leads.mjs 관례를 따라 `--project` 인자를 만들었는데, scripts/ds/** 는 하네스 게이트 ds-project-pinned(scripts/harness/ds/project-pinned.gate.mjs:57-60)가 `--project` 파싱·참조를 금지한다 — 계약이 scripts/ds 전용 규칙을 확인하지 않았다. 또 커밋 전에 20분 넘게 멈췄다
open:
  - none
---

# PL-DS4R — 제어 레코드 생성 스크립트(Firestore 주)

## 2차 이어서 하기 (먼저 읽어라)
작업 트리에 1차 산출물 `scripts/ds/seed-control.mjs`(187줄)·`seed-control.test.mjs`(6개 통과)가 미커밋으로 있다. 되돌리지 말고 고친다. 클로드가 레인에서 돌린 하네스는 60/63 — 실패 3개 중 2개(ds-project-pinned, 그리고 vitest 안의 같은 게이트 시험 "실제 저장소 scripts/ds/** 검증 PASS")가 이 파일 때문, 나머지 audit(re2js)은 main 에서 PL-DEP4 가 따로 고친다.
1. `seed-control.mjs` 에서 `--project` 를 **완전히 없앤다** — 인자 파싱, USAGE·위 주석의 `--project <…>` 줄과 예시까지. 프로젝트는 `scripts/ds/lib/project.mjs` 의 `assertProdProject({ env: process.env })` 로 고정한다(census.mjs:24 와 같은 방식). `main()` 에서 Firestore 를 import 하기 **전에** 미리보기·apply 모두 이 함수를 호출하고, 던지면 메시지를 출력하고 `err.exitCode ?? 2` 로 종료. 출력 첫 줄의 프로젝트 표시는 `DS_PROD_PROJECT_ID` 를 쓴다.
2. 인자는 `--apply`·`--allow-prod`·`-h/--help` 만. `--apply` 는 `--allow-prod` 없으면 exit 2(그대로). 알 수 없는 인자 exit 2(그대로).
3. `main()` 끝에서 성공·실패 모두 `process.exit(result.exitCode)` 로 끝낸다(PG 풀이 열려 프로세스가 안 끝나는 것 방지).
4. 시험에 (g) 하나 추가: 파일 원문에 `--project` 문자열이 없다(readFileSync 로 확인). 기존 (a)~(f) 는 바꾸지 마라.
5. `npx vitest run scripts/ds/seed-control.test.mjs scripts/harness/ds/project-pinned.gate.test.mjs` 통과 → verify 실행. verify 의 audit(re2js) 실패 **하나만** 남으면 그건 PL-DEP4 몫이니 커밋해도 된다(REPORT 에 원문). 그 외 실패가 있으면 멈추고 보고.

이 레인에서 실행. owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지, 모든 명령 포그라운드. **운영(coway-2026)에 연결하거나 `--apply` 를 실행하지 마라** — 시험은 순수 함수와 가짜 저장소로만. 커밋 `feat(coway): PL-DS4R 제어 레코드 생성 스크립트(주 저장소 Firestore, 미리보기 기본)` + REPORT.

## 할 일 (순서대로)
1. 시험 `seed-control.test.mjs`(vitest, 셔뱅 없음)를 먼저 쓰고 실패를 확인한다. 스크립트는 순수 함수 `planSeed({ fsRaw, pgRaw })` 를 export 한다. 단언:
   (a) 둘 다 null → `{ action: "create", record: DEFAULT }`, DEFAULT 는 meta.sql:9 값과 같다(`n:1, primary:"firestore", open:true, frozenAtUs:null, protocol:1, rehearsal:null, switching:false`) 그리고 `parseControl(DEFAULT)` 가 null 이 아니다.
   (b) fsRaw null, pgRaw 가 유효한 레코드(primary "firestore", n 3) → `action:"create"`, record 는 **pgRaw 와 깊은 비교로 같다**(두 저장소가 어긋나지 않게 PG 값을 따른다).
   (c) fsRaw 가 이미 유효 → `action:"skip"`(덮어쓰지 않는다), 쓰기 0회.
   (d) fsRaw 가 있는데 parseControl 이 null(깨진 값) → `action:"abort"`, 이유 문자열에 "형식" 포함. 쓰기 0회.
   (e) pgRaw 가 primary "supabase" → `action:"abort"`(주가 Firestore 가 아닌 상태에서 이 스크립트로 만들지 않는다). 쓰기 0회.
   (f) 실행 함수 `runSeed({ reader, writer, apply })` 에 가짜 reader/writer 를 넣어: apply=false 면 writer.create 0회·출력에 "미리보기", apply=true + create 면 writer.create 1회 그리고 **다시 읽은 값이 parseControl 통과**해야 "완료" 를 출력, 다시 읽어 null 이면 exit 코드 1.
2. `seed-control.mjs` 구현. 인자 관례는 replay-degraded-leads.mjs 그대로(`--project` 필수, `--apply`, 운영 프로젝트 apply 는 `--allow-prod` 필수, 아니면 exit 2). Firestore 쓰기는 `firestore.doc(DS_CONTROL_PATH).create(record)`(이미 있으면 실패 — set 금지). PG 는 **읽기만**(pool 이 설정 안 됐거나 읽기 실패면 pgRaw=null 로 보고 경고 한 줄). 끝에 다시 읽어 `n·primary·open·protocol` 을 한 줄로 출력. 사용법은 파일 위 주석(한국어). `typeof x === "function"` 같은 목 맞춤 분기 금지.
3. 단일 vitest 통과 → verify 포그라운드 끝까지 exit 0 → 커밋. REPORT 에 시험 6개 결과, 미리보기 출력 예(가짜 저장소), verify 끝 30줄.

## 하지 마라 / 해도 된다
- 하지 마라: server/ds/** 수정, meta.sql 수정, PG 쓰기, set()/merge 쓰기, 운영 연결, 하네스·게이트 스크립트 수정.
- 해도 된다: 새 파일 두 개, server/ds/control.ts·protocol.ts 를 import.

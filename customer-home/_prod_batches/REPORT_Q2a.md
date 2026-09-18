# REPORT_Q2a — 레인 러너·가드·주행기·31 라우트·health 표식

작성: 클로드(2026-09-19 03:35 KST). agy 1차(21분)는 파일은 만들었으나 `networkidle` 대기에서 정지, 2차(5.4분)는 lane.mjs 를 백그라운드로 띄우고 "완료 알림 대기" 로 idle 종료. 두 번 다 facts·REPORT·커밋 없음. 클로드가 실주행·검수·커밋(dfd0ffe, 후속 Q2c).

## 산출물
- `scripts/admin-qa/lane.mjs`(단일 포그라운드 러너: 8080 살아 있으면 attach, 아니면 `firebase emulators:exec --import <seed>`; 회수 시 자식 트리 taskkill + 포트 폴링; STAGE_TIMEOUT_MS; `--export-on-exit` 없음)
- `run-inside.mjs`(포트 [3002,3012] 선택, dev 서버 spawn env 에 R2·Supabase·Upstash 빈 값 명시, `--seed none` 일 때만 OWNER_OPEN_ID), `lane-guard.mjs`(host 접두어 → `GET /` `Ok` → health `firestoreEmulator===host` → base localhost → named app `_qa_lane/marker`; `__qa_lane__` 은 Firestore 예약 이름이라 `_qa_lane`), `auth.mjs`(커스텀 토큰 → REST → IndexedDB 주입, relogin), `drive.mjs`(pageerror·console 리스너 newPage 직후, 시나리오 글롭 로더, sessionLast 정렬), `assert.mjs`(doc 재조회, `judge` 집합 일치·allowedSkips·routes 31), `selectors.mjs`, `scenarios/routes-all.mjs`(31 라우트, expectHeading 소스 근거, minRole/denied 는 Q2c)
- 서버: `env.ts` `firestoreEmulatorHost`, `firestore.ts` 초기화 직전 캡처 export, `health.ts` verbose `firestoreEmulator`(캡처 host)·`firestoreEmulatorProbe`(GET `Ok` 2초), `server/health.test.ts` +2 케이스(6/6 PASS), `docs/ENV_VARIABLES.md` 행 추가(check-env-doc 양방향 PASS)

## 실주행 기록 (클로드, 포그라운드)
| 회차 | 시드 | 결과 | 비고 |
|---|---|---|---|
| 1 | `--seed none` | 31 라우트 / fail 2 | `/admin/partner-referrals` SERVICE_UNAVAILABLE(commissionTable — siteSettings 문서 부재 → Q1b 로 시드 추가), `/admin/system` 404(`systemConfig.getScaleThresholds` — 실제 결함) |
| 2 | seed/export (Q1b 후) | 31 / fail 3 | developer-console·callcenter 는 president 차단 화면(정상 RBAC, 계약 기대값 오류), system 404 지속 |
| 3·4 | seed/export | fail 10·28 | **Q5 레인과 동시 실행** — lane.mjs 회수 단계가 포트 3002 리스너를 무조건 taskkill 해 서로의 dev 서버를 죽임. 코드 결함 아님. 레인은 한 번에 하나만 |
| 5 (Q2c 후) | seed/export | **31 / fail 0** (denied 2) | 아래 원문 |

```
node scripts/admin-qa/lane.mjs --emulator 127.0.0.1:8080 --seed scripts/admin-qa/seed/export --scenarios routes-all --out _prod_batches/ADMIN_FULL_QA_20260918/facts-q2a.json
exit=0
{"routes":{"total":31,"fail":0},"scenarios":{"total":0,"pass":0,"fail":0,"skipped":0}}
denied /admin/developer-console
denied /admin/callcenter
```
- 레인 표식: facts `lane: { emulator: "127.0.0.1:8080", port: 3002, nonce: <uuid> }`.
- 포트 회수: `netstat -ano | grep -E ':(3002|3012|8080) ' | grep LISTEN` → 출력 없음("ports closed").

## 깨뜨려서 확인
- `node scripts/admin-qa/lane.mjs --selftest` → `✅ [lane] selftest passed`(judge: 빈 결과 FAIL / skipped 1 FAIL / 집합 초과 FAIL).
- 가드: `--emulator 10.0.0.1:8080` → host 접두어 검사에서 exit 2(selftest 가 같은 경로를 assert). 
- pageerror 리스너 정정의 효과: 1차 주행에서 곧바로 콘솔 오류 2건(SERVICE_UNAVAILABLE·404)이 잡혔다. 종전 도구는 이 두 오류를 `[]` 로 보고했다.

## 하네스
- `npm run harness` (Q2c 코드 포함, 클로드 실행) — 결과는 REPORT_Q2c.md 하단/커밋 메시지 참조.

## 남은 결정
- 병렬 레인 금지 규칙은 README(Q6)에 명시. 스크린샷 `shots/` 는 `.gitignore` 대상이라 미추적(산출물 게이트 minCount 는 디스크 기준).

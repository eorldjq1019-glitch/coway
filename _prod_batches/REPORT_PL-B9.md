# REPORT PL-B9

## 1. 수정 파일 목록 (owns 대조)
- `customer-home/server/routers/leadTimeline.ts` (owns 일치, addActivity 프로시저 삭제 및 미사용 addTimelineActivity import 정리)
- `customer-home/server/timeline.test.ts` (owns 일치, agent-3 fixture 추가, addActivity 부재 검증 추가, getTimeline 5종 접근 제어 시험 보강, 184줄로 200줄 룰 준수)
- `customer-home/server/adminMutations.timeline.integration.test.ts` (owns 일치, leadTimeline.addActivity describe 블록 제거)
- `customer-home/_prod_batches/ADMIN_FULL_QA_20260918/expected.json` (owns 일치, integration 148행 leadTimeline.addActivity 한 줄 삭제)
- `customer-home/server/unusedProcedures.report.test.ts` (owns 일치, 미사용 프로시저 전수 검증 및 마크다운 표 생성 시험 신규 작성, 95줄)
- `_prod_batches/UNUSED_PROCEDURES_20261023.md` (owns 일치, 전체 345개 프로시저 호출 현황 및 미사용 후보 전수 조사표 생성)
- `_prod_batches/REPORT_PL-B9.md` (owns 일치, 완료 보고서 작성)

## 2. 삭제·이동한 `it(`/`describe` 이름 전후 표

| 구분 | 파일 | 전 (Before) | 후 (After) | 상태 |
|---|---|---|---|---|
| it | `server/timeline.test.ts` | (없음) | `0. leadTimeline.addActivity 프로시저는 제거되어 존재하지 않아야 한다` | 신규 추가 (addActivity 부재 검증) |
| it | `server/timeline.test.ts` | `1. 담당 상담원(agent-1)은 본인 배정 리드에 활동 기록 및 타임라인 조회가 성공한다` | `1. 담당 상담원(agent-1)은 본인 배정 리드의 타임라인 조회가 성공한다` | getTimeline 조회로 이동/보강 |
| it | `server/timeline.test.ts` | `2. 다른 상담원(agent-2)이 접근 시 FORBIDDEN 에러로 거부된다` | `2. 같은 지점 다른 상담원(agent-2)이 배정 리드 조회 시 FORBIDDEN 에러로 거부된다` | getTimeline 조회로 이동/보강 |
| it | `server/timeline.test.ts` | (없음) | `3. 같은 지점 미배정 상담을 상담원(agent-2)이 조회 시 조회가 허용된다` | 신규 추가 (leadAccess.ts:59-60 미배정 허용 정책 검증) |
| it | `server/timeline.test.ts` | (없음) | `4. 타 지점 상담원(agent-3, branch-b)이 branch-a 상담 조회 시 FORBIDDEN 에러로 거부된다` | 신규 추가 (지점 격리 검증, agent-3 fixture) |
| it | `server/timeline.test.ts` | `3. 팀장(manager)은 타인에게 배정된 리드라도 활동 추가 및 열람이 허용된다` | `5. 팀장(mgr-99)은 타인에게 배정된 리드라도 타임라인 조회가 허용된다` | getTimeline 조회로 이동/보강 |
| it | `server/timeline.test.ts` | `4. 재통화 일정 등록 시 consultationRequests 갱신 및 reminder 타임라인 이벤트 생성` | `6. 재통화 일정 등록 시 consultationRequests 갱신 및 reminder 타임라인 이벤트 생성` | 번호 6으로 조정 (동일 내용 유지) |
| describe | `server/adminMutations.timeline.integration.test.ts` | `describe("leadTimeline.addActivity", ...)` | (삭제) | describe 블록 전체 삭제 |
| it | `server/adminMutations.timeline.integration.test.ts` | `상담원 권한으로 타임라인 활동을 추가하고 activities 하위에 기록된다` | (삭제) | 삭제 |
| it | `server/adminMutations.timeline.integration.test.ts` | `승인 대기 계정으로 활동 추가 시 FORBIDDEN 거절된다` | (삭제) | 삭제 |
| describe | `server/adminMutations.timeline.integration.test.ts` | `describe("leadTimeline.scheduleCallback", ...)` | `describe("leadTimeline.scheduleCallback", ...)` | 유지 |

## 3. 항목별 커밋 및 판정 표

| 항목 | 커밋 | 판정 |
|---|---|---|
| 1 실패하는 시험 먼저 (timeline.test.ts) 및 2 addActivity 제거 (`leadTimeline.ts`, `adminMutations.timeline.integration.test.ts`, `expected.json`) | `06bc13b` | 완료 — Red 실패 검증 후 Green 전환, `tsc` 0에러, `timeline.test.ts` 7개 PASS, `check-integration.mjs --selftest` PASS |
| 3 미사용 프로시저 전수표 (`server/unusedProcedures.report.test.ts`, `_prod_batches/UNUSED_PROCEDURES_20261023.md`) | `4623da0` | 완료 — `unusedProcedures.report.test.ts` 3개 PASS, `UNUSED_PROCEDURES_20261023.md` 350줄 생성 완료 |
| 보고서 작성 (`_prod_batches/REPORT_PL-B9.md`) | `7835a4e` | 완료 |

## 4. verify 실제 실행 결과 및 exit code

- 명령: `cmd /c "cd customer-home && npx tsc --noEmit -p . && npx vitest run server/timeline.test.ts server/unusedProcedures.report.test.ts scripts/admin-qa --testTimeout=20000 && node scripts/admin-qa/check-integration.mjs --selftest"`
- Exit Code: **0**
- 실제 실행 출력 끝 30줄:
```
npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.
npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

 RUN  v4.1.11 C:/tmp/plb9/customer-home


 Test Files  18 passed (18)
      Tests  167 passed (167)
   Start at  14:16:57
   Duration  6.83s (transform 6.93s, setup 564ms, import 10.73s, tests 8.42s, environment 2ms)

✅ [check-integration] selftest passed (3 fake JSON cases properly failed)
```

## 5. 처리하지 못한 항목
- 없음 (모든 할 일 1, 2, 3 완료)

## 6. 범위 밖이라 안 고친 발견 사항
- `_prod_batches/ARTIFACTS.json`의 기존 uncommitted 변경사항(줄바꿈 차이)은 owns 범위 밖이며 공통 규칙 1(미커밋 변경 원복 금지)에 따라 그대로 유지함.

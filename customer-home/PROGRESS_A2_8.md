# PROGRESS_A2_8.md — 실시간 진행 추적

## 시작 시점 git diff --stat
```
warning: in the working copy of 'customer-home/server/db/rateGuard.ts', LF will be replaced by CRLF the next time Git touches it
 customer-home/server/db/rateGuard.ts | 29 ++++++++++++++++++++---------
 1 file changed, 20 insertions(+), 9 deletions(-)
```

## 시작 시점 git log --oneline -1
```
8b1f1f0 정산·파트너 Leaf C 정정 4~6차 + 브랜치 게이트 — markPaid 커서 제거·읽기 선행·1000페이지 상한·스냅샷 부재 PRECONDITION_FAILED, 소유권 판정 referralCodeOwner(partnerId 실 필드)·부재 시 FORBIDDEN·정상 발급 테스트, 페이지 루프 종료 가드, 성사 판정 isWonLead 개별 get, 월 전체 중복 제거, 재확정 멱등(같은 키 반환·다른 키 CONFLICT), 수수료 두 트랙 검사(정규화 후), 폴백·죽은 catch 제거, 테스트 목 실제 형상화 (COWAY-FIX-C 4~6, BRANCH-GATE-C/C2/C3, opus 검수 4회)
```

## 진행 항목
- [x] 0. `PROGRESS_A2_8.md` 생성 및 `REPORT_COWAY_FIX_A2_7.md` 골격 생성
  - 붉음: PROGRESS_A2_8.md 및 REPORT_COWAY_FIX_A2_7.md 파일 부재
  - 초록: PROGRESS_A2_8.md 및 REPORT_COWAY_FIX_A2_7.md 골격 생성 완료

- [x] 1. `server/agentIntake.confirm.test.ts` — firestore 목에 위임형 `runTransaction` 추가 및 (f-1, f-2, f-3) 변형 단언 추가
  - 붉음: AssertionError: expected 200 to be 429 (server/agentIntake.confirm.test.ts:175:24) & TypeError: db.runTransaction is not a function at Object.checkRateGuardLimit (server/db/rateGuard.ts:97:21)
  - 초록: ✓ server/agentIntake.confirm.test.ts (7 tests) 9ms, Test Files 1 passed (1), Tests 7 passed (7), exit code 0

- [x] 2. `REPORT_COWAY_FIX_A2_7.md` — A2_7 항목 1~4 + 항목 1 완료 근거 (a)~(h) 명령 원문 + 출력 원문 작성
  - 붉음: REPORT_COWAY_FIX_A2_7.md 골격만 존재, 본문 미작성
  - 초록: (a)~(h) 명령 실행 및 실제 원문 채우기 완료

## 완료 조건 대조
- `npx vitest run server/agentIntake.confirm.test.ts`: 7 tests 전건 PASS (7/7 passed, exit 0)
- `npx vitest run ...` (21 파일): Test Files 21 passed (21), Tests 118 passed (118), exit 0
- (a) `grep -n "autoAssignMod\|typeof atomicFn\|portal-token\|conf-token" server/routers/consultations.ts`: 출력 0행 (exit 1)
- (b) `grep -rn 'typeof .* === "function"' server/routers/consultations.ts server/db/autoAssign.ts server/db/intakePackets.ts`: 출력 0행 (exit 1)
- (c) `npx tsc --noEmit -p .`: 출력 없음 (exit 0)
- (d) `node scripts/harness/check-indexes.mjs`: `✅ [PASS] 복합 쿼리 인덱스 검증 완료 (총 41개 코드 복합 쿼리 인덱스 일치 확인)` (exit 0)
- (f) `git diff -- server/consultationLocks.test.ts server/consultations.dedupe.test.ts`: 2열 표 작성 완료
- (g) `grep -n "continue" server/db/intakePackets.ts`: 키 조건 `k === "phone" || k === "emergencyPhone"` 포함 확인
- (h) `git log --oneline -1`: `8b1f1f0`

## 종료 시점 git diff --stat
```
warning: in the working copy of 'customer-home/server/db/rateGuard.ts', LF will be replaced by CRLF the next time Git touches it
 customer-home/server/db/rateGuard.ts | 29 ++++++++++++++++++++---------
 1 file changed, 20 insertions(+), 9 deletions(-)
```
(시작 시점과 바이트 단위 동일)

## 종료 시점 git log --oneline -1
```
8b1f1f0 정산·파트너 Leaf C 정정 4~6차 + 브랜치 게이트 — markPaid 커서 제거·읽기 선행·1000페이지 상한·스냅샷 부재 PRECONDITION_FAILED, 소유권 판정 referralCodeOwner(partnerId 실 필드)·부재 시 FORBIDDEN·정상 발급 테스트, 페이지 루프 종료 가드, 성사 판정 isWonLead 개별 get, 월 전체 중복 제거, 재확정 멱등(같은 키 반환·다른 키 CONFLICT), 수수료 두 트랙 검사(정규화 후), 폴백·죽은 catch 제거, 테스트 목 실제 형상화 (COWAY-FIX-C 4~6, BRANCH-GATE-C/C2/C3, opus 검수 4회)
```
(커밋 0, HEAD 불변)

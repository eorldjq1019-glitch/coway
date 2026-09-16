# PROGRESS_A2_10.md — 실시간 진행 추적

## 시작 시점 git log --oneline -1
```
8b1f1f0 정산·파트너 Leaf C 정정 4~6차 + 브랜치 게이트 — markPaid 커서 제거·읽기 선행·1000페이지 상한·스냅샷 부재 PRECONDITION_FAILED, 소유권 판정 referralCodeOwner(partnerId 실 필드)·부재 시 FORBIDDEN·정상 발급 테스트, 페이지 루프 종료 가드, 성사 판정 isWonLead 개별 get, 월 전체 중복 제거, 재확정 멱등(같은 키 반환·다른 키 CONFLICT), 수수료 두 트랙 검사(정규화 후), 폴백·죽은 catch 제거, 테스트 목 실제 형상화 (COWAY-FIX-C 4~6, BRANCH-GATE-C/C2/C3, opus 검수 4회)
```

## 진행 항목
- [x] 1. `../firestore.indexes.json` compliance_flags 복원
  - 붉음: `node scripts/harness/check-indexes.mjs` FAIL — `❌ [FAIL] 누락된 복합 인덱스 (1건): compliance_flags -> [branchId, createdAt] (in partnerReviewRouter.ts)`
  - 초록: `agentAttendances (openId, date)` 앞 복원 완료, `node -e "JSON.parse(require('fs').readFileSync('../firestore.indexes.json','utf8'))"` exit 0, `node scripts/harness/check-indexes.mjs` exit 0 (`✅ [PASS] 복합 쿼리 인덱스 검증 완료 (총 41개 코드 복합 쿼리 인덱스 일치 확인)`), `npx vitest run scripts/harness/check-indexes.test.mjs` PASS (3 passed), `git grep -n compliance_flags server` 5행 증명
- [x] 2. `server/db/appointments.ts` 예약 겹침 limit(500) fail-closed
  - 붉음: 500개 도달 시 501번째 겹침 무시하고 예약 생성(이중 예약 취약점)
  - 초록: `checkAppointmentOverlap` 및 `createAppointment` 에서 `snap.size >= 500` 시 `INTERNAL_SERVER_ERROR` 던짐(동일 물리행 추가로 라인수 198줄 유지), `server/appointments.window.test.ts:27` 목에 `size: items.length` 추가 및 (k),(l),(m),(m2) 테스트 통과
- [x] 3. `server/routers/appointments.ts` 검사 순서 재배치
  - 붉음: role/status 검사가 지점 검사보다 앞에 있어 타 지점 계정의 status/role 정보 열거 가능(P2)
  - 초록: 존재 -> 지점 검사 -> role -> status 순서 재배치, `server/appointments.window.test.ts` (n),(n2),(o) 테스트 통과, 라인수 197줄 유지
- [x] 4. Express 최종 JSON 500 처리기 신설 (`server/_core/errorHandler.ts`, `server/_core/app.ts`)
  - 붉음: 미처리 비동기 오류 전달 시 Express 기본 HTML 500 반환
  - 초록: `server/_core/errorHandler.ts` 신설(12줄 ≤25), `_core/app.ts` 마지막 미들웨어 등록(198줄 ≤200), `server/_core/errorHandler.test.ts` (p),(q),(r),(s) 전건 통과 (4 passed)
- [x] 5. `server/branch.isolation.routers3.test.ts` sentinel 시각 충돌 플레이크 수정
  - 붉음: `newPortalToken: "T2"` 가 ISO timestamp `…T21:…` 과 우연히 매칭되어 간헐적 단언 실패
  - 초록: sentinel 을 `"LEAK-SENTINEL-T2"` 로 교체하여 시각 충돌 완전 제거, `npx vitest run server/branch.isolation.routers3.test.ts` 5/5 tests PASS

## 완료 조건 대조
- [x] `wc -l server/db/appointments.ts server/routers/appointments.ts server/_core/app.ts server/_core/errorHandler.ts`
  - `server/db/appointments.ts`: 198줄 (<= 200)
  - `server/routers/appointments.ts`: 197줄 (<= 200)
  - `server/_core/app.ts`: 198줄 (<= 200)
  - `server/_core/errorHandler.ts`: 12줄 (<= 25)
- [x] `npx tsc --noEmit -p .` exit 0 (0 errors)
- [x] `node scripts/harness/check-indexes.mjs` exit 0
- [x] 지정 9개 테스트 파일 전건 PASS (55 tests passed):
  - `server/appointments.window.test.ts` (15 tests) PASS
  - `server/appointments.test.ts` (8 tests) PASS
  - `server/branch.isolation.routers3.test.ts` (5 tests) PASS
  - `server/branch.isolation.routers4.test.ts` (9 tests) PASS
  - `server/_core/errorHandler.test.ts` (4 tests) PASS
  - `server/app.factory.test.ts` (2 tests) PASS
  - `server/agentIntakeRoutes.test.ts` (1 test) PASS
  - `server/agentIntake.confirm.test.ts` (8 tests) PASS
  - `scripts/harness/check-indexes.test.mjs` (3 tests) PASS
- [x] `npx vitest run` 전체: 붉은 파일이 `server/moduleSurface.test.ts`·`server/pricingBulk.test.ts` 2건 뿐 (B·C 잔여, 별건). 그 외 296개 테스트 파일 1525개 테스트 전건 통과.
- [x] `git diff --stat` 대상 파일이 owns 안에만 존재
- [x] `git log --oneline -1` = `8b1f1f0` (커밋 0, HEAD 유지, push 금지 준수)

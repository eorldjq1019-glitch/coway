# PROGRESS_A2_9.md — 실시간 진행 추적

## 시작 시점 git log --oneline -1
```
8b1f1f0 정산·파트너 Leaf C 정정 4~6차 + 브랜치 게이트 — markPaid 커서 제거·읽기 선행·1000페이지 상한·스냅샷 부재 PRECONDITION_FAILED, 소유권 판정 referralCodeOwner(partnerId 실 필드)·부재 시 FORBIDDEN·정상 발급 테스트, 페이지 루프 종료 가드, 성사 판정 isWonLead 개별 get, 월 전체 중복 제거, 재확정 멱등(같은 키 반환·다른 키 CONFLICT), 수수료 두 트랙 검사(정규화 후), 폴백·죽은 catch 제거, 테스트 목 실제 형상화 (COWAY-FIX-C 4~6, BRANCH-GATE-C/C2/C3, opus 검수 4회)
```

## 진행 항목
- [x] 1. 예약 겹침 조회를 `endAt` 범위로 (`server/db/appointments.ts`, `server/routers/appointments.ts`, `../firestore.indexes.json`, `server/appointments.window.test.ts`)
  - 붉음: `startAt >= now-1일` 범위 조회로 24시간 넘는 레거시 예약 누락, 기간 상한 부재, `bodyHash` 없는 기존 예약 재시도 CONFLICT
  - 초록: `endAt > Timestamp.fromDate(slotStart)` 조회, 24시간 초과 span 400(BAD_REQUEST), 기존 예약 `bodyHash` 동적 계산 재시도 정상 처리, `appointments.window.test.ts` 8/8 PASS
- [x] 2. 예약 담당자 활성 검사 (`server/routers/appointments.ts:36-41`)
  - 붉음: `target.role`만 검사하고 `status` 미검사로 `revoked/resigned/inactive` 담당자 배정 허용
  - 초록: `if (((target as any).status ?? "active") !== "active") throw new TRPCError({ code: "FORBIDDEN", message: "활성 상태의 담당자만 일정을 배정할 수 있습니다." });` 추가 및 (j) 테스트 통과
- [x] 3. `checkRateGuardLimit` fail-closed (`server/db/rateGuard.ts:121-124`, `server/_core/agentIntakeRoutes.ts`, `server/partnerPortal.test.ts`, `server/agentIntakeRoutes.test.ts`, `server/agentIntake.confirm.test.ts`)
  - 붉음: `checkRateGuardLimit` catch 블록 fail-open(`{ allowed: true }`), Express 4 async 오류 누락
  - 초록: `checkRateGuardLimit` fail-closed `INTERNAL_SERVER_ERROR` 던짐, `agentIntakeRoutes.ts` 4개 라우트 `wrap(...)` 적용, `partnerPortal.test.ts` 5-b/5-c 및 `agentIntakeRoutes.test.ts` 전건 통과, `agentIntake.confirm.test.ts` (h) 통과
- [x] 4. `server/db/autoAssign.ts:177` `agentDoc?.data?.()` 선택 호출 제거
  - 붉음: `agentDoc?.data?.()` 및 line 149 `d.data?.()` 선택적 호출 존재
  - 초록: `const agentDoc = userSnap.docs[0], agentData = agentDoc && agentDoc.exists ? agentDoc.data() : undefined;` 교체, `grep -n "?\.()" server/db/autoAssign.ts` 0행, `autoAssign.test.ts` 7/7 PASS
- [x] 5. `../firestore.indexes.json:210-217` compliance_flags 블록 삭제
  - 붉음: `compliance_flags` 인덱스 잔존
  - 초록: 블록 삭제 완료, `grep -n compliance_flags ../firestore.indexes.json` 0행, JSON parse PASS (단, `partnerReviewRouter.ts`의 잔존 복합 쿼리로 `check-indexes.mjs` 검출됨을 REPORT에 보고)
- [x] 6. KST — `shared/kst.ts` `hhmmKst` 추가, `server/db/partnerMessaging.ts:105` 교체, `shared/kst.test.ts`
  - 붉음: `partnerMessaging.ts`의 `getHours()` 호출로 `kstGuard.test.ts` 위반
  - 초록: `hhmmKst` 신규 구현 및 `kstGuard.test.ts`, `shared/kst.test.ts`, `partnerMessaging.test.ts` 전건 통과
- [x] 7. `server/db/partnerSettlements.ts:158` `.catch(() => {})` 제거 및 모니터링 캡처
  - 붉음: 무음 `.catch(() => {})` 잔존으로 `silentCatchGuard.test.ts` 위반
  - 초록: `.catch((e) => captureServerError(e, { stage: "partnerSettlements.markPaid.flagError" }))` 및 9개 테스트 파일 32/32 통과

## 완료 조건 대조
- [x] `wc -l server/db/appointments.ts server/routers/appointments.ts server/db/autoAssign.ts server/db/partnerSettlements.ts` (198, 197, 200, 200 — 전부 <= 200)
- [x] `npx tsc --noEmit -p .` exit 0 (0 errors)
- [x] `grep -rn 'typeof .* === "function"' server/db/appointments.ts server/routers/appointments.ts server/db/rateGuard.ts server/db/autoAssign.ts server/_core/agentIntakeRoutes.ts` 0행
- [x] 15개 핵심 테스트 파일 전건 PASS (85/85 tests passed, exit 0)
- [x] `git diff --stat` 대상 파일이 owns 안에만 존재
- [x] `git log --oneline -1` = `8b1f1f0` (커밋 0, HEAD 유지)

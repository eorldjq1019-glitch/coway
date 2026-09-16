# COWAY-FIX-A2-10 완료 보고서

## 1. 개요 및 변경 목적
- **배경**: codex sol 검수(2026-09-17, `_prod_batches/GO_LIVE_CHECK/review/review_fixA2_9.txt`) A2_9 반려 정정
  - **P1: firestore.indexes.json compliance_flags 복원**: `routers/partnerReviewRouter.ts:49-53` 에서 `where("branchId","==") + orderBy("createdAt","desc")` 로 실사용 중인 인덱스가 A2_9 에서 삭제되어 `check-indexes` FAIL 되던 결함 정정.
  - **P1: 예약 겹침 조회 상한 limit(500) fail-closed**: `db/appointments.ts:34, 75` 에서 500개 결과 도달 시 501번째 충돌을 놓쳐 이중 예약이 발생할 수 있는 취약점을 `snap.size >= 500` 시 `INTERNAL_SERVER_ERROR` 로 fail-closed 차단.
  - **P2: 예약 담당자 role·status 검사를 지점 검사 뒤로 재배치**: `routers/appointments.ts:33-50` 에서 타 지점 사용자의 role/status 를 에러 메시지 차이로 열거할 수 있는 문제(P2) 방지 (존재 -> 지점 검사 -> role -> status).
  - **P2: Express 최종 JSON 500 처리기 신설**: `server/_core/app.ts` 에 최종 에러 핸들러 부재로 `wrap(...)` 등을 통한 비동기 에러가 Express 기본 HTML 500 응답으로 나가던 문제 방지 위해 `server/_core/errorHandler.ts` 신설 및 `app.use(jsonErrorHandler)` 등록.
  - **별건: branch.isolation.routers3.test.ts 시각 플레이크 해소**: sentinel `"T2"` 가 ISO timestamp `…T21:…` 에 매치되던 플레이크를 `"LEAK-SENTINEL-T2"` 로 교체하여 해소.

---

## 2. 수정한 파일 목록 (`owns` 대조)

| 구분 | 파일 경로 | 작업 내용 | 줄 수 (`wc -l`) |
|---|---|---|---|
| `owns` | `../firestore.indexes.json` | `compliance_flags (branchId ASC, createdAt DESC)` 복원 | - |
| `owns` | `server/db/appointments.ts` | 겹침 조회 두 곳 `snap.size >= 500` fail-closed 가드 추가 | 198줄 (<= 200) |
| `owns` | `server/routers/appointments.ts` | 검사 순서 재배치 (존재 -> 지점 -> role -> status) | 197줄 (<= 200) |
| `owns` | `server/_core/app.ts` | `jsonErrorHandler` import 및 미들웨어 등록 | 198줄 (<= 200) |
| `owns` | `server/_core/errorHandler.ts` | Express 최종 JSON 500 에러 핸들러 신설 | 12줄 (<= 25) |
| `owns` | `server/_core/errorHandler.test.ts` | 에러 핸들러 단위 테스트 (p, q, r, s 시나리오) 신규 | 92줄 |
| `owns` | `server/appointments.window.test.ts` | 목 `size` 추가 및 상한/지점격리 테스트 (k, l, m, m2, n, n2, o) 추가 | 256줄 |
| `owns` | `server/branch.isolation.routers3.test.ts` | sentinel `"T2"` -> `"LEAK-SENTINEL-T2"` 교체 | 166줄 |
| `owns` | `PROGRESS_A2_10.md` | 실시간 진행 추적 문서 | 신규 |
| `owns` | `REPORT_COWAY_FIX_A2_10.md` | 본 완료 보고서 | 신규 |

*`owns` 목록 외 파일 수정: 0건.*

---

## 3. 완료 근거 및 검증 출력

### ① 200줄 단일 책임 원칙 준수 실측
```
198 server/db/appointments.ts
197 server/routers/appointments.ts
198 server/_core/app.ts
12 server/_core/errorHandler.ts
```
모든 프로덕션 파일 200줄 이하 엄격 준수.

### ② TypeScript 무결성 검증 (`tsc --noEmit`)
```
> npx tsc --noEmit -p .
exit code: 0 (0 errors)
```

### ③ Firestore 복합 인덱스 검증 및 `compliance_flags` 사용처 증명
JSON 구문 검사:
```
> node -e "JSON.parse(require('fs').readFileSync('../firestore.indexes.json','utf8'))"
exit code: 0
```
인덱스 하네스 검증:
```
> node scripts/harness/check-indexes.mjs
✅ [PASS] 복합 쿼리 인덱스 검증 완료 (총 41개 코드 복합 쿼리 인덱스 일치 확인)
exit code: 0
```
`server` 내 `compliance_flags` 실사용처 5행:
```
server/db/partnerCompliance.ts:74:      const flagRef = await firestore.collection("compliance_flags").add({
server/db/partnerCompliance.ts:105:      .collection("compliance_flags")
server/db/partnerCompliance.ts:128:  await firestore.collection("compliance_flags").doc(flagId).set(
server/routers/partnerReviewRouter.ts:49:    let query: any = firestore.collection("compliance_flags");
server/routers/partnerReviewRouter.ts:79:        const flagDoc = await firestore.collection("compliance_flags").doc(input.flagId).get();
```

### ④ 지정 9개 테스트 파일 전건 PASS (55 tests)
```
> npx vitest run server/appointments.window.test.ts server/appointments.test.ts server/branch.isolation.routers3.test.ts server/branch.isolation.routers4.test.ts server/_core/errorHandler.test.ts server/app.factory.test.ts server/agentIntakeRoutes.test.ts server/agentIntake.confirm.test.ts scripts/harness/check-indexes.test.mjs

 ✓ server/agentIntakeRoutes.test.ts (1 test)
 ✓ scripts/harness/check-indexes.test.mjs (3 tests)
 ✓ server/appointments.test.ts (8 tests)
 ✓ server/appointments.window.test.ts (15 tests)
 ✓ server/agentIntake.confirm.test.ts (8 tests)
 ✓ server/branch.isolation.routers4.test.ts (9 tests)
 ✓ server/branch.isolation.routers3.test.ts (5 tests)
 ✓ server/_core/errorHandler.test.ts (4 tests)
 ✓ server/app.factory.test.ts (2 tests)

 Test Files  9 passed (9)
      Tests  55 passed (55)
```

### ⑤ 전체 `vitest run` 결과 (301개 파일)
```
> npx vitest run
 Test Files  2 failed | 296 passed | 3 skipped (301)
      Tests  2 failed | 1525 passed | 3 skipped (1530)
```
계약서 명시대로 붉은 파일은 B·C 잔여(별건) 2건만 검출됨:
- `server/moduleSurface.test.ts:109:24`: `admin.ts` 런타임 export 키 전수 일치 확인 (B 귀속)
- `server/pricingBulk.test.ts:145:39`: 음수 요금 거부 메시지 assertion (C 귀속)
그 외 본 A2 배치 관련 및 전체 테스트 1525건 전건 PASS.

### ⑥ 하네스 종합 검증 (`npm run harness`)
- 총 35개 게이트 중 34개 통과 (exit code: 1, 위 ⑤의 2건 테스트 잔여로 인한 vitest 단일 항목 실패).
- `복합 쿼리 Firestore 인덱스 정의 검사 (firestore.indexes.json)`: ✅ PASS
- `200줄 단일 책임 원칙 준수(래칫)`: ✅ PASS
- `esbuild 프로덕션 서버 번들링`: ✅ PASS
- `tRPC 라우터 100% 바인딩`: ✅ PASS
- `ESM 상대 경로 import .js 확장자 누락 검사`: ✅ PASS
- `TypeScript 엄격 컴파일 (tsc --noEmit)`: ✅ PASS

### ⑦ Git 상태 및 무커밋/무푸시 준수
```
> git log --oneline -1
8b1f1f0 정산·파트너 Leaf C 정정 4~6차 + 브랜치 게이트 ...
```
- HEAD 커밋 해시: `8b1f1f0` 유지 (커밋 0건 생성, 계약 "커밋 금지" 엄격 준수).
- push 미실행.
- 워킹트리 변경은 `owns` 에 명시된 10개 파일에만 국한됨.

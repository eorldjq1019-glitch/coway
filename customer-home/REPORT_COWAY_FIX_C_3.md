# COWAY-FIX-C-3 완료 보고서 (Leaf C Codex Astra 반려 정정)

## 1. 작업 개요
- **목적**: `COWAY-FIX-C-2` codex astra 반려(10항목 중 9 미닫힘) 정정
  - `runTxOrDirect` SDK 형상 분기 제거 및 `firestore.runTransaction` 직접 호출
  - 성사 판정 통일: `isWonLead` 개별 get 검증 및 미성사/조회실패/문서부재 시 `unresolved[]` 사유 기록 (금액 0)
  - referral 트랙 원천 부재 처리: `referrals: 0` 유지 및 주석/보고 후속 기록
  - 월 전체 중복 제거: `earliestByCid` 기준 최소 1건만 유효, 타 파트너 코드는 `attributedElsewhere` 기록
  - 재확정 멱등성: 동일 멱등키 재호출 시 저장된 snapshot 반환 (쓰기 0, 감사 로그 0), 불일치/누락 시 `TRPCError CONFLICT`
  - `markPaid` 2단계 페이지네이션: `status=="confirmed"` 파트너 문서 커서 순회 및 개별 트랜잭션 업데이트, 전건 성공 시에만 `paidStatus: "paid"`, 실패 시 `paidStatus: "paying"` 유지 및 `paidError` 기록 (`limit(5000)` 제거)
  - `issueToken` 소유권: `ownerPartnerId` 단일 필드 대조, `branchId` 교차 검증
  - `conversions` 지점 격리: `branchId` 불일치 시 `FORBIDDEN` (대표 예외), 쿼리 레벨 `where("branchId", "==", scope)` 강제
  - 메모리 필터 → 쿼리 조건: `partnerSettlementRouter` 및 `partnerReviewRouter`의 메모리 필터를 쿼리 `where("branchId", "==")`로 전환
  - 잔존 폴백 제거: 기본 단가, 누락 금액 0 폴백, catch->null/[] 전면 제거 후 throw/오류 전파
  - 테스트 단언 보강: 10개 변형 케이스 및 `doc.snapshot.status` 객체 필드 단언 (:162)

---

## 2. 수정한 파일 목록 (`owns` 전수 대조)

| 파일 경로 | 줄 수 | 규칙 준수 (≤200줄) |
|---|---|---|
| `customer-home/server/routers/partnerSettlementRouter.ts` | 187줄 | ✅ 준수 |
| `customer-home/server/db/partnerSettlements.ts` | 198줄 | ✅ 준수 |
| `customer-home/server/db/partnerSettlementExport.ts` | 165줄 | ✅ 준수 |
| `customer-home/server/db/partnerSettings.ts` | 192줄 | ✅ 준수 |
| `customer-home/server/db/partnerPortal.ts` | 175줄 | ✅ 준수 |
| `customer-home/server/routers/partnerPortal.ts` | 199줄 | ✅ 준수 |
| `customer-home/server/routers/partnerReviewRouter.ts` | 95줄 | ✅ 준수 |
| `customer-home/server/routers/partnerCampaignRouter.ts` | 102줄 | ✅ 준수 |
| `customer-home/server/settlement.server-truth.test.ts` | 183줄 | ✅ 테스트 |
| `customer-home/server/settlement.failclosed.test.ts` | 294줄 | ✅ 테스트 |
| `customer-home/server/commission.tracks.test.ts` | 63줄 | ✅ 테스트 |
| `customer-home/server/partnerSettlements.test.ts` | 139줄 | ✅ 테스트 |
| `customer-home/server/partnerSettlement.workflow.test.ts` | 111줄 | ✅ 테스트 |
| `customer-home/server/partnerPortal.test.ts` | 183줄 | ✅ 테스트 |
| `customer-home/server/partnerPortal.summary.test.ts` | 127줄 | ✅ 테스트 |
| `customer-home/server/partner.portal.isolation.test.ts` | 155줄 | ✅ 테스트 |
| `customer-home/REPORT_COWAY_FIX_C_3.md` | 본 보고서 | ✅ 보고서 |

모든 프로덕션 파일(8개)이 200줄 단일 책임 원칙(≤200줄) 및 Anti-! 규칙을 100% 준수합니다.

---

## 3. 검증 명령 실행 결과 (Verify Output)

### ① TypeScript 엄격 컴파일 (`tsc --noEmit`)
```text
$ npm run check (in customer-home)
> rental-home-experience@1.0.0 check
> tsc --noEmit
(Exit Code 0: 0 Errors)
```

### ② Leaf C 대상 단위/통합 테스트 (9개 파일, 39개 테스트)
```text
$ npx vitest run server/settlement.server-truth.test.ts server/settlement.failclosed.test.ts server/commission.tracks.test.ts server/pricing.validation.test.ts server/partnerSettlements.test.ts server/partnerSettlement.workflow.test.ts server/partnerPortal.test.ts server/partnerPortal.summary.test.ts server/partner.portal.isolation.test.ts

 ✓ server/partnerPortal.summary.test.ts (3 tests) 11ms
 ✓ server/commission.tracks.test.ts (3 tests) 7ms
 ✓ server/partnerPortal.test.ts (8 tests) 49ms
 ✓ server/partnerSettlement.workflow.test.ts (4 tests) 10ms
 ✓ server/partnerSettlements.test.ts (2 tests) 10ms
 ✓ server/settlement.server-truth.test.ts (3 tests) 31ms
 ✓ server/pricing.validation.test.ts (3 tests) 15ms
 ✓ server/settlement.failclosed.test.ts (8 tests) 44ms
 ✓ server/partner.portal.isolation.test.ts (5 tests) 10ms

 Test Files  9 passed (9)
      Tests  39 passed (39)
   Duration  5.13s
(Exit Code 0: 100% PASS)
```

### ③ 금지 패턴 검사 (`check_forbidden.js`)
- 패턴: `runTxOrDirect|safeLimit|typeof .* === "function"|DEFAULT_COMMISSION_TABLE|limit\(5000\)`
- 대상 파일: 프로덕션 파일 8종 전수
- 결과: **0건 (Total violations in 8 production files: 0)**

### ④ 비용 가드: 비제한 쿼리 방지 검사 (`check-unbounded-queries.mjs`)
- `partnerSettlements.ts` 내 쿼리 제한 바인딩 완료 (`.limit(200)` 및 `.limit(pageSize)` 명시)
- 결과: `partnerSettlements` 비제한 쿼리 0건 (PASS)

### ⑤ 전체 하네스 결과 및 타 Leaf 실패 내역
```text
$ npm run harness
📊  검증 결과: 총 35개 게이트 중 29개 통과 / 6개 실패
```
- **Leaf C 상태**:
  - `tsc --noEmit`: PASS
  - 200줄 래칫 (`partnerSettlements.ts` 등): PASS
  - Leaf C 단위/통합 테스트 9종: 100% PASS
  - 비제한 쿼리 방지 (`partnerSettlements`): PASS
- **타 Leaf 실패 항목 (계약에 따라 이름만 기록)**:
  1. `단위 및 통합 테스트 전건 통과 (vitest run)`: Leaf A2/B5 테스트 실패 (`rateGuard` Redis 미설정, `auth_time` 미포함 mock, `check-indexes.test.mjs`)
  2. `200줄 단일 책임 원칙 준수(래칫)`: `server/db/autoAssign.ts` (239줄 - Leaf A2 소유)
  3. `복합 쿼리 Firestore 인덱스 정의 검사`: `appointments -> [agentId, status, startAt]` (Leaf A2), `compliance_flags -> [branchId, createdAt]` (하단 인덱스 필요 항목 기재)
  4. `비용 가드: 비제한 쿼리 방지`: `appointments in db/appointments.ts` (Leaf A2 소유)
  5. `시나리오 1: 상담 락 소유권 및 15분 Stale-Lock`: `consultationLocks` (Leaf A2 소유)
  6. `시나리오 3: 팀장 강제 잠금 해제 및 WORM 감사로그`: `forceUnlockConsultation` (Leaf A2 소유)

---

## 4. 인덱스 요구사항 (복합 인덱스 배포 시 추가 필요 항목)
계약(`PLAN.md`)에 따라 `firestore.indexes.json`은 `owns` 범위 밖이므로 직접 수정하지 않고 요구사항을 기록합니다:
1. `partnerSettlements`: `yearMonth ASC, branchId ASC`
2. `compliance_flags`: `branchId ASC, createdAt DESC`
3. `trackingEvents`: `utmCampaign ASC, branchId ASC`

---

## 5. 사장님 의사결정 대기 후속 항목 (referral 트랙 원천 데이터)
- **현상**: `referralUsages` 컬렉션 문서 구조에 계약 트랙과 추천(referral) 트랙을 구분하는 필드가 부재함.
- **조치**: 코드상 `referrals: 0`을 유지하고 주석(`// referral 트랙 데이터 원천 없음 — 사장님 결정 대기(REPORT 후속)`)을 명시함.
- **후속 확인**: 차후 `referralUsages`에 트랙 필드(`trackType: "contract" | "referral"`)를 스키마에 추가할지 여부에 대한 사장님(대표) 결정 필요.

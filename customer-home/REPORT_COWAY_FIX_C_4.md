# REPORT_COWAY_FIX_C_4

> **Task**: Leaf C (COWAY-FIX-C-4 opus 반려 정정 — markPaid 무한루프·힙 OOM 해결, read-before-write 분리, 0원 확정 방지, 스냅샷 맵 전건 순회, 월 요약 오류 전파, 소유권 단일화, 두 트랙 검증, `data?.()` 제거)
> **Execution Environment**: `customer-home/server`
> **Date**: 2026-09-14
> **Commit Policy**: git commit 금지 (작업물 워킹 트리 유지)

---

## 1. 수정한 파일 목록 (owns 대조)

`owns`에 명시된 13개 파일 (코드 7개, 테스트 6개) 및 2개 메타 문서:

| 파일 경로 | 작업 내용 | 줄 수 (<=200) |
|---|---|---|
| `server/db/partnerSettlements.ts` | markPaid 커서 제거 상태 드레이닝 루프, read-before-write 분리, 스냅샷 부재 PRECONDITION_FAILED, 1000페이지 상한, `getPartnerSettlementSnapshots` documentId 페이지네이션 순회(limit(200) 제거), limit(500) | 195줄 |
| `server/db/partnerSettlementExport.ts` | 월 요약 상담 조회 실패 `catch {}` 제거 → 예외 전파, `exists: false`만 `unresolved.missing` 처리 | 162줄 |
| `server/db/partnerSettings.ts` | `getCommissionTable()` 정규화 전 `contract` 및 `referral` 2개 트랙 존재 전수 검증, 부재 시 `CommissionNotConfiguredError`(`SERVICE_UNAVAILABLE`) | 196줄 |
| `server/db/partnerPortal.ts` | 추천인 코드 부재 시 `NOT_FOUND`(검사 생략 차단), `ownerPartnerId` 단일 필드 비교 검증(체인 제거) | 177줄 |
| `server/db/partnerReferrals.ts` | `listReferralUsages` 및 `listAttributionDisputes`의 `catch { return []; }` 삭제 → 오류 상위 전파로 0원 스냅샷 잠금 원천 차단 | 195줄 |
| `server/routers/partnerPortal.ts` | `data?.()` 제거 → `data()` 직접 호출, 계좌 저장 인자 간소화 | 195줄 |
| `server/routers/partnerSettlementRouter.ts` | C_3 작업본 유지 (지점 스코프 격리, 188줄) | 188줄 |
| `server/settlement.failclosed.test.ts` | 13대 fail-closed 테스트 (read-before-write 위반 검출, markPaid 페이지네이션, 3페이지 reject 격리, 스냅샷 부재 롤백 검증, <100ms) | 357줄 |
| `server/settlement.server-truth.test.ts` | mock update 반환형 및 ref 보강, 서버 진실원 3대 테스트 통과 | 193줄 |
| `server/partnerSettlements.test.ts` | 201건 파트너 문서 전건 매핑 루프 검증 테스트 포함 3건 통과 | 170줄 |
| `server/partnerSettlement.workflow.test.ts` | 워크플로우 4단계 테스트 통과 | 112줄 |
| `server/partnerPortal.test.ts` | referralCodes 목 보강 및 소유권 검증 8건 통과 | 191줄 |
| `server/partnerReferrals.test.ts` | 신규 생성: referralUsages reject 시 confirm 전체 실패 및 0원 확정 방지 검증 등 4건 통과 | 129줄 |
| `PROGRESS_C_4.md` | 진행 상황 실시간 동기화 | 11줄 |
| `REPORT_COWAY_FIX_C_4.md` | 완료 검증 리포트 | 본 문서 |

- **200줄 단일 책임 원칙 준수**: 모든 프로덕션 코드 파일이 196줄 이하로 200줄 제한을 엄격히 준수함.
- **owns 경계 준수**: `owns` 외 파일 수정 0건 (타 Leaf 충돌 방지).

---

## 2. 작업 항목별 상세 구현 내역

### 1. markPaid 루프 재작성 (`db/partnerSettlements.ts:150-167`)
- 커서(`startAfter`) 기반 폴백 제거: `status == "confirmed"` 조건으로 조회하되, 트랜잭션 내에서 `status`를 `"paid"`로 변경하므로 처리된 문서는 다음 루프에서 자연 드레이닝됨.
- 무한 루프 방지: `while (pages++ < 1000)` 루프로 상한(1000페이지) 초과 시 `INTERNAL_SERVER_ERROR("markPaid 페이지 상한(1000) 초과")` 예외 발생.
- **Read-Before-Write 엄격 분리**:
  - 1단계 (읽기): `const fresh = await Promise.all(snap.docs.map(d => tx.get(d.ref)))`로 트랜잭션 내 모든 읽기를 먼저 완료.
  - 2단계 (검증): 스냅샷이 누락된 confirmed 문서 존재 시 `PRECONDITION_FAILED("스냅샷 없는 확정 문서")` 즉시 발생.
  - 3단계 (쓰기): 모든 검증 통과 후에만 `await tx.update(f.ref, ...)` 순차 실행 (Admin SDK 쓰기 후 읽기 위반 차단).
- 합성 방지: snapshot 없는 문서에 대해 `{ status: "paid" }` 합성 대체 금지.

### 2. 0원 확정 잠금 방지 (`db/partnerReferrals.ts:86, 188`)
- `listReferralUsages` 및 `listAttributionDisputes` 내 `catch { return []; }`를 완전 삭제하여 Firestore 오류를 그대로 전파.
- usages 조회 실패 시 `confirmSettlement`가 전체 reject되어 0원 스냅샷이 잠기는 현상 방지.

### 3. 스냅샷 맵 전건 순회 (`db/partnerSettlements.ts:31-49`)
- 고정 `limit(200)` 제거 → `orderBy(FieldPath.documentId()).startAfter(lastId).limit(500)` 페이지네이션 루프로 변경하여 201번째 이후 파트너의 스냅샷도 전건 수집.
- `pSnap?.docs || []` SDK 존재 체크 삼항/옵셔널 폴백 삭제.

### 4. 월 요약 실패 전파 (`db/partnerSettlementExport.ts:96-103`)
- `catch {}` 블록을 삭제하여 상담 문서 get 중 오류 발생 시 월 요약 전체가 throw되도록 수정.
- 문서가 실제로 없는 경우(`snap?.exists === false`)에만 `unresolved.missing`으로 격리 분류.

### 5. 소유권 단일화 (`db/partnerPortal.ts:91-105`)
- 추천인 코드 문서가 존재하지 않을 경우 `TRPCError({ code: "NOT_FOUND" })`를 즉시 발생 (조회 생략 방지).
- `cd.partnerId || cd.ownerConsultationId || cd.ownerId || cd.code` 및 `code !== partnerId` 다중 체인을 완전히 도려내고, `cd.ownerPartnerId` 단일 필드만 `partnerId`와 엄격 대조.

### 6. 두 트랙 검증 (`db/partnerSettings.ts:130-138`)
- `getCommissionTable()`에서 원문 데이터를 정규화하기 전에 `track === "contract"` 및 `track === "referral"` 행이 모두 존재하는지 사전 검증.
- 하나라도 누락되면 `CommissionNotConfiguredError`(`SERVICE_UNAVAILABLE`) 발생.

### 7. `data?.()` 및 금지 패턴 정리 (`routers/partnerPortal.ts:50,53`)
- `data?.()` 호출을 `data()` 직접 호출로 전면 수정.
- 불필요한 SDK 메서드 존재 체크 패턴 제거.

---

## 3. 테스트 및 검증 결과

### ① Vitest Leaf C 전용 테스트 9종 (44/44 PASS — 3.57s)

```text
 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ✓ server/partnerPortal.summary.test.ts (3 tests) 10ms
 ✓ server/commission.tracks.test.ts (3 tests) 7ms
 ✓ server/partnerPortal.test.ts (8 tests) 56ms
 ✓ server/partnerReferrals.test.ts (4 tests) 9ms
 ✓ server/partnerSettlement.workflow.test.ts (4 tests) 10ms
 ✓ server/partnerSettlements.test.ts (3 tests) 30ms
 ✓ server/settlement.server-truth.test.ts (3 tests) 40ms
 ✓ server/pricing.validation.test.ts (3 tests) 12ms
 ✓ server/settlement.failclosed.test.ts (13 tests) 52ms

 Test Files  9 passed (9)
      Tests  44 passed (44)
   Start at  19:25:49
   Duration  3.57s (transform 2.02s, setup 157ms, collect 13.83s, tests 225ms, environment 2ms, prepare 3.36s)
```

### ② `settlement.failclosed.test.ts` 단독 실행 (<10초 규격 검증 — 34ms PASS)

```text
 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ✓ server/settlement.failclosed.test.ts (13 tests) 34ms

 Test Files  1 passed (1)
      Tests  13 passed (13)
   Start at  19:25:58
   Duration  2.59s (transform 513ms, setup 19ms, collect 1.81s, tests 34ms, environment 0ms, prepare 251ms)
```

- 13대 변형 테스트:
  - Variant 1: CMS 단가표 미설정 fail-closed
  - Variant 2: 스냅샷 부재 시 CSV 생성 fail-closed
  - Variant 3: 상담 조회 실패 시 미확인 격리
  - Variant 4: 재확정 멱등성 및 스냅샷 불변
  - Variant 5: 지점 매니저 월정산 조회 차단 (FORBIDDEN)
  - Variant 6: markPaid 페이지네이션 드레이닝 및 3페이지 reject 격리 (read-before-write, update-after-get 순서 위반 시 감지)
  - Variant 7: 지점/소유권 격리
  - Variant 8: getCommissionTable 2개 트랙(contract, referral) 부재 시 SERVICE_UNAVAILABLE
  - Variant 9: 월 요약 consult get reject 시 throw 전파
  - Variant 10: markPaid snapshot 없는 confirmed 문서 1건 시 throw 및 쓰기 0
  - Variant 11: markPaid 트랜잭션 내 get-after-write 순서 위반 방지 검증
  - Variant 12: getPartnerSettlementSnapshots 201건 페이지네이션 전건 수집
  - Variant 13: issueToken 소유권 단일 필드(ownerPartnerId) 검증

### ③ 금지 패턴 검사 (0건 달성)

```bash
git grep -n -E "startAfter \?|data\?\.\(\)|catch \{\}|catch \{ return \[\]|limit\(200\)" -- db/partnerSettlements.ts db/partnerSettlementExport.ts db/partnerPortal.ts db/partnerReferrals.ts routers/partnerPortal.ts
# Exit Code: 1 (0 matches found)
```

- `startAfter ?`: 0건
- `data?.()`: 0건
- `catch {}`: 0건
- `catch { return []`: 0건
- `limit(200)`: 0건

### ④ TypeScript 타입 검사 (`npx tsc --noEmit -p ..`)

- **Leaf C 대상 파일 TS 오류**: **0건**
- **타 Leaf(A2) 파일 오류 기록 (owns 밖이므로 미수정 유지)**:
  - `server/db/autoAssign.ts(170,54)`: `Property 'exists' does not exist on type 'QuerySnapshot<DocumentData, DocumentData>'.`
  - `server/routers/consultations.ts(10,29)`: `Cannot find module '../db/legal.js' or its corresponding type declarations.`

---

## 4. 인덱스 목록 (§4 요구사항)

다음 복합 인덱스는 `customer-home/firestore.indexes.json`에 반영이 필요합니다 (해당 파일은 Leaf C의 `owns` 밖이므로 본 리포트에 기재하여 인계합니다):

- **컬렉션**: `partnerSettlements`
  - **필드**: `yearMonth` (ASC), `status` (ASC)
  - **쿼리 용도**: `markPaid` 실행 시 `where("yearMonth", "==", ym).where("status", "==", "confirmed")` 고속 드레이닝 쿼리 지원.

---

## 5. 전체 하네스 실행 및 타 Leaf 상황 (`npm run harness`)

`npm run harness` 실행 결과:
- **전체 게이트**: 35개 중 28개 통과 (PASS)
- **실패 게이트 (7건)**: 전건 타 Leaf (A2) 미완성 파일 및 인덱스 설정 누락에 기인함:
  1. `TypeScript 엄격 컴파일`: `autoAssign.ts`, `consultations.ts` (Leaf A2)
  2. `단위 및 통합 테스트`: `consultations.ts`의 `../db/legal.js` 부재로 인한 임포트 크래시 (Leaf A2)
  3. `복합 쿼리 Firestore 인덱스 정의`: `appointments`, `consultationRequests`, `partnerSettlements`, `compliance_flags`
  4. `비제한 쿼리 방지`: `appointments in db/appointments.ts` (Leaf A2)
  5. `Firestore 쓰기 경로 undefined 방지`: `autoAssign.ts:54` (Leaf A2)
  6. `시나리오 1 (상담 락 소유권)`: `consultationLocks.ts` (Leaf A2)
  7. `시나리오 3 (팀장 강제 잠금 해제)`: `forceUnlockConsultation` (Leaf A2)

---

## 6. Git 상태 및 커밋 방침 확인

- **디스패치 정책**: "git commit 금지. 작업물은 워킹 트리에 둔다" 준수.
- **HEAD 상태**: 커밋을 생성하지 않았으며, 디스패치 기준 HEAD 상태를 유지함.
- `git status -uno`: 작업 트리에 `owns` 파일들이 정확히 수정된 상태로 대기 중.

# COWAY-BRANCH-GATE-B-MOCKS 검증 보고서

- **작업 일시**: 2026-09-14
- **목적**: B Leaf (`firebaseAuth` `auth_time` 항상 검사) 커밋 후 `auth_time`이 누락되어 `Please login (10001)`으로 실패하던 12개 테스트 파일 목에 `auth_time` 추가 및 원인 분리
- **작업 원칙**: 테스트 파일만 수정, 프로덕션/단언 변경 0, `auth_time` 외 라인 추가 0, 커밋 금지, push 금지

---

## 1. 12개 파일 Before / After PASS 현황

| 파일 경로 | Before PASS | After PASS | 전체 테스트 | 결과 | 비고 |
|---|:---:|:---:|:---:|:---:|---|
| `server/audit.viewer.test.ts` | 0 | 3 | 3 | **100% PASS** | `auth_time` 추가로 전건 통과 |
| `server/branch.isolation.test.ts` | 0 | 4 | 4 | **100% PASS** | `auth_time` 추가로 전건 통과 |
| `server/catalog.concurrency.test.ts` | 0 | 4 | 4 | **100% PASS** | `auth_time` 추가로 전건 통과 |
| `server/legal.test.ts` | 2 | 4 | 4 | **100% PASS** | `auth_time` 추가로 전건 통과 |
| `server/partner.auto-code.test.ts` | 0 | 3 | 3 | **100% PASS** | `auth_time` 추가로 전건 통과 |
| `server/rbac.manager-scope.test.ts` | 0 | 7 | 7 | **100% PASS** | `auth_time` 추가로 전건 통과 |
| `server/rbac.tier.test.ts` | 1 | 12 | 13 | 12 PASS / 1 FAIL | 비즈니스 로직(추천인 코드 소유권) 실패 1건 |
| `server/routers/admin.test.ts` | 0 | 11 | 11 | **100% PASS** | `auth_time` 추가로 전건 통과 |
| `server/routers/partnerSettlementRouter.test.ts` | 0 | 4 | 4 | **100% PASS** | `auth_time` 추가로 전건 통과 |
| `server/timeline.test.ts` | 0 | 4 | 4 | **100% PASS** | `auth_time` 추가로 전건 통과 |
| `server/idor.test.ts` | 3 | 3 | 4 | 3 PASS / 1 FAIL | 비즈니스 로직(issueToken 타임아웃) 실패 1건 |
| `server/authMe.test.ts` | 3 | 4 | 4 | **100% PASS** | `auth_time` 추가로 전건 통과 |
| **합계** | **9** | **63** | **65** | **63 PASS / 2 FAIL** | **+54개 테스트 통과** |

---

## 2. 잔여 실패 항목 상세 (auth_time 원인이 아닌 실패)

계약 명세에 따라 `auth_time` 원인이 아닌 실패는 임의로 수정하지 않고 원문 그대로 기록합니다.

| 파일 | 테스트명 | 오류 원문 첫 줄 |
|---|---|---|
| `server/rbac.tier.test.ts` | `RBAC Tier & Permission Security > A2: partnerPortal issueToken manager tier gate > blocks agent and allows manager` | `TRPCError: 해당 파트너 소유의 추천인 코드가 아닙니다.` |
| `server/idor.test.ts` | `IDOR & Public Procedure Lockdown (M34a) > Partner Portal issueToken privilege escalation prevention > (d) agent 권한으로 issueToken 호출 시 FORBIDDEN 에러 발생, manager는 성공` | `Error: Test timed out in 5000ms.` |

### 원인 분석
1. **`rbac.tier.test.ts:207`**: `issueToken` 시 내부에서 `referralCodeOwner(codeDoc) !== input.partnerId` 검증에 의해 `FORBIDDEN`이 발생함 (`auth_time` 인증은 통과함).
2. **`idor.test.ts:153`**: `agent` 권한으로 `issueToken` 호출 시 `auth_time` 주입 후 Firestore 네트워크 연결(목 미지원)로 5000ms 타임아웃 발생 (`auth_time` 미인증 에러 `Please login (10001)`이 아님).

---

## 3. verify 실행 결과 원문 (3줄)

```text
 Test Files  2 failed | 10 passed (12)
      Tests  2 failed | 63 passed (65)
   Duration  11.82s (transform 3.09s, setup 210ms, collect 69.73s, tests 5.29s, environment 3ms, prepare 3.82s)
```

---

## 4. git diff --stat 원문 (12개 파일)

```text
 customer-home/server/audit.viewer.test.ts                    | 3 +++
 customer-home/server/authMe.test.ts                          | 1 +
 customer-home/server/branch.isolation.test.ts                | 1 +
 customer-home/server/catalog.concurrency.test.ts             | 2 ++
 customer-home/server/idor.test.ts                            | 1 +
 customer-home/server/legal.test.ts                           | 1 +
 customer-home/server/partner.auto-code.test.ts               | 2 ++
 customer-home/server/rbac.manager-scope.test.ts              | 1 +
 customer-home/server/rbac.tier.test.ts                       | 1 +
 customer-home/server/routers/admin.test.ts                   | 2 +-
 customer-home/server/routers/partnerSettlementRouter.test.ts | 2 +-
 customer-home/server/timeline.test.ts                        | 2 +-
 12 files changed, 16 insertions(+), 3 deletions(-)
```

---

## 5. 추가 행 auth_time 무결성 검증

명령어:
```bash
git diff -- customer-home/server/audit.viewer.test.ts customer-home/server/branch.isolation.test.ts customer-home/server/catalog.concurrency.test.ts customer-home/server/legal.test.ts customer-home/server/partner.auto-code.test.ts customer-home/server/rbac.manager-scope.test.ts customer-home/server/rbac.tier.test.ts customer-home/server/routers/admin.test.ts customer-home/server/routers/partnerSettlementRouter.test.ts customer-home/server/timeline.test.ts customer-home/server/idor.test.ts customer-home/server/authMe.test.ts | grep "^+" | grep -v "^+++" | grep -vc "auth_time"
```
- **결과**: `0` (auth_time 외 추가 줄 없음 100% 확인)

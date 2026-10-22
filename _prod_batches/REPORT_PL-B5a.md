# REPORT: PL-B5a — 상담 처리 무결성 1묶음 (지점장 집계 · 용량 설정 검증)

## 1. 수정한 파일 목록 (owns 대조)

- `customer-home/shared/roles.ts` (owns) — `FIELD_STAFF_ROLES` 추가, `CONSULTATION_ROLES`에 `branch_manager` 추가
- `customer-home/shared/roles.test.ts` (owns) — `FIELD_STAFF_ROLES`, `CONSULTATION_ROLES` 배열 단언 추가
- `customer-home/server/db/attendance.ts` (owns) — `listOnDutyAgents` 내 users 쿼리 `["agent", "manager"]`를 `FIELD_STAFF_ROLES`로 교체
- `customer-home/server/db/opsDashboardLoad.ts` (owns) — users 쿼리 `["agent", "manager"]`를 `FIELD_STAFF_ROLES`로 교체
- `customer-home/server/db/opsDashboard.ts` (owns) — 후처리 필터 `FIELD_STAFF_ROLES.includes`로 교체
- `customer-home/server/db/analyticsLeads.ts` (owns) — 후처리 필터 및 users 쿼리 `FIELD_STAFF_ROLES` 교체, `params.branchId` 조건 추가
- `customer-home/server/opsDashboard.test.ts` (owns) — 지점장 포함으로 기대값 갱신
- `customer-home/server/staffRoles.branchManager.test.ts` (owns) — 세 함수 `role in` 지점장 포함, branchId 조건, 지점장 결과 잔존, 타 지점 격리 신규 시험 3건
- `customer-home/server/routers/capacity.ts` (owns) — `saveLimits` `runTransaction` 원자적 검증 CAS (`warnPercent < criticalPercent`), `beforeJson`/`afterJson` 전화번호 마스킹, 감사 실패 시 `console.error`
- `customer-home/server/capacity/capacity.test.ts` (owns) — `firestore.doc` 모의 추가
- `customer-home/server/capacity/saveLimits.validation.test.ts` (owns) — `saveLimits` 불변식 위반 거부, 동시 부분 갱신 불변식 방어, 마스킹, 감사 예외 격리 신규 시험 8건
- `customer-home/server/repo/tx-ledger.json` (owns) — `server/routers/capacity.ts#saveLimits.mutation@0#1` 원장 항목 추가
- `_prod_batches/REPORT_PL-B5a.md` (owns) — 본 보고서

## 2. 항목별 판정

### [Task 1] 지점장 집계 (PL-B5a-1) — PASS
- `shared/roles.ts`: `FIELD_STAFF_ROLES: UserRole[] = ["agent", "manager", "branch_manager"]` 정의 및 `CONSULTATION_ROLES` 3번째 위치에 `"branch_manager"` 추가 (agent, manager, branch_manager, president, super_admin).
- `server/db/attendance.ts:109`, `server/db/opsDashboardLoad.ts:61`, `server/db/analyticsLeads.ts:146` 3곳의 `["agent", "manager"]`를 `FIELD_STAFF_ROLES`로 교체.
- `server/db/analyticsLeads.ts` `getReportsAnalytics`: `params.branchId` 있을 때 users 쿼리에 `.where("branchId", "==", params.branchId)` 추가하여 타 지점 직원/지점장 누출 차단.
- `server/db/opsDashboard.ts:34` 및 `server/db/analyticsLeads.ts:68` 후처리 필터: `!FIELD_STAFF_ROLES.includes(u.role)`로 교체.
- 신규 시험 `server/staffRoles.branchManager.test.ts` 3건 작성 및 통과.
- `scripts/check-rbac-parity.mjs` 검사 통과:
```
✅ [check-rbac-parity] PASS: 모든 라우트 화면-API 등급 정합 (화면 등급 <= API 등급 100%)
```

#### `grep -rn '\["agent", "manager"\]\|\["agent","manager"\]' server shared` 결과
수정 대상 3곳은 모두 `FIELD_STAFF_ROLES`로 교체 완료됨. 3곳 외 남은 파일 및 줄(계약에 따라 수정하지 않음):
- `customer-home/server/leadInbox.test.ts:32`
- `customer-home/server/partnerOps.m4.test.ts:71`
- `customer-home/server/routers/admin.ts:66`
- `customer-home/server/routers/admin.ts:117`
- `customer-home/server/routers/partnerAdmin.ts:109`

#### `opsDashboard.test.ts` 기존 단언 전후 표기
- 변경 전:
  ```ts
  it("② 대표·개발자·지점장·pending 배정 건은 순위에 없음, 배정 0 상담원은 맨 아래에 있음, assignedToUserId 만 있는 건도 집계", () => {
    ...
    expect(agentIds).toEqual(["ag1", "mgr1", "ag2"]);
    expect(agentIds).not.toContain("bm");
  ```
- 변경 후:
  ```ts
  it("② 대표·개발자·pending 배정 건은 순위에 없음, 지점장 배정 건은 순위에 포함, 배정 0 상담원은 맨 아래에 있음, assignedToUserId 만 있는 건도 집계", () => {
    ...
    expect(agentIds).toEqual(["ag1", "mgr1", "bm", "ag2"]);
    expect(agentIds).toContain("bm");
  ```

---

### [Task 2] 용량 설정 검증·감사 (PL-B5a-2) — PASS
- `customer-home/server/routers/capacity.ts`:
  - `firestore.runTransaction` 내에서 `firestore.doc("systemConfigs/capacityLimits")` 읽기.
  - `effective = { ...DEFAULT_CAPACITY_LIMITS, ...(currentData ?? {}), ...input }` 기준 `warnPercent < criticalPercent` 검증.
  - 위반 시 `TRPCError BAD_REQUEST("경고 기준은 위험 기준보다 낮아야 합니다.")` throw (쓰기 및 감사 0회).
  - 통과 시 `tx.set(docRef, payload, { merge: true })`.
  - `createAuditLog`: `beforeJson: maskConfigPayload(beforeDocData)`, `afterJson: maskConfigPayload(payload)`. `capacityAlertPhone`은 `maskPhoneNumber`로 마스킹되어 원문 전화번호 노출 차단.
  - 감사 실패 시 응답을 깨지 않고 `console.error("[capacity] audit failed")` 로깅 (값 출력 없음).
- `tx-ledger.json`: `server/routers/capacity.ts#saveLimits.mutation@0#1` 항목 등록 및 `node scripts/db/tx-ledger-check.mjs` 통과 (101개 사이트 일치).
- 신규 시험 `server/capacity/saveLimits.validation.test.ts` 8건 전건 통과.

---

## 3. verify 명령 실제 실행 결과 (exit code 0)

명령: `cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness`
Exit code: 0

```text
  ✅ PASS : 관리자 도움말 원장·낡음 (check-admin-help)
  ✅ PASS : 정의 안 된 CSS 클래스 게이트 (check-css-classes)
  ⚠️  SKIP(레인 결과 — 배포 전 별도) : 관리자 운영 실주행 게이트 (check-admin-live)
  ⚠️  SKIP(레인 결과 — 배포 전 별도) : 화면별 Firestore 읽기 예산 (reads-budget)
  ✅ PASS : ds-copy-parity (두 앱 복사본 쌍 바이트 동일)
  ✅ PASS : ds-policy (저장소 이중화 등급표)
  ✅ PASS : ds-project-pinned (프로젝트 ID 고정)
  ✅ PASS : ds-public-writes (공개 쓰기 전수표)

📌 새 고객 사이트 가드
  ✅ PASS : index 해시 일치
  ✅ PASS : 관리자 주소 노출 0 (check-admin-path-leak)
  ✅ PASS : 스토어 한글 하드코딩 0 (check-store-korean)
  ✅ PASS : 스토어 금지어 0
  ✅ PASS : 스토어 import 금지
  ✅ PASS : Firestore 규칙 — 상점 컬렉션 클라이언트 차단
  ✅ PASS : 게이트 배선 검사

📌 2계층: 비즈니스 산식 & 보안 가드
  ✅ PASS : 파트너스 3.3% 원천징수 정밀 산식 (computeReferralPayout)
  ✅ PASS : 4-Tier Stealth RBAC 권한 매트릭스 (trpc.ts)
  ✅ PASS : 무인증 요청 차단 (런타임 tRPC 호출)
  ✅ PASS : PIPA 전화번호 마스킹 (maskPhoneNumber)
  ✅ PASS : 렌탈 견적 산식 (computeRentalQuote)

📌 3계층: 실무 라이프사이클 E2E 시뮬레이터
  ✅ PASS : 시나리오 1: 상담 락 소유권 및 15분 Stale-Lock 타임아웃 검증
  ✅ PASS : 시나리오 2: 30일 추천인 쿠키 귀속 및 커미션 실제 산식 연동
  ✅ PASS : 시나리오 3: 팀장 강제 잠금 해제 및 WORM 감사로그 검증

------------------------------------------------------------
📊  검증 결과: 총 62개 게이트 중 62개 통과 / 0개 실패 (소요 시간: 233.65초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

## 4. 미처리 항목 / 범위 밖 발견 사항
- 미처리 항목: 없음 (100% 구현 및 통과 완료)
- 범위 밖 미수정 항목:
  - `grep`으로 발견된 `server/routers/admin.ts:66,117`, `server/routers/partnerAdmin.ts:109`, `server/leadInbox.test.ts:32`, `server/partnerOps.m4.test.ts:71`의 `["agent", "manager"]`는 PLAN.md 지침에 따라 수정하지 않음.

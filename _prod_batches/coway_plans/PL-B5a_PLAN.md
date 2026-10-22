---
intent: PL-B5a — 상담 처리 무결성 1묶음(S 2건, 항목별 판정). ① 지점장(branch_manager)이 상담을 처리하는데 근무자·운영 대시보드·리포트 집계에서 빠지는 문제 ② 용량 경보 설정이 경고≥위험 값을 받아 경고 구간이 사라지고, 감사에 이전 값이 없는 문제.
risk: low
owns:
  - customer-home/server/db/attendance.ts
  - customer-home/server/db/opsDashboardLoad.ts
  - customer-home/server/db/opsDashboard.ts
  - customer-home/server/repo/tx-ledger.json
  - customer-home/server/db/analyticsLeads.ts
  - customer-home/shared/roles.ts
  - customer-home/shared/roles.test.ts
  - customer-home/server/attendance.test.ts
  - customer-home/server/attendance.scope.test.ts
  - customer-home/server/onDutyAgents.dedupe.test.ts
  - customer-home/server/opsDashboard.test.ts
  - customer-home/server/opsDashboard.route.test.ts
  - customer-home/server/analyticsLeads.test.ts
  - customer-home/server/analyticsLeads.nodata.test.ts
  - customer-home/server/staffRoles.branchManager.test.ts
  - customer-home/server/routers/capacity.ts
  - customer-home/server/capacity/capacity.test.ts
  - customer-home/server/capacity/saveLimits.validation.test.ts
  - _prod_batches/REPORT_PL-B5a.md
owns_source: 클로드 확인(main 028fcbf) — users 쿼리 역할 고정 3곳 `where("role","in",["agent","manager"])`: server/db/attendance.ts:108(listOnDutyAgents), server/db/opsDashboardLoad.ts:61, server/db/analyticsLeads.ts:146 / shared/roles.ts:30-35 CONSULTATION_ROLES 에 branch_manager 없음(소비처 server/_core/roles.ts 재노출, scripts/check-rbac-parity.mjs 가 import) / 상담 처리 권한 agentProcedure(server/_core/trpc.ts:105)는 branch_manager 포함 / server/routers/capacity.ts:8-19 saveLimitsInputSchema 에 warn<critical 검증 없음, :50-60 afterJson=payload 만(beforeJson 없음)·감사 실패 `.catch(() => null)` 로 무음, 평가 server/capacity/capacityMetrics.ts:59-60 은 critical 우선. 시험 파일 목록은 `ls server | grep -iE "attendance|analyticsLeads|opsDashboard|onDuty"` 로 열거.
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-B5a — 지점장 집계 · 용량 설정 검증

## 공통 규칙
1. 재해석 금지. owns 밖 수정 금지. 미커밋 변경 원복 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지.
2. **명령 실행**: 시작 전 기준선 하네스를 돌리지 마라. 모든 명령은 동기로 끝까지 기다린다 — 백그라운드로 넘어가면 command_status 로 끝날 때까지 확인. "기다리는 중"으로 끝내기 금지.
3. **실패하는 시험 먼저**.
4. 커밋은 항목별(`fix(coway): PL-B5a-<번호> …`), 마지막 REPORT(verify 출력 원문 끝 30줄·항목별 판정).
5. 시험을 속이지 마라: 기존 expect 삭제 금지(역할 배열 기대값이 바뀌면 고치되 REPORT 에 전후 표기), 목에 맞춘 존재 분기 금지.

## 할 일
1. **지점장 집계**: shared/roles.ts 에 `export const FIELD_STAFF_ROLES: UserRole[] = ["agent", "manager", "branch_manager"]` 를 추가하고 CONSULTATION_ROLES 에 `"branch_manager"` 를 추가(순서: agent, manager, branch_manager, president, super_admin). 위 3곳의 `["agent","manager"]` 를 `FIELD_STAFF_ROLES` 로 교체(그 외 조건 — branchId·limit·테스트계정 제외·중복 제거 — 은 그대로). **지점 범위**: server/db/analyticsLeads.ts getReportsAnalytics 의 users 쿼리(:146)는 지금 branchId 조건이 없다 — `params.branchId` 가 있으면 `.where("branchId", "==", params.branchId)` 를 추가한다(리드 쿼리 :140 과 같은 조건, 다른 지점 지점장·직원이 행으로 새지 않게). **후처리 필터 2곳도 같이**: server/db/opsDashboard.ts:34 `if (u.role && u.role !== "agent" && u.role !== "manager") continue;` 와 server/db/analyticsLeads.ts:68 같은 조건을 `if (u.role && !FIELD_STAFF_ROLES.includes(u.role)) continue;` 로(쿼리만 바꾸면 여기서 다시 탈락한다). 기존 시험이 지점장 제외를 단언하면(opsDashboard.test.ts 등) 지점장 포함으로 기대값을 바꾸고 REPORT 에 전후. `grep -rn '\["agent", "manager"\]\|\["agent","manager"\]' server shared` 결과를 REPORT 에 붙이고, 3곳 외에 남은 것은 고치지 말고 파일:줄만 적는다.
   - 시험: 새 `server/staffRoles.branchManager.test.ts` — 세 함수 각각 users 쿼리 목에 들어간 `role in` 값이 branch_manager 를 포함하는지, branchId 를 주면 branchId 조건이 여전히 걸리는지, **결과에 지점장이 실제로 남는지**(이름 "김지점장" 지점장에게 배정 2건 → 운영 대시보드·리포트 상담원 행에 그 이름·배정 2, 배정 0건 지점장도 행 존재) / 리포트를 강남 branchId 로 조회하면 부산 지점장·직원 행 없음(이름·이메일 미포함). shared/roles.test.ts 에 FIELD_STAFF_ROLES·CONSULTATION_ROLES 의 정확한 배열 단언. `node scripts/check-rbac-parity.mjs` 통과 출력.
2. **용량 설정 검증·감사**: capacity.ts saveLimits — ① `firestore.runTransaction` 안에서 tx.get(systemConfigs/capacityLimits) → `effective = { ...DEFAULT_CAPACITY_LIMITS(server/capacity/capacityMetrics.ts:32, import 만), ...현재 문서, ...입력 }` 의 `warnPercent < criticalPercent` 검사 → 위반이면 `TRPCError BAD_REQUEST("경고 기준은 위험 기준보다 낮아야 합니다.")`(set·감사 0회) → 통과면 tx.set(payload, { merge: true }). tx-ledger.json 에 사이트 `server/routers/capacity.ts#saveLimits#1` 항목을 기존 형식으로 추가(raceTest 는 아래 동시 시험 이름) ② 감사에 `beforeJson: 현재 문서(없으면 null)` 추가 — **beforeJson·afterJson 모두 capacityAlertPhone 은 maskPhoneNumber(shared/pii.ts) 로 가린 값**(원문 금지, 감사 로그 화면·CSV 에 그대로 나간다) ③ 감사 실패는 지금처럼 응답을 깨지 않되 `console.error("[capacity] audit failed")` 를 남긴다(값 출력 금지).
   - 새 시험 `server/capacity/saveLimits.validation.test.ts`: warn 80/critical 70 → BAD_REQUEST·set 0회 / warn==critical → 거부 / 저장된 critical 70 에 warn 75 만 보냄 → 거부 / 문서 없음 + warn 95 단독(기본 critical 과 결합) → 거부 / warn 60·critical 90 → 통과·감사 beforeJson 이 이전 문서 / 동시 부분 갱신(현재 70/90 에서 warn=85 와 critical=80 이 같은 스냅샷을 읽음 — 트랜잭션 재시도 목) → 둘 다 성공해 85/80 이 되는 일 없음 / 저장된 capacityAlertPhone "01012345678" → before·after 감사 JSON 에 원문 없음 / 감사 reject → 응답 success·console.error 1회.


## 하지 마라 / 해도 된다
- 하지 마라: 락(consultationLocks)·updateConsultationRequest·unmask·claimLead 수정(후속 B5 계약), capacityMetrics.ts 수정, 인덱스 파일 수정.
- 해도 된다: 위 시험 파일 생성·수정, 기존 시험의 역할 배열 기대값 갱신.

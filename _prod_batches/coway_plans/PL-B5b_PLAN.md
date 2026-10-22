---
intent: PL-B5b — 리드 운영 권한·감사 보강. 범용 수정 프로시저가 상태·단계 전이 규칙을 건너뛰어 완료·취소 건을 '신규'로 되돌릴 수 있고, 상담원이 '선점' 버튼으로 다른 담당자의 리드를 가져갈 수 있으며(배정 변경은 팀장 이상인데 선점은 검사 없음), 선점 감사 기록이 트랜잭션 밖이라 실패 시 기록 없이 담당자만 바뀌고, 연락처 열람은 사유가 기본값으로 채워지고 횟수 제한이 없다.
risk: high
owns:
  - customer-home/server/procedures/updateConsultationRequest.ts
  - customer-home/server/routers/leadInbox.ts
  - customer-home/server/routers/adminOps.ts
  - customer-home/server/leadOps.b5b.test.ts
  - customer-home/server/repo/tx-ledger.json
  - customer-home/server/adminOps.assign.test.ts
  - customer-home/server/agent/agentConsentGuard.test.ts
  - customer-home/server/auditLogs.coverage.test.ts
  - customer-home/server/branch.isolation.routers.test.ts
  - customer-home/server/branch.isolation.routers2.test.ts
  - customer-home/server/branch.isolation.routers3.test.ts
  - customer-home/server/consultationLocks.test.ts
  - customer-home/server/db/contractedAt.writers.test.ts
  - customer-home/server/idm2b.test.ts
  - customer-home/server/idm2b2.test.ts
  - customer-home/server/leadDrawer2.static.test.ts
  - customer-home/server/leadInbox.test.ts
  - customer-home/server/leadInbox.updateStage.test.ts
  - customer-home/server/partnerExclusion.routes.test.ts
  - customer-home/server/portal.reissue.test.ts
  - customer-home/server/referralTracking.test.ts
  - customer-home/scripts/admin-qa/scenarios/journey.mjs
  - customer-home/scripts/admin-qa/scenarios/write-safe-adminOpsApi.mjs
  - customer-home/scripts/admin-qa/scenarios/write-safe-crm.mjs
  - _prod_batches/REPORT_PL-B5b.md
owns_source: 클로드 확인(서브 조사 + 원문, main ef6ed4d) — server/routers/adminOps.ts:96 updateConsultationRequest(firebaseAgentProcedure) zod 가 status·leadStage 를 직접 받고 실행부 server/procedures/updateConsultationRequest.ts(165줄, :43 트랜잭션, :63-110 candidateUpdate 에 그대로)는 전이 검사 0건 — 상태 규칙 shared/consultationTransitions.ts:25 canStatusTransition, 단계 규칙 shared/leadStage.ts:88 assertTransition(leadInbox.updateStage :83 이 쓰는 것) / 클라이언트 호출은 AdminLeadDetailDrawer.tsx:138 하나(assigneeId·assigneeName 만) / server/routers/leadInbox.ts:149-172 claimLead(183줄): 트랜잭션 안에서 assigneeId 덮어쓰기, 기존 담당자 검사 없음, 감사 createAuditLog(lead.claim) 는 :170 트랜잭션 밖 / 배정 권한 server/db/assignPermission.ts:16 canChangeAssignee(팀장 이상 true, 그 아래는 같은 담당자일 때만) / adminOps.ts:77-95 unmaskConsultationPhone(171줄): reason `.default("상담 및 안내 전화 발신")`, 횟수 제한 없음 — 클라이언트는 AdminLeadDetailDrawer.tsx:153·180, PartnerLeadDetailPanel.tsx:142 모두 reason 을 보낸다 / 횟수 제한 헬퍼 server/rateLimit.ts assertRateLimit(key, { maxRequests, windowMs }) 초과 시 TOO_MANY_REQUESTS / 트랜잭션 감사 server/db/txAudit.ts:5 txAuditLog(tx, id, entry) / 시험 열거: `grep -rlE "updateConsultationRequest|claimLead|unmaskConsultationPhone|leadInbox\.updateStage|updateStage" customer-home/server --include=*.test.*`.
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-B5b — 리드 전이·선점·열람 보강

## 공통 규칙
1. 재해석 금지. owns 밖 수정 금지. 미커밋 변경 원복 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. 클라이언트 화면 변경 없음.
2. **명령 실행**: 시작 전 기준선 하네스를 돌리지 마라. 모든 명령은 동기로 끝까지 기다린다 — 백그라운드로 넘어가면 command_status 로 끝날 때까지 확인. "기다리는 중"으로 끝내기 금지.
3. **실패하는 시험 먼저**(새 시험은 새 파일 `server/leadOps.b5b.test.ts`). 200줄 규칙(leadInbox.ts 183줄 — 넘으면 **트랜잭션 호출(firestore.runTransaction)은 leadInbox.ts claimLead 안에 그대로 두고**, 트랜잭션 밖 순수 판정(현재 담당자 계산·잠금 나이 판정)만 server/db/ 의 새 파일로 옮겨라 — tx-ledger 사이트 `server/routers/leadInbox.ts#claimLead…` 가 그대로 유지되게. 새 파일은 owns 에 있는 것으로 보고 REPORT 에 적어라).
4. 커밋은 항목별(`fix(coway): PL-B5b-<번호> …`), 마지막 REPORT(verify 출력 원문 끝 30줄·항목별 판정).
5. 시험을 속이지 마라: 기존 expect 삭제 금지(목 체인 갱신은 의미 유지), 목에 맞춘 SDK 메서드 존재 분기 금지.
6. 한글은 파일 편집 도구로 쓰고 셸로 쓰지 마라. 커밋 전 diff 에 `??` 깨짐이 없는지 확인.

## 할 일
1. **범용 수정의 전이 검사**: updateConsultationRequest.ts 트랜잭션 안에서 다시 읽은 current 기준으로 — `input.status` 가 있고 `current.status ?? "new"` 와 다르면 `canStatusTransition(prev, next)` 가 false 일 때 `TRPCError BAD_REQUEST("허용되지 않는 상태 변경입니다: <prev> → <next>")` / `input.leadStage` 가 있으면 prev 는 `current.leadStage` 가 null·undefined 일 때만 `"new"`, 그 외에는 그 값 그대로 — prev 가 shared/leadStage.ts `LEAD_STAGES` 에 없으면(`""`·공백·미등록 값) `TRPCError BAD_REQUEST("현재 단계 값이 올바르지 않습니다. 관리자에게 문의하세요.")`(assertTransition 은 미등록 현재값이면 그냥 통과하므로 이 검사가 먼저다), prev 와 next 가 다르면 `assertTransition(prev, next)`(던지는 오류는 BAD_REQUEST TRPCError 로 바꿔 던진다). 같은 값이면 검사 없이 통과(지금처럼 diff 에서 빠짐). 기존 agent_pending_confirmation CONFLICT(:75-83) 검사가 먼저다(순서 유지). 거부 시 tx.update·감사 0회.
   - 시험: completed → new 거부·쓰기 0 / new → contacted 통과 / 같은 status 재전송 통과·쓰기 diff 없음 / leadStage won → new 거부 / new → won 거부 / new → qualified 통과 / 현재 leadStage `""`·`"   "`·`"bogus"` 에서 won → BAD_REQUEST·쓰기 0 / 현재 leadStage 없음(undefined)에서 qualified → 통과 / agent_pending_confirmation 건에 status → 지금처럼 CONFLICT(BAD_REQUEST 아님).
2. **선점 권한·감사 원자화**(claimLead): 트랜잭션 안에서 현재 담당자 = `assigneeId`·`assignedToUserId` 를 각각 String 으로 trim 한 뒤 **첫 번째 비어 있지 않은 값**(`??` 금지 — `{ assigneeId: "", assignedToUserId: "agent-B" }` 는 agent-B, server/leadAccessHelpers.ts:19 leadAssigneeOf 와 같은 우선순위)이 있고 actor 와 다르면 `canChangeAssignee({ actorRole: ctx.user?.role, actorId, currentAssigneeId, nextAssigneeId: actorId })` 가 false 일 때 `TRPCError FORBIDDEN("다른 담당자에게 배정된 상담입니다. 팀장에게 재배정을 요청하세요.")`(팀장 이상은 지금처럼 가져갈 수 있다 — 감사 afterJson 에 `previousAssigneeId` 추가). 담당자가 없거나 본인이면 지금처럼. 감사는 트랜잭션 밖에서 미리 받은 `auditLogs.doc().id` 로 **같은 트랜잭션 안에서** `txAuditLog(tx, id, { action: "lead.claim", ... 지금 :170 의 필드 그대로 + previousAssigneeId })`, :170 의 createAuditLog 호출은 지운다. tx-ledger.json 의 claimLead 항목 줄 번호가 바뀌면 tx-ledger-check 가 요구하는 대로 갱신(항목 추가·삭제는 하지 마라 — 같은 runTransaction 사이트다).
   - 시험: 다른 상담원 담당 리드를 상담원이 선점 → FORBIDDEN·tx.update 0·감사 0 / `{ assigneeId: "", assignedToUserId: "agent-B" }`·`{ assigneeId: "  ", assignedToUserId: "agent-B" }` 를 상담원 A 가 선점 → FORBIDDEN / `{ assigneeId: "agent-A", assignedToUserId: "agent-B" }` 를 A 가 → 성공(첫 값 우선) / 같은 상황 팀장 → 성공, 감사 previousAssigneeId 기록 / 담당자 없음 → 성공 / 본인 담당 → 성공 / 감사 쓰기가 트랜잭션 안에서 실패 → 담당자 미변경(목 트랜잭션은 커밋 시점에만 반영) / 기존 15분 잠금 CONFLICT 단언 유지 / 트랜잭션 밖 createAuditLog 호출 0회.
3. **연락처 열람 사유·횟수**(unmaskConsultationPhone): reason 을 `z.string().trim().min(2).max(255)`(기본값 제거 — 클라이언트 3곳은 이미 보낸다). 접근 검사(assertLeadAccessById) 뒤, 복호화 전에 `assertRateLimit(\`unmask:${actorId}\`, { maxRequests: 30, windowMs: 60 * 60 * 1000 })`(사람 기준 시간당 30회). 감사 기록이 실패하면 전화번호를 돌려주지 않는다(지금처럼 await 후 반환 — 순서 유지).
   - 시험: reason 없음 → 입력 거부 / `" a "` → 거부 / 정상 사유 → 성공·감사 afterJson.reason 이 trim 된 값 / 같은 사람 31번째 → TOO_MANY_REQUESTS·복호화·감사 0회(resetRateLimitForTests 사용) / 다른 사람은 별도 한도 / 감사 실패 → 오류·phone 반환 없음.

4. **QA 시나리오 정합**(실행은 하지 마라 — 원문 대조만): scripts/admin-qa/scenarios/journey.mjs:185 는 신규 상담(leadStage "new")을 `updateConsultationRequest({ leadStage: "won" })` 로 바로 올린다 — 허용 표상 new → won 은 거부되므로 `consulting` 을 먼저 보낸 뒤 `won` 을 보내는 두 호출로 바꾼다. write-safe-adminOpsApi.mjs:64(status "contacted")·write-safe-crm.mjs:114(claimLead)는 시드 리드의 현재 status·담당자와 QA 계정 역할을 원문으로 확인해 새 규칙에 걸리면 같은 방식(허용 경로 경유)으로 고치고, 안 걸리면 손대지 말고 REPORT 에 근거를 적는다.

5. **(2라운드 보강) 트랜잭션 안 재검사·담당 필드 동기화**:
   - updateConsultationRequest·claimLead 두 트랜잭션 모두, tx.get 으로 다시 읽은 문서에 `assertLeadAccess(ctx.user, { ...그 문서 데이터, id })`(server/leadAccessHelpers.ts:45 — 순수 함수)를 **쓰기 전에** 다시 호출한다(트랜잭션 밖 assertLeadAccessById 는 그대로 둔다). 사전 검사 뒤 문서가 다른 지점으로 옮겨졌으면 트랜잭션 안에서 거부되고 쓰기·감사 0회.
   - claimLead 성공 시 tx.update 에 `assigneeId: actorId` 와 함께 **`assignedToUserId: actorId`** 도 쓴다(레거시 필드가 이전 담당자를 계속 가리켜 server/db/leadInbox.ts:42-52·server/routers/leadTimeline.ts:103-110 의 레거시 조회로 이전 담당자가 계속 열람하는 것 방지).
   - 시험: 사전 조회는 A지점, 트랜잭션 재조회는 B지점(목이 두 번째 읽기에서 branchId 를 바꿈)인 문서를 A지점 상담원이 수정·선점 → 거부·tx.update 0·감사 0 / 팀장이 `{ assigneeId: "agent-B", assignedToUserId: "agent-B" }` 리드를 선점 → tx.update 인자에 assigneeId·assignedToUserId 모두 팀장 id.

## 하지 마라 / 해도 된다
- 하지 마라: 클라이언트 파일 수정, leadInbox.updateStage 변경, 잠금(consultationLocks) 로직 변경, canChangeAssignee·전이 표(consultationTransitions.ts·leadStage.ts) 수정, intake.revealSensitive 변경, 횟수 한도 값 변경.
- 해도 된다: owns 시험의 목에 runTransaction·tx.create/set 추가, assertRateLimit 목 대신 실제 인메모리 한도 사용.

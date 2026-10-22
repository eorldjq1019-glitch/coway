---
intent: PL-B7b2 — 파트너 지원 접수 중복·순서 정리. 같은 사람이 30일 안에 다시 지원하면(멱등 키가 다르면) 새 리드가 또 생겨 담당자가 같은 지원자를 두 번 연락하고, 같은 키 재시도도 배정 조회 3회를 먼저 돈 뒤에야 기존 문서를 돌려주며, 설문 없음 오류가 일반 Error 라 500 으로 나가고, 운영자 알림 기본 역할이 고객앱과 다르다.
risk: medium
owns:
  - partners-recruiting/server/db/core.ts
  - partners-recruiting/server/db/leadReapply.ts
  - partners-recruiting/server/leadReapply.test.ts
  - partners-recruiting/shared/collections.ts
  - partners-recruiting/server/db/leadNotification.ts
  - partners-recruiting/server/leadNotification.test.ts
  - partners-recruiting/server/routers.ts
  - partners-recruiting/server/leadReapply.router.test.ts
  - partners-recruiting/server/db/operationsSurveys.ts
  - partners-recruiting/server/operationsSurveys.notFound.test.ts
  - partners-recruiting/server/idempotency.test.ts
  - partners-recruiting/server/tokenAtRest.test.ts
  - partners-recruiting/server/tokenAtRest.reRequest.test.ts
  - partners-recruiting/server/cmsStatus.test.ts
  - partners-recruiting/server/operationsSurveys.expiry.test.ts
  - partners-recruiting/server/portalExpiry.test.ts
  - partners-recruiting/server/_core/errorFormat.test.ts
  - partners-recruiting/server/leadFlow.idempotent.test.ts
  - partners-recruiting/server/leadFlow.parity.test.ts
  - _prod_batches/REPORT_PL-B7b2.md
owns_source: 클로드 확인(서브 조사 + 원문, main ef6ed4d) — partners-recruiting/server/db/core.ts:94-150 createConsultation: 출근자(:109)·직원(:112)·활성 리드 count(:114) 조회로 배정을 먼저 정한 뒤 :117 createConsultationCore 가 문서 id=idempotencyKey 로 get→있으면 기존 결과(토큰 복호화) 반환→없으면 create(customer-home/shared/consultationCore.ts:139-183, PL-B7a 후 partners-recruiting/shared/consultationCore.ts 사본) — 같은 키 재시도도 배정 조회 3회를 먼저 돈다 / 같은 전화 중복 검사 없음(phoneHash 는 :121 tryComputePhoneHash 로 저장만, 키 미설정이면 null) / 고객앱의 같은 전화 30일 판정 customer-home/server/db/autoAssign.dedup.ts:53-129(phoneHash== + createdAt>=30일전 limit 10, leadKind 로 partner_application 끼리만, 기존 문서에 reopenedAt·reopenCount·reapplyCount·duplicateOf 갱신) — 해시는 같은 알고리즘(customer-home/shared/phoneHash.ts computePhoneHashWithKey, leadCrypto.ts:48 도 같은 함수) / 색인 phoneHash ASC + createdAt ASC 는 루트 firestore.indexes.json 에 이미 있음 / operationsSurveys.ts:45 `throw new Error("설문 정보를 찾을 수 없습니다.")` → routers.ts:144 public.submitSurvey / core.ts:156 createOperatorNotification targetRoles 기본값 ["agent","manager","president","super_admin"], PL-B7b1 이 server/db/leadNotification.ts 에 LEAD_NOTIFICATION_ROLES(5개) 를 만든다. 시험 열거: `grep -rln "db/core\|operationsSurveys\|createConsultation" partners-recruiting/server --include=*.test.*` + leadFlow 2개. **PL-B7a·PL-B7b1 합류 후 출발.**
verify: cd partners-recruiting && npm run check && npm run harness && npm test && npm run build
attempt: 1
open:
  - none
---

# PL-B7b2 — 파트너 지원 재신청 병합·멱등 우선

## 공통 규칙
1. 재해석 금지. owns 밖 수정 금지. 미커밋 변경 원복 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지.
2. **명령 실행**: 시작 전 기준선 시험을 돌리지 마라. 모든 명령은 동기로 끝까지 기다린다 — 백그라운드로 넘어가면 command_status 로 끝날 때까지 확인. "기다리는 중"으로 끝내기 금지.
3. **실패하는 시험 먼저**. 200줄 규칙 — core.ts 는 198줄이다, 새 로직은 새 파일 leadReapply.ts 에 두고 core.ts 는 호출만(core.ts 200줄 이하 유지).
4. 커밋은 항목별(`fix(coway): PL-B7b2-<번호> …`), 마지막 REPORT(verify 출력 원문 끝 30줄·항목별 판정).
5. 시험을 속이지 마라: 기존 expect 삭제 금지, 목에 맞춘 SDK 메서드 존재 분기 금지, 고객앱(customer-home) 파일 import 금지(필요하면 partners-recruiting 안 사본만).
6. 한글은 파일 편집 도구로 쓰고 셸로 쓰지 마라. 커밋 전 diff 에 `??` 깨짐이 없는지 확인.

## 할 일
1. **멱등 키 먼저**: createConsultation 맨 앞(동의 버전 판정 뒤, 출근자 조회 전)에서 `firestore.collection(CONSULTATIONS).doc(input.idempotencyKey).get()` — 있으면 배정·중복 조회를 전부 건너뛰고 지금처럼 createConsultationCore 를 호출해(그 안에서 기존 결과가 반환된다) 결과를 돌려준다(이벤트 추가 0회).
   - 시험(idempotency.test.ts 에 추가): 같은 키 문서가 있으면 agentAttendances·users 조회·count() 호출 0회, 반환 isExisting true / 없으면 지금과 같은 순서로 조회.
2. **같은 전화 30일 재신청 병합(트랜잭션)** 새 파일 `server/db/leadReapply.ts`. 새 컬렉션 상수 두 개를 partners-recruiting/shared/collections.ts 에 추가: `PARTNER_LEAD_GUARDS = "partnerLeadGuards"`(문서 id = phoneHash, `{ leadId, createdAt }`), `PARTNER_LEAD_ALIASES = "partnerLeadAliases"`(문서 id = 들어온 idempotencyKey, `{ leadId, createdAt }`).
   - `export async function resolvePartnerReapply(firestore: Firestore, input: { idempotencyKey: string; phoneHash: string | null; now: Date }): Promise<{ leadId: string | null; reapplied: boolean }>`:
     ① 트랜잭션 밖 선조회: `alias(idempotencyKey)` 가 있으면 `{ leadId: alias.leadId, reapplied: false }`(쓰기 0회 — 병합된 요청의 재시도).
     ② phoneHash 가 null 이면 `{ leadId: null, reapplied: false }`(병합 안 함, 지금처럼 새로 만든다).
     ③ `firestore.runTransaction` 하나 안에서: tx.get(alias) — 생겼으면 ①과 같이 반환 / tx.get(guard(phoneHash)) — guard 가 있고 `now - guard.createdAt < 30일` 이면 tx.get(lead(guard.leadId)):
        - lead 가 있고 source 가 "partner_application" → `tx.update(leadRef, { reopenedAt: now, lastReappliedAt: now, reopenCount: increment(1), reapplyCount: increment(1) })` + `tx.create(aliasRef, { leadId, createdAt: now })` + `tx.create(consultationEvents.doc(), { consultationId: leadId, eventType: "reapplied", detail: "같은 연락처로 30일 안에 다시 지원했습니다.", createdAt: now })` → `{ leadId, reapplied: true }`. 세 쓰기는 반드시 같은 트랜잭션(tx.*)으로 — 트랜잭션 밖 add·update 금지.
        - lead 가 없고 `now - guard.createdAt < 2분` → `TRPCError({ code: "CONFLICT", message: "같은 연락처의 신청을 처리하는 중입니다. 잠시 후 다시 시도해 주세요." })`(먼저 들어온 요청이 아직 문서를 만드는 중 — 두 번째가 새 리드를 만들지 않게).
        - 그 외(guard 가 30일 넘음, lead 가 2분 넘게 없음, source 다름) → 아래로.
       guard 가 없거나 위에서 내려오면 `tx.set(guardRef, { leadId: input.idempotencyKey, createdAt: now })` → `{ leadId: null, reapplied: false }`(이 요청이 새 리드 주인 — 이후 core 가 id=idempotencyKey 로 만든다). guard.createdAt 은 재신청 때 갱신하지 않는다(첫 지원 기준 30일).
   - core.ts: 1번 검사 뒤, 배정 조회 전에 `const phoneHash = tryComputePhoneHash(input.phone)`(한 번만 계산해 create 에도 그 값) → resolvePartnerReapply → leadId 가 있으면 배정 조회를 건너뛰고 `createConsultationCore({ ...지금 인자, idempotencyKey: leadId }, 지금 옵션)` 결과(기존 문서 토큰 복호화 포함, isExisting true)에 `reapplied` 를 붙여 반환. core.ts 가 200줄을 넘으면 넘는 부분을 leadReapply.ts 로 옮겨라.
   - 전환 한계(동시성이 아니라 배포 시점 문제): 이 배포 전에 만들어진 파트너 리드는 guard 가 없어 배포 후 30일 동안은 병합되지 않는다 — leadReapply.ts 상단 한 줄 주석과 REPORT 에 적는다. 옛 리드 조회 쿼리를 추가하지 마라.
   - **재신청 알림**: server/db/leadNotification.ts createLeadNewNotification 에 선택 인자 `reapplyKey?: string` — 있으면 문서 id `lead_reapply_${consultationId}_${reapplyKey}`, type "lead_reapply", title "공식대리점 재신청", message `${maskDisplayName(name)}님이 다시 신청했습니다.`(나머지 필드 같음, 같은 id 재생성 시 지금처럼 created false). routers.ts submitConsultation 에서 `created.reapplied` 이면 `reapplyKey: input.idempotencyKey` 를 넘긴다(그 외 줄 변경 금지 — 자동화 건너뛰기는 그대로).
   - 시험 `server/leadReapply.test.ts`(목 firestore + 목 runTransaction, tx 호출 기록): guard 10일 전·lead partner → reapplied true, tx.update 1·tx.create 2(alias·event), 트랜잭션 밖 쓰기 0 / 같은 키로 다시 → alias 선조회로 반환, 트랜잭션·쓰기 0회 / tx 안의 event create 가 실패하도록 목 → resolvePartnerReapply 가 throw 하고 커밋된 쓰기 0(목이 트랜잭션 쓰기를 커밋 시점에만 반영하게) / guard 31일 전 → guard 재설정·leadId null / guard 30초 전·lead 없음 → CONFLICT·쓰기 0 / guard 3분 전·lead 없음 → guard 재설정·leadId null / lead source "home_tour" → guard 재설정·병합 안 함 / phoneHash null → 트랜잭션 0회 / 동시: 서로 다른 키 K1·K2 가 같은 phoneHash 로 순서대로 트랜잭션 → K1 은 guard 설정(null), K1 문서 아직 없을 때 K2 → CONFLICT, K1 문서 생긴 뒤 K2 재시도 → reapplied true / tx.update 인자에 name·phone·preferredTime 키 없음.
   - 시험(core 경로, idempotency.test.ts 또는 새 파일): 병합 결과의 completionToken·customerToken 이 기존 문서 것(복호화된 값), 배정 조회 0회 / 라우터: reapplied 면 알림 id 가 `lead_reapply_<leadId>_<key>`, 아니면 지금 id.
   - tokenAtRest.reRequest.test.ts 의 재신청 시나리오가 이 변경으로 기대값이 바뀌면 의미를 유지해 고치고 REPORT 에 바뀐 단언과 이유를 적는다(삭제 금지).
3. **설문 없음 NOT_FOUND**: operationsSurveys.ts:45 를 `throw new TRPCError({ code: "NOT_FOUND", message: "설문 정보를 찾을 수 없습니다." })` 로(import 추가). 다른 줄은 바꾸지 마라.
   - 새 시험 `server/operationsSurveys.notFound.test.ts`: 설문 문서 없음 → TRPCError code NOT_FOUND, 쓰기 0회.
4. **알림 기본 역할**: core.ts:156 createOperatorNotification 의 targetRoles 기본값을 `[...LEAD_NOTIFICATION_ROLES]`(server/db/leadNotification.ts, PL-B7b1) 로. 호출부가 값을 넘기는 곳은 그대로.

## 하지 마라 / 해도 된다
- 하지 마라: 배정 방식(getRoundRobinAssignee·pickAssigneeIds·:112 역할 목록) 변경, 상태 타입 정리, leadGuards 컬렉션 쓰기, 색인 파일 수정, customer-home 파일 수정·import, routers.ts 의 submitConsultation 알림 호출 외 수정.
- 해도 된다: owns 시험의 목에 where·limit·count 체인 추가, 새 시험 파일.

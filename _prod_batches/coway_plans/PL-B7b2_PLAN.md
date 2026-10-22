---
intent: PL-B7b2 — 파트너 지원 접수 중복·순서 정리. 같은 사람이 30일 안에 다시 지원하면(멱등 키가 다르면) 새 리드가 또 생겨 담당자가 같은 지원자를 두 번 연락하고, 같은 키 재시도도 배정 조회 3회를 먼저 돈 뒤에야 기존 문서를 돌려주며, 설문 없음 오류가 일반 Error 라 500 으로 나간다.
risk: medium
owns:
  - partners-recruiting/server/db/core.ts
  - partners-recruiting/server/db/leadReapply.ts
  - partners-recruiting/server/leadReapply.test.ts
  - partners-recruiting/shared/collections.ts
  - partners-recruiting/server/db/leadNotification.ts
  - partners-recruiting/server/leadNotification.test.ts
  - partners-recruiting/server/routers.ts
  - partners-recruiting/server/leadReapply.core.test.ts
  - partners-recruiting/server/publicMappers.test.ts
  - partners-recruiting/server/publicMappers.content.test.ts
  - customer-home/docs/design/dual-store/public-writes.json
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
verify: cd partners-recruiting && npm run check && npm run harness && npm test && npm run build && cd ../customer-home && HARNESS_SKIP_FACTS=1 npm run harness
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
2. **같은 전화 30일 재신청 병합(트랜잭션)** 새 파일 `server/db/leadReapply.ts`. 새 컬렉션 상수 두 개를 partners-recruiting/shared/collections.ts 에 추가: `PARTNER_LEAD_GUARDS = "partnerLeadGuards"`(문서 id = phoneHash), `PARTNER_LEAD_ALIASES = "partnerLeadAliases"`(문서 id = 들어온 idempotencyKey). 새 소스·시험은 `collection(PARTNER_LEAD_GUARDS)` 처럼 상수만 쓴다(collections.parity.test.ts 가 `collection("` 리터럴을 금지).
   - **시각 규칙**: guard·alias·이벤트 문서는 `toFirestoreDoc({...})`(core.ts:31)로 쓰고, 나이는 읽은 값의 `createdAt.toMillis()` 로만 계산한다(운영에서 tx.get 결과는 Timestamp — `now - createdAt` 이나 `.getTime()` 금지, Date/Timestamp 분기 금지). 시험 목의 guard·lead createdAt 은 `Timestamp.fromDate()` 로 넣는다.
   - `export async function resolvePartnerReapply(firestore: Firestore, input: { idempotencyKey: string; phoneHash: string | null; referralCode: string | null; now: Date }): Promise<{ leadId: string | null; reapplied: boolean; branchId: string | null }>`:
     ① 트랜잭션 밖 선조회: `alias(idempotencyKey)` 가 있으면 `{ leadId: alias.leadId, reapplied: true, branchId: alias.branchId ?? null }`(쓰기 0회 — 병합된 요청의 재시도. reapplied true 로 돌려 라우터가 같은 결정적 id 로 알림을 다시 시도하게 한다).
     ② phoneHash 가 null 이면 `{ leadId: null, reapplied: false, branchId: null }`(병합 안 함).
     ③ `firestore.runTransaction` 하나 안에서 순서대로:
        a. tx.get(alias) — 생겼으면 ①과 같이 반환.
        b. tx.get(guard(phoneHash)) — **없으면** `tx.create(guardRef, toFirestoreDoc({ leadId: idempotencyKey, consultationId: idempotencyKey, createdAt: now }))` → `{ leadId: null, reapplied: false, branchId: null }`(이 요청이 새 리드 주인).
        c. **guard.leadId === idempotencyKey(자기 자신)** 면 나이·리드 확인 없이 쓰기 0회로 `{ leadId: null, reapplied: false, branchId: null }`(같은 키 재시도·동시 같은 키 요청은 지금처럼 core 의 멱등 경로가 처리 — CONFLICT·자기 병합 금지).
        d. `now.getTime() - guard.createdAt.toMillis() < 30일` 이면 tx.get(lead(guard.leadId)):
           - lead 가 있고 `source === "partner_application"` 이고 **`lead.phoneHash === input.phoneHash`**(파기로 phoneHash 가 지워진 리드·다른 번호 리드에 병합 금지) → `tx.update(leadRef, { reopenedAt: now, lastReappliedAt: now, reopenCount: increment(1), reapplyCount: increment(1) })` + `tx.create(aliasRef, toFirestoreDoc({ leadId, consultationId: leadId, branchId: lead.branchId ?? null, referralCode: input.referralCode, createdAt: now }))` + `tx.create(consultationEvents.doc(), toFirestoreDoc({ consultationId: leadId, eventType: "reapplied", detail: "같은 연락처로 30일 안에 다시 지원했습니다.", createdAt: now }))` → `{ leadId, reapplied: true, branchId: lead.branchId ?? null }`. 세 쓰기는 반드시 같은 트랜잭션(tx.*)으로 — 트랜잭션 밖 add·update 금지.
           - lead 가 없고 나이 < 2분(partners-recruiting/vercel.json maxDuration 30초) → `TRPCError({ code: "CONFLICT", message: "같은 연락처의 신청을 처리하는 중입니다. 잠시 후 다시 시도해 주세요." })`, 쓰기 0.
        e. 그 외(30일 넘음, 리드가 2분 넘게 없음, 출처·phoneHash 다름) → `tx.set(guardRef, toFirestoreDoc({ leadId: idempotencyKey, consultationId: idempotencyKey, createdAt: now }))` → `{ leadId: null, reapplied: false, branchId: null }`. guard.createdAt 은 병합 때 갱신하지 않는다(첫 지원 기준 30일).
   - **core.ts**: 1번 검사 뒤, 배정 조회 전에 `const phoneHash = tryComputePhoneHash(input.phone)`(한 번만 계산해 create 에도 그 값) → resolvePartnerReapply → leadId 가 있으면 **createConsultationCore 를 부르지 않고**(원 지원자 토큰 복호화·리드 되살리기 방지) 배정·이벤트 없이 `{ id: leadId, isExisting: true, reapplied: true, branchId, createdAt: input 시각 now }` 를 반환한다. 공개 응답 publicMappers.ts toPublicSubmitResult 는 isExisting 이면 이미 토큰을 빼고, 신청 화면 ApplyComplete.tsx 는 state=existing 이면 "이미 접수된 신청입니다" 를 보인다 — 바꾸지 마라. core.ts 200줄 이하 유지(넘는 부분은 leadReapply.ts 로).
   - **재신청 알림**: server/db/leadNotification.ts createLeadNewNotification 에 선택 인자 `reapplyKey?: string` — 있으면 문서 id `lead_reapply_${consultationId}_${reapplyKey}`, type "lead_reapply", title "공식대리점 재신청", message `${maskDisplayName(name)}님이 다시 신청했습니다.`(나머지 필드 같음, 같은 id 재생성 시 지금처럼 created false). routers.ts submitConsultation 에서 `created.reapplied` 이면 `reapplyKey: input.idempotencyKey`, `branchId: created.branchId`(원 리드 지점 — 새 요청의 추천 지점 아님)로 부른다(그 외 줄 변경 금지).
   - **전환·파기 한계**(REPORT 와 leadReapply.ts 상단 주석에 각 한 줄): ⓐ 이 배포 전 파트너 리드는 guard 가 없어 배포 후 30일 동안 병합되지 않는다(옛 리드 조회 쿼리 추가 금지) ⓑ 병합된 리드는 목록(customer-home/server/db/partnerLeads.ts:88 createdAt desc 250)에서 위로 올라오지 않는다 — 재신청 알림·이벤트로 알린다 ⓒ guard·alias 에 consultationId 를 남기지만 고객앱 파기(customer-home/server/db/retentionScope.ts:149-153)는 아직 이 두 컬렉션을 지우지 않는다 — 후속 계약 대상.
   - 시험은 **새 파일**로(파트너스 게이트 9 line-guard 는 시험 파일도 200줄로 센다 — 기존 시험 파일 줄 수를 늘리지 마라, 새 파일도 각 200줄 이하): `server/leadReapply.test.ts`(resolvePartnerReapply 단위, 목 runTransaction 은 쓰기를 커밋 시점에만 반영): guard 10일 전·lead partner·phoneHash 같음 → reapplied true, tx.update 1·tx.create 2(alias·event), 트랜잭션 밖 쓰기 0 / 같은 키로 다시 → alias 선조회로 reapplied true·branchId 같음·트랜잭션 0 / tx 안 event create 실패 → throw·커밋된 쓰기 0 / guard 없음 → tx.create(guard)·set 0 / guard.leadId 가 자기 키·리드 없음 30초 → 쓰기 0·leadId null(CONFLICT 아님) / 자기 키·리드 있음 → 병합 0 / guard 31일 전 → tx.set 재설정 / 다른 키 guard 30초 전·lead 없음 → CONFLICT·쓰기 0 / 3분 전·lead 없음 → 재설정 / lead source "home_tour" → 재설정 / lead.phoneHash 없음(파기) → 재설정 / phoneHash null → 트랜잭션 0 / 동시: 다른 키 K1·K2 순서대로 → K1 guard 생성, K1 리드 없을 때 K2 → CONFLICT, K1 리드 생긴 뒤 K2 재시도 → reapplied true / tx.update 인자에 name·phone·preferredTime 키 없음. `server/leadReapply.core.test.ts`(core·라우터 경로): 병합이면 createConsultationCore·배정 조회 0회, 반환에 토큰 키 없음, 라우터 공개 응답 isExisting true·토큰 없음, 알림 id `lead_reapply_<leadId>_<key>`·branchId 가 원 리드 지점 / 알림 실패 후 같은 키 재시도 → 알림 1건 / 병합 아님 → 지금 알림 id.
   - tokenAtRest.reRequest.test.ts·idempotency.test.ts 등 기존 시험이 이 변경으로 기대값이 바뀌면 의미를 유지해 고치고(줄 수 늘리지 않게 — 필요하면 새 파일로 옮겨라) REPORT 에 바뀐 단언과 이유를 적는다(삭제 금지).
   - **고객앱 public-writes 원장**: 고객앱 하네스의 ds-public-writes 게이트가 파트너스 server 도 줄 번호까지 스캔한다(customer-home/scripts/ds/scan-public-writes.mjs:19) — 끝나기 전에 레인 루트에서 `cd customer-home && node scripts/ds/scan-public-writes.mjs --write` 로 customer-home/docs/design/dual-store/public-writes.json 을 재생성해 같이 커밋한다(손 편집 금지, 고객앱 파일 수정 금지의 유일한 예외).
3. **설문 없음 NOT_FOUND**: operationsSurveys.ts:45 를 `throw new TRPCError({ code: "NOT_FOUND", message: "설문 정보를 찾을 수 없습니다." })` 로(import 추가). 다른 줄은 바꾸지 마라.
   - 새 시험 `server/operationsSurveys.notFound.test.ts`: 설문 문서 없음 → TRPCError code NOT_FOUND, 쓰기 0회.
(옛 4번 '알림 기본 역할'은 뺐다 — core.ts:156 createOperatorNotification 은 호출부 0건이라 동작 변화가 없고 순환 import 만 는다. core.ts:156 은 건드리지 마라.)

## 하지 마라 / 해도 된다
- 하지 마라: 배정 방식(getRoundRobinAssignee·pickAssigneeIds·:112 역할 목록) 변경, 상태 타입 정리, leadGuards 컬렉션 쓰기, 색인 파일 수정, customer-home 파일 수정·import, routers.ts 의 submitConsultation 알림 호출 외 수정.
- 해도 된다: owns 시험의 목에 runTransaction(tx.get·create·set·update)·where·limit·count 추가, 새 컬렉션 목 저장소를 beforeEach 에서 초기화, 새 시험 파일(각 200줄 이하), public-writes.json 재생성(스크립트로만).

---
intent: PL-B3c — 파트너 생애주기 구멍. 미정산 보상이 있어도 탈퇴가 그대로 되고, 탈퇴·비활성 파트너의 포털 토큰으로 서류 업로드·계좌 조회·계좌 변경이 계속 되며, 추천 코드를 바꾸면 포털 정산 이력이 사라져 보이고, jti 없는 포털 토큰이 통과하며, 포털 금액이 확정된 달도 이번 달 예상치로 덮어써지고 '추정' 표시가 확정 여부와 어긋난다.
risk: high
owns:
  - customer-home/server/db/partnerWithdraw.ts
  - customer-home/server/routers/partnerWithdraw.ts
  - customer-home/server/db/partnerPortal.ts
  - customer-home/server/db/partnerReferrals.ts
  - customer-home/client/src/pages/PartnerPortal.tsx
  - customer-home/server/partnerLifecycle.b3c.test.ts
  - customer-home/server/partnerPortal.b3c.test.ts
  - customer-home/client/src/components/admin/PartnerWithdrawDialog.test.tsx
  - customer-home/client/src/pages/AdminReferralPerformance.test.tsx
  - customer-home/client/src/pages/PartnerPortal.test.tsx
  - customer-home/server/_core/maintenanceGate.test.ts
  - customer-home/server/adminMutations.partner.integration.test.ts
  - customer-home/server/moduleSurface.test.ts
  - customer-home/server/partner.portal.isolation.test.ts
  - customer-home/server/partnerDocLock.test.ts
  - customer-home/server/partnerDocs.signed.test.ts
  - customer-home/server/partnerPortal.applicantFilter.test.ts
  - customer-home/server/partnerPortal.revoke.test.ts
  - customer-home/server/partnerPortal.summary.test.ts
  - customer-home/server/partnerPortal.test.ts
  - customer-home/server/partnerPortalReward.test.ts
  - customer-home/server/partnerWithdraw.test.ts
  - customer-home/server/referralCode.random.test.ts
  - customer-home/server/referralFlow.test.ts
  - customer-home/server/settlement.consistency.test.ts
  - customer-home/server/settlement.failclosed.test.ts
  - customer-home/server/tokenLookupRateLimit.test.ts
  - customer-home/server/partnerReferrals.test.ts
  - customer-home/server/db/partnerReferrals.test.ts
  - customer-home/docs/design/dual-store/public-writes.json
  - customer-home/server/repo/tx-ledger.json
  - _prod_batches/REPORT_PL-B3c.md
owns_source: 클로드 확인(서브 조사 + 원문, main 2989bf0 이후) — 탈퇴 server/routers/partnerWithdraw.ts:7-40(presidentProcedure) → server/db/partnerWithdraw.ts:18-65 withdrawPartnerInTx(66줄): 트랜잭션에서 referralCodes/{code} 읽고 enabled:false·withdrawnAt 쓰기, 소유 consultationRequests 에 partnerApprovalStatus "withdrawn" — 보상 조회 0건 / 보상 원장은 consultationRequests 필드 rewardStatus(requested·review·approved·confirmed·paid·void·pending·none), 정산 대상 읽기 server/db/rewardCompute.ts:8,19-20 / 포털 server/db/partnerPortal.ts(163줄) :54-65 verifyPartnerPortalToken: HMAC·exp·`payload.jti && revoked` 만 — jti 없으면 통과, enabled 확인 없음. summary(:94)·inbox(:152)만 enabled 확인, 라우터 server/routers/partnerPortal.ts 의 uploadDoc·docs·getBankAccount·saveBankAccount 는 확인 없음(호출부 6곳 모두 verifyPartnerPortalToken 경유) / 코드 변경 server/db/partnerReferrals.ts(195줄) :135-164 changeReferralCode: batch 로 referralUsages·consultationRequests 이전, referralCodes 새 id set + 옛 문서 delete, partnerSettlements(id `${ym}_${code}`, partnerId 필드=옛 코드)는 그대로 → 포털 :109 `where("partnerId","==",code)` 로 과거 이력 안 보임 / 포털 금액 :100-125: 이번 달이면 확정 여부와 무관하게 예상치로 덮어씀(:118-121), stats.commissionTotal 은 늘 예상치, 화면 client/src/pages/PartnerPortal.tsx(151줄):108 `!stats.confirmedAt` 이면 "정산 확정 전(추정치)" 배지 / 시험 열거: `grep -rlE "partnerWithdraw|withdrawPartnerInTx|verifyPartnerPortalToken|getPartnerPortalSummary|changeReferralCode|partnerPortal\.(summary|inbox|uploadDoc|docs|getBankAccount|saveBankAccount)" customer-home/server customer-home/client/src customer-home/scripts --include=*.test.*` + partnerReferrals 시험 2개.
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-B3c — 파트너 생애주기

## 공통 규칙
1. 재해석 금지. owns 밖 수정 금지. 미커밋 변경 원복 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. 화면 디자인 변경 금지(배지 조건만).
2. **명령 실행**: 시작 전 기준선 하네스를 돌리지 마라. 모든 명령은 동기로 끝까지 기다린다 — 백그라운드로 넘어가면 command_status 로 끝날 때까지 확인. "기다리는 중"으로 끝내기 금지.
3. **실패하는 시험 먼저**(새 시험은 새 파일 `server/partnerLifecycle.b3c.test.ts`·`server/partnerPortal.b3c.test.ts`). 200줄 규칙 — partnerReferrals.ts 195줄, partnerPortal.ts 163줄: 넘으면 순수 판정 함수를 server/db/ 새 파일로 빼고 REPORT 에(새 파일은 owns 로 본다).
4. 커밋은 항목별(`fix(coway): PL-B3c-<번호> …`), 마지막 REPORT(verify 출력 원문 끝 30줄·항목별 판정).
5. 시험을 속이지 마라: 기존 expect 삭제 금지(목 갱신은 의미 유지), SDK 메서드 존재 분기 금지.
6. 한글은 파일 편집 도구로 쓰고 셸로 쓰지 마라. 커밋 전 diff 에 `??` 깨짐이 없는지 확인.

## 할 일
1. **미정산 있으면 탈퇴 보류**: withdrawPartnerInTx 트랜잭션 안에서, 그 코드로 귀속된 consultationRequests 중 `rewardStatus in ["requested","review","approved","confirmed"]` 인 문서를 `tx.get(query.limit(1))` 로 확인(귀속 필드는 rewardCompute.ts 가 정산 대상을 고를 때 쓰는 코드 필드와 같게 — 원문 확인 후 REPORT 에 적어라). 하나라도 있으면 `TRPCError({ code: "PRECONDITION_FAILED", message: "정산이 끝나지 않은 보상이 있어 탈퇴를 보류합니다. 정산·지급을 마친 뒤 다시 시도하세요." })`, 쓰기·감사 0. 이미 탈퇴(alreadyWithdrawn)면 지금처럼. paid·void·none·pending 은 미정산 아님.
   - 시험: approved 1건 → 거부·쓰기 0·감사 0 / confirmed 1건 → 거부 / requested·review 각 → 거부 / paid·void 만 → 탈퇴 성공 / 보상 없음 → 성공 / 이미 탈퇴 → 지금 결과 유지.
2. **포털 전 API 활성 확인**: verifyPartnerPortalToken 에서 서명·만료 확인 뒤, ⓐ `!(typeof payload.jti === "string" && payload.jti.trim().length > 0)` 이면 null(4번 — 없음·빈 문자열·공백·숫자 모두 거부) ⓑ 폐기 확인(지금처럼) ⓒ `referralCodes/{payload.code}` 를 읽어 문서가 없거나 `enabled === false` 거나 `withdrawnAt` 이 있으면 null. 호출부 6곳은 그대로(null → 지금 거부 경로). summary·inbox 의 기존 enabled 검사는 남겨도 된다(중복 무해).
   - 시험: 탈퇴(withdrawnAt) 파트너 토큰으로 uploadDoc·docs·getBankAccount·saveBankAccount·summary·inbox 각각 거부, 그 경로의 쓰기 0 / enabled false → 거부 / 코드 문서 없음 → 거부 / 정상 → 통과.
3. **코드 변경 시 정산 이력 연결**: 먼저 changeReferralCode 를 **`firestore.runTransaction` 하나로** 바꾼다 — tx.get(referralCodes/{newCode}) 가 있거나 **같은 트랜잭션에서 읽은 `referralCodes.where("code","==",newCode).limit(1)` 결과가 있으면**(레거시 id 문서 — 지금 :137-138 의 양쪽 검사 유지) `TRPCError CONFLICT("이미 쓰이는 코드입니다.")`, 옛 코드 문서는 지금 코드가 찾는 방식 그대로(문서 id=옛 코드, 없으면 code 필드 조회 — :141-160 레거시 id 지원 유지) tx.get 으로 찾고, 이관 대상(referralUsages·consultationRequests·issuedReferralCode)도 tx.get(query) 로 읽어 합계 450 초과면 지금처럼 PRECONDITION_FAILED, 쓰기는 모두 tx.* 로 — **옛 문서 id 가 무엇이든 반드시 `tx.create(referralCodes/{newCode}, …)`**(create 라 동시 A→B·A→C 중 하나만 성공) 후 옛 문서(레거시 id 포함) `tx.delete`. tx-ledger.json(owns 추가)에 사이트 `server/db/partnerReferrals.ts#changeReferralCode#1` 항목을 기존 형식으로 추가. 그리고 새 referralCodes 문서를 쓸 때 `previousCodes` 를 **명시적 배열**로 쓴다(arrayUnion 금지): `[...옛 문서 previousCodes, 옛 코드]` 에서 newCode 와 같은 값을 빼고 중복을 뒤쪽(최신) 기준으로 제거한 뒤 **마지막 9개**(오래된 순 → 최신 순 정렬 유지) — 현재 코드 포함 `in` 목록이 10개를 넘지 않게. 포털 summary 의 partnerSettlements 조회를 `where("partnerId", "in", [code, ...previousCodes])`(최대 10)로 바꾸고 orderBy·limit 은 그대로. **같은 yearMonth 문서가 여럿이면 한 개만** — status 우선순위 paid > confirmed > 그 외, 같으면 코드 최신순(현재 code → previousCodes 의 뒤쪽부터 앞쪽), 그래도 같으면 문서 id 사전순 첫 번째 — 고른 뒤 월 목록·5번 stats 판정에 쓴다. 옛 코드로 발급된 포털 토큰은 2번 ⓒ(옛 코드 문서 없음)로 거부된다 — 관리자가 새 토큰을 발급해야 한다는 것을 REPORT 에 적는다. partnerSettlements 문서 자체는 옮기지 않는다.
   - 시험: 코드 A→B 변경 후 새 문서 previousCodes=[A], B 의 포털 요약에 A 시절 정산 월 포함 / A→B→C 후 C 의 previousCodes=[A,B] / 옛 코드 A 토큰 → 거부 / 동시 A→B·A→C(트랜잭션 재실행 목) → 하나만 성공, 남은 활성 코드 1개 / B 가 이미 있음 → CONFLICT·쓰기 0 / 레거시(문서 id ≠ 코드) A→B → referralCodes/B 생성·레거시 문서 삭제·B 토큰 검증 통과 / A 의 2026-10 confirmed + B 의 2026-10 review → 월 목록 1건(confirmed 것)·stats 확정 판정 / 레거시 문서 `referralCodes/legacy-7 { code:"B" }` 가 있을 때 A→B → CONFLICT·쓰기 0 / 10번 연속 변경 후 previousCodes 길이 9·`in` 목록 10 이하 / 현재 C 문서 없이 A·B 같은 달 둘 다 review → previousCodes 뒤쪽(B) 문서 선택.
4. **jti 필수**: 2번 ⓐ. 발급 경로(generatePartnerPortalToken·partnerApproval)는 이미 jti 를 넣는다 — 바꾸지 마라. partnerPortal.revoke.test.ts 의 "기록 없는(구) 토큰: 통과"(jti 는 있고 기록만 없음)는 그대로 통과해야 한다.
   - 시험: jti 없이 직접 서명한 토큰 → null / jti "" → null / jti "  " → null / jti 123(숫자) → null / jti 있고 기록 없음 → 통과(기존 단언 유지).
5. **포털 금액 확정 우선**: summary 월별 목록에서 이번 달 예상치 덮어쓰기(:118-121)는 **그 달 정산 문서 status 가 confirmed·paid 가 아닐 때만**. 각 월 항목에 `isEstimate: boolean`(확정·지급이면 false, 그 외 true) 추가. stats 에 `commissionIsEstimate: boolean` 추가 — 이번 달 정산 문서가 confirmed·paid 면 stats.commissionTotal 을 그 확정 금액(snapshot.grossAmount ?? grossAmount)으로 하고 false, 아니면 지금처럼 예상치·true. PartnerPortal.tsx:108 배지 조건을 `summary?.stats?.commissionIsEstimate !== false` 로(문구·디자인 그대로).
   - 시험: 이번 달 confirmed → 월 항목이 스냅샷 금액·isEstimate false·stats 확정 금액·commissionIsEstimate false / 이번 달 미확정 → 예상치·true / 지난 달 confirmed → 스냅샷 그대로 / 화면: commissionIsEstimate false 면 배지 없음, true 면 배지.
6. 마지막에 `node scripts/ds/scan-public-writes.mjs --write`(customer-home 에서)로 public-writes.json 재생성·`node scripts/db/tx-ledger-check.mjs` PASS 확인.

## 하지 마라 / 해도 된다
- 하지 마라: partnerSettlements 문서 이동·복사, 보상 상태 값 변경, 토큰 발급 형식 변경, 계좌 마스킹(사장님 질문 대상), 관리자 탈퇴 화면 문구 외 변경.
- 해도 된다: 시험 목에 referralCodes 문서·jti 추가(기존 단언 의미 유지), PartnerWithdrawDialog 가 PRECONDITION_FAILED 메시지를 기존 오류 표시로 보이는지 시험 추가.

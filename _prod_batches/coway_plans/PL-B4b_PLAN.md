---
intent: PL-B4b — 전역 가격 규칙 저장·예약 반영 무결성. 저장이 클라이언트가 보낸 version+1 로 새 버전을 정해 두 관리자가 동시에 저장하면 같은 버전으로 서로 덮어쓰고, 본문 저장과 이력 저장이 따로라 중간 실패 시 이력 없는 버전이 생기며, 이력이 set 이라 같은 버전 문서를 덮어쓴다(WORM 아님). 예약 가격 반영 cron 은 오류를 삼키고 200 을 돌려줘 실패를 아무도 모른다. 도움말은 없는 '전역 롤백'이 있는 것처럼 읽힌다.
risk: high
owns:
  - customer-home/server/routers/pricingRules.ts
  - customer-home/server/db/pricingHistory.ts
  - customer-home/server/_core/cronRoutes.ts
  - customer-home/server/db/pricingSchedule.ts
  - customer-home/server/db/pricingRulesRead.ts
  - customer-home/server/pricingSchedule.product.test.ts
  - customer-home/server/db/pricingVersionBump.test.ts
  - customer-home/server/agent/agentCatalogRoutes.test.ts
  - customer-home/server/agent/agentIntakeProduct.test.ts
  - customer-home/server/pricingBulk.test.ts
  - customer-home/client/src/pages/AdminPricingRules.tsx
  - customer-home/client/src/lib/adminHelp/screens/operations.ts
  - customer-home/server/repo/tx-ledger.json
  - customer-home/docs/design/dual-store/public-writes.json
  - customer-home/server/pricingRules.b4b.test.ts
  - customer-home/server/pricingRules.outdated.test.ts
  - customer-home/server/prc2.test.ts
  - customer-home/server/pricingRules.failure.test.ts
  - customer-home/server/cronRoutes.test.ts
  - customer-home/server/auditCoverage.test.ts
  - customer-home/server/adminMutations.system.integration.test.ts
  - _prod_batches/REPORT_PL-B4b.md
owns_source: 클로드 확인(서브 조사 + 원문, main 098c9e7) — server/routers/pricingRules.ts:36-50 save(presidentProcedure, 입력 {rules, note}, :39 트랜잭션 밖 get, :44 savePricingRulesHistory, :45 createAuditLog "pricing_rules.save") / server/db/pricingHistory.ts:8-60 savePricingRulesHistory: newVersion = rules.version(클라이언트 값)+1, :23-30 systemConfigs/pricing_rules set merge → :33 invalidatePublicRead(실패 삼킴) → :39-48 pricing_rules_history/{newVersion} **set** → :51 auditLogs.add("pricing_rules.update" — 라우터와 감사 2건) → :58 checkOutdatedLeads / 호출부: pricingRules.ts:44, server/db/pricingSchedule.ts:93-101(예약 전역 규칙 반영) — `grep -rn "savePricingRulesHistory" server` 로 전부 확인 / server/_core/cronRoutes.ts:38-42 run-publications 가 `applyScheduledPricing().catch(() => ({ error: true }))` 로 오류를 삼켜 200(captureServerError 도 없음) / server/routers/products.ts:58 upsert 는 firebaseAdminProcedure(=manager 이상), 가격표 변경에 대표 검사 없음, 원본 비교는 server/db/catalog.ts:49 트랜잭션 안 snap.data() 뿐 / client/src/pages/AdminPricingRules.tsx:24·51 `saveMutation.mutate({ rules })` / 도움말 client/src/lib/adminHelp/screens/operations.ts:81 "가격 이력에서 이전 버전 가격표를 조회하고 선택 시점으로 롤백 복원합니다."(실제 복원은 제품별 pricingRollback.restoreProductPrice 뿐) / tx-ledger 에 가격 사이트 없음(새 runTransaction 은 항목 추가 필요, scripts/db/tx-ledger-check.mjs) / pricingSchedule.ts 193줄(이 계약에서 수정 금지).
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-B4b — 가격 규칙 저장 원자화·cron 오류 전파·가격 권한

## 공통 규칙
1. 재해석 금지. owns 밖 수정 금지. 미커밋 변경 원복 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지.
2. **명령 실행**: 시작 전 기준선 하네스를 돌리지 마라. 모든 명령은 동기로 끝까지 기다린다 — 백그라운드로 넘어가면 command_status 로 끝날 때까지 확인. "기다리는 중"으로 끝내기 금지.
3. **실패하는 시험 먼저**(새 시험은 새 파일 `server/pricingRules.b4b.test.ts`). 200줄 규칙.
4. 커밋은 항목별(`fix(coway): PL-B4b-<번호> …`), 마지막 REPORT(verify 출력 원문 끝 30줄·항목별 판정).
5. 시험을 속이지 마라: 기존 expect 삭제 금지(목 체인 갱신은 의미 유지), 목에 맞춘 SDK 메서드 존재 분기(`typeof firestore.runTransaction`) 금지 — 목에 runTransaction 을 추가한다.
6. 한글은 파일 편집 도구로 쓰고 셸로 쓰지 마라. 커밋 전 diff 에 `??` 깨짐이 없는지 확인.

## 할 일
1. **전역 규칙 저장 원자화**: savePricingRulesHistory 시그니처를 `(rules, actor, note?, opts?: { expectedVersion?: number })` 로. 본문을 `firestore.runTransaction` 하나로 — tx.get(systemConfigs/pricing_rules) → currentVersion = 현재 문서 version 이 `Number.isSafeInteger(v) && v >= 1` 이면 그 값, 아니면 1(문서 없음·0·음수·소수·NaN·문자열 모두 1 — 읽기 경로 server/db/pricingRulesRead.ts:35 `version || 1` 과 화면이 보는 값이 같아지게) → `opts.expectedVersion` 이 주어졌고 currentVersion 과 다르면 `TRPCError CONFLICT("다른 관리자가 먼저 가격 규칙을 저장했습니다. 새로고침 후 다시 저장하세요.")`, 쓰기 0 → newVersion = currentVersion + 1(**클라이언트 rules.version 은 무시**) → tx.set(systemConfigs/pricing_rules, merge) + **tx.create**(pricing_rules_history/{newVersion}) + 감사(`txAuditLog`(server/db/txAudit.ts), 트랜잭션 밖에서 미리 받은 auditLogs.doc().id, action "pricing_rules.update" 지금 필드 그대로). invalidatePublicRead·checkOutdatedLeads 는 트랜잭션 커밋 **뒤에** 지금처럼(실패 삼킴 유지). 이력 문서가 이미 있으면 create 가 실패해 트랜잭션 전체가 실패한다(덮어쓰기 금지).
   - 라우터 save: 입력에 `expectedVersion: z.number().int().min(1)` 추가해 opts 로 넘기고, 라우터의 별도 createAuditLog("pricing_rules.save")는 지운다(감사는 트랜잭션 안 1건). cardsChanged 판정용 :39 get 은 그대로 두되, 저장되는 cardsVerifiedAt 계산은 그대로.
   - 클라이언트 AdminPricingRules.tsx: 저장 호출에 지금 화면이 들고 있는 규칙의 version(`rules.version ?? 1`)을 expectedVersion 으로 넣는다. CONFLICT 는 기존 오류 토스트로 보인다. 그 외 화면 변경 금지.
   - **예약 반영 중복 방지**: opts 에 `pendingRef?: DocumentReference` 를 추가 — 주어지면 같은 트랜잭션 맨 앞에서 tx.get(pendingRef) 해 없거나 `isDue` 가 아니면 쓰기 0회로 `null` 반환(반환 타입 `Promise<number | null>`), 있으면 그 문서의 rules 로 저장하고 같은 트랜잭션에서 `tx.delete(pendingRef)`. pricingSchedule.ts:93-101 은 트랜잭션 밖 get·별도 delete 를 지우고 `const v = await savePricingRulesHistory(…, { pendingRef })` 한 번 호출 → `appliedRules = v !== null`(동시 cron 두 건이면 하나만 적용, 다른 하나는 null). pricingSchedule.ts 는 이 부분 외 수정 금지, 200줄 이하 유지. 기존 호출부(라우터 save)는 pendingRef 없이.
   - **버전 정규화 공유**: server/db/pricingRulesRead.ts 에 `export function normalizePricingVersion(v: unknown): number`(`Number.isSafeInteger(v) && v >= 1 ? v : 1`)를 만들고 읽기(:35 `version: …`)와 저장(위 currentVersion) 둘 다 이것을 쓴다 — 화면이 받은 version 과 서버 비교값이 언제나 같게. 라우터 입력 expectedVersion 은 `z.number().int().min(1)` 유지.
   - **undefined 필드**: 화면은 빈 칸을 `undefined`(예 AdminPricingRulesExtra.tsx:130 manualDiscountMax)로 보내고 Firestore 는 undefined 를 거부한다 — 본문 tx.set(merge) 에서는 값이 undefined 인 최상위 키를 `FieldValue.delete()` 로 바꾸고(기존 값 지우기), 이력 tx.create 의 rules 에는 shared/stripUndefined.ts 로 undefined 를 제거한 객체를 쓴다.
   - tx-ledger.json 에 사이트 `server/db/pricingHistory.ts#savePricingRulesHistory#1` 을 기존 채워진 항목 형식으로 추가(guarantee 한 문장, raceTest 는 아래 동시 시험 이름).
   - 시험: 동시 저장 2건(둘 다 expectedVersion 3, 트랜잭션 재실행 목) → 하나 v4 성공·하나 CONFLICT, history create 1회·set 0회 / expectedVersion 불일치 → CONFLICT·쓰기 0 / 클라이언트 rules.version=99 를 보내도 새 버전은 현재+1 / 문서 없음 + expectedVersion 1 → v2 / 저장 version 0·-3·2.5·"7"·NaN 일 때 읽기(loadPublicPricingRules 등 화면이 쓰는 읽기)가 1 을 돌려주고 그 값을 expectedVersion 으로 저장 → 통과·v2 / 기존 manualDiscountMax 50000 → undefined 로 저장 → 성공, 본문에서 그 키 삭제(FieldValue.delete), 이력 rules 에 키 없음 / 동시 예약 반영 2건(pendingRef 같음) → 하나만 v+1·pending 삭제 1회, 다른 하나 null·쓰기 0 / pending 없음 → null·쓰기 0 / 이력 v4 가 이미 있음 → 트랜잭션 실패·본문 미변경 / 감사 쓰기 실패 → 본문·이력 미변경 / 커밋 후 invalidatePublicRead 실패해도 성공 반환(prc2.test.ts 단언 유지) / checkOutdatedLeads 호출(pricingRules.outdated.test.ts 단언 유지) / 감사 문서가 1건(라우터 감사 0).
2. **cron 오류 전파**: cronRoutes.ts run-publications 의 pricing 부분을 `.catch(async (e) => { await captureServerError(e, { stage: "cron.applyScheduledPricing" }); return { error: true }; })` 로 바꾸고(captureServerError 는 Promise — 응답 전에 반드시 await, 쉼표식 금지), 응답 전체에서 pricing 이 `{ error: true }` 면 **HTTP 500** 으로 응답하고 본문의 `ok` 는 `false`(다른 단계 결과 키는 그대로 함께). offHours 도 같은 방식으로 capture 만 추가(상태 코드 판정에는 pricing 만 쓴다 — offHours 는 지금처럼 200 유지). 한 줄짜리 핸들러를 읽기 쉬운 여러 줄로 바꿔도 된다(cronRoutes.ts 200줄 이하).
   - 시험(cronRoutes.test.ts 에 추가하지 말고 b4b 시험 파일에): applyScheduledPricing 이 throw → 500·captureServerError 1회·**capture 완료 후 응답**(capture 목이 지연 Promise 일 때 응답이 그 뒤에 나감) / 정상 → 200 / offHours 만 실패 → 200·capture 1회.
3. (뺐다 — '제품 가격표는 대표만' 은 가격 필드가 priceTable·monthlyFee·rentalPlans(별도 컬렉션)·promotions 로 흩어져 있고 예약 쓰기가 권한 검사보다 먼저라 별도 계약 PL-B4c 로 분리. products.ts 는 건드리지 마라.)
4. **도움말 문구**: operations.ts:81 을 "제품별 가격 이력에서 이전 가격표를 골라 그 제품만 되돌릴 수 있습니다(전역 가격 규칙은 이력 조회만 됩니다)." 로 바꾸고, 그 항목에 "다른 관리자가 먼저 저장하면 저장이 거부되니 새로고침 후 다시 저장하세요." caution 한 줄 추가. check-admin-help 가 낡음을 보고하면 `MSYS_NO_PATHCONV=1 node scripts/admin-help-hash.mjs <그 항목 경로>` 출력값으로 sourceHash·reviewedAt(2026-10-23) 갱신(해시를 지어내지 마라).
5. 마지막에 `node scripts/ds/scan-public-writes.mjs --write` 로 public-writes.json 재생성(줄 이동 반영, 손 편집 금지)·`node scripts/db/tx-ledger-check.mjs` PASS 확인.

## 하지 마라 / 해도 된다
- 하지 마라: pricingSchedule.ts 의 전역 규칙 반영(:93-101) 외 부분 수정, catalog.ts·pricingRollback.ts·pricingBulk.ts·products.ts 수정, 전역 규칙 복원 기능 추가, 가격 계산식 변경, 다른 도움말 항목 수정.
- 해도 된다: owns 시험의 목에 runTransaction·tx.create 추가, cronRoutes 핸들러 여러 줄로 정리, savePricingRulesHistory 반환값 유지(number).

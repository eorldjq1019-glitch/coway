---
intent: PL-W1C — 장애 시 안전 동작(마스터 플랜 v2 A9 + A8 의 특판 코드 부분). 기능 플래그 조회가 실패해도 예외를 삼켜 캐시·기본값을 정상처럼 돌려주는 구조 때문에 민감 경로의 fail-closed 분기가 죽어 있고, 가격 규칙 조회가 실패하면 하드코딩 기본값이 정상 응답으로 나간다. 이것을 고친다.
risk: high
owns:
  - customer-home/server/db/featureFlags.ts
  - customer-home/server/_core/flagGuard.ts
  - customer-home/server/_core/flagGuard.test.ts
  - customer-home/server/_core/maintenanceGate.ts
  - customer-home/server/_core/maintenanceGate.test.ts
  - customer-home/server/featureFlags.failclosed.test.ts
  - customer-home/server/featureFlags.withState.test.ts
  - customer-home/server/routers/pricingRules.ts
  - customer-home/server/db/pricingRulesRead.ts
  - customer-home/server/prc2.test.ts
  - customer-home/server/pricingRules.failure.test.ts
  - customer-home/server/formAbuse.test.ts
  - customer-home/client/src/pages/AdminPricingRules.tsx
  - customer-home/docs/design/dual-store/public-writes.json
  - customer-home/server/agent/agentConfirmSms.test.ts
  - customer-home/server/cacheHeaders.test.ts
  - customer-home/server/consultationLockFlag.test.ts
  - customer-home/server/hqReportExport.test.ts
  - customer-home/server/idm4b.test.ts
  - customer-home/server/intake.reveal.test.ts
  - customer-home/server/rewardSettlementRouter.test.ts
  - customer-home/server/rrnToggle.test.ts
  - customer-home/server/sms/smsSend.test.ts
  - customer-home/server/partnerDocLock.test.ts
  - _prod_batches/REPORT_PL-W1C.md
owns_source: 클로드가 10-22 서브에이전트 조사(파일:줄)로 확인 — listFeatureFlags 프로덕션 호출부 8곳(flagGuard.ts:38, maintenanceGate.ts:48, featureFlagsRouter.ts:11·36, smsSend.ts:24, consultationLockFlag.ts:19, intakeSchemaGate.ts:7, partnerAutoIssue.ts:66, agentConfirmSms.ts:75)과 이를 배열로 흉내 내는 시험 17개는 **반환형을 바꾸지 않으므로 owns 에서 뺐다**. flagGuard·maintenanceGate 원문 검사 시험(exportPermission.test.ts:32-45)은 consultationsExport.ts 문자열만 보므로 영향 없음. pricingRules 원문·동작 시험은 prc2.test.ts·formAbuse.test.ts:276-281·357-365. DS 원장 public-writes.json 은 호출 체인 심볼이 바뀌면 재생성 대상(이 묶음의 예외 — 아래 규칙 6). 레인에서 디스패치 직전 `grep -rln "listFeatureFlagsWithState\|loadPublicPricingRules\|validateSpecialCode" customer-home` 로 재확인.
verify_note: HARNESS_SKIP_FACTS=1 은 레인 실주행 결과(facts)에 의존하는 게이트 6개만 건너뛰는 확립된 레인 모드다(레인은 관리자 QA 실주행을 하지 않는다). 그 6개는 묶음 배포 때 클로드가 실주행 후 환경변수 없는 전체 하네스로 확인한다. 나머지 게이트는 전부 exit 0 이어야 한다.
verify: cd customer-home && npx tsc --noEmit -p . && HARNESS_SKIP_FACTS=1 npm run harness && node A:/안티그래비티/_tools/ops/max-lines.mjs 200 server/db/featureFlags.ts server/_core/flagGuard.ts server/_core/maintenanceGate.ts server/routers/pricingRules.ts server/db/pricingRulesRead.ts client/src/pages/AdminPricingRules.tsx
attempt: 1
open:
  - none
---

# PL-W1C — 장애 시 안전 동작

## 공통 규칙 (그대로 지킨다)
1. 이 문서를 재해석하지 마라. 선택지는 이미 정해져 있다(아래 '결정').
2. owns 밖 파일 수정 금지. 단, 새 시험 파일은 owns 에 적힌 이름으로만 만든다.
3. 미커밋 변경 원복 금지, push 금지, 세컨드브레인(금고) 접근 금지, BOM 금지.
4. 하네스·시험은 포그라운드로만 실행한다. 백그라운드로 띄우고 기다리지 마라.
5. **실패하는 시험을 먼저 쓰고**(커밋 전 FAIL 확인 출력을 REPORT 에 붙인다) 구현한다.
6. DS 원장 `docs/design/dual-store/public-writes.json` 은 손으로 고치지 말고, 하네스의 public-writes 게이트가 FAIL 하면 `node scripts/ds/scan-public-writes.mjs --write` 로만 재생성해 커밋에 포함한다(생성 파일 — 통합 때 클로드가 다시 생성해 충돌을 푼다).
7. 커밋은 항목 1~4 를 각각 독립 커밋으로(제목 `fix(coway): PL-W1C-<번호> …`). 마지막에 REPORT 커밋.
8. REPORT(`_prod_batches/REPORT_PL-W1C.md`)에는 verify 명령의 실제 출력 원문 끝 30줄, 각 시험의 FAIL→PASS 출력, 항목별 판정(구현/부분/누락)을 붙인다.

## 사실 (main 8deebfe, 파일:줄)
- `server/db/featureFlags.ts:92-138` — 모듈 캐시 `cachedFlags` 초기값이 DEFAULT_FLAGS, `listFeatureFlags()` 의 catch(133-137)가 경고만 남기고 캐시(=처음엔 DEFAULT)를 반환한다. 그래서 첫 조회부터 실패해도 DEFAULT 가 정상 응답처럼 나간다(DEFAULT 에서 `excel_data_export=true`, `emergency_killswitch=false`).
- `server/_core/flagGuard.ts:14-20` `FAIL_CLOSED_FLAGS = [excel_data_export, partner_doc_upload, rrn_collection, sms_send]`, `:34-76` listFeatureFlags 가 **throw 할 때만** fail-closed — 위 구조 때문에 이 분기는 사실상 도달하지 않는다.
- flagGuard 를 쓰는 프로시저: consultationsExport.exportCsv(excel_data_export), intake.storeSensitive·revealSensitive(rrn_collection), partnerPortal.uploadDoc·docs(partner_doc_upload), smsSend.preview·send(sms_send).
- `server/_core/maintenanceGate.ts:42-57` `isEmergencyActive` 는 1초 타임아웃·오류면 `false`(=통과). app.ts:140 에 배선 — **app.ts 는 고치지 않는다**.
- `server/routers/pricingRules.ts:23-30` `get` 의 catch 가 `DEFAULT_PRICING_RULES` 를 반환(28). `:92-109` `validateSpecialCode` 가 문서 전체를 반환(105).
- `server/db/pricingRulesRead.ts:6-37` 문서 없으면 DEFAULT(8), `getPublicPricingRules = cachedPublicRead("pricing:rules", ...)`(39-41). `cachedPublicRead`(publicReadCache.ts:74-153, 폴백 호출 119)는 로더가 throw 하면 `resolvePublicReadFallback`(메모리 stale 10분 → Redis `pub:v1:stale:` 24시간 → Supabase 스냅샷)을 쓰고 그것도 없으면 throw 한다 — **마지막 정상값 장치는 이미 있다**.
- 클라이언트 `SpecialCodeEntry.tsx:34-44` 는 `active, code, label, validFrom, validTo` 만 쓴다.
- `AdminPricingRules.tsx:24` 는 서버 값을 편집 폼에 그대로 넣는다(오류 시 DEFAULT 가 들어가 저장되면 실제 규칙을 덮는다).

## 결정 (클로드 확정 — 바꾸지 마라)
- `listFeatureFlags()` 의 **반환형과 동작은 그대로 둔다**(호출부 8곳·시험 17개 보호). 대신 새 함수 `listFeatureFlagsWithState(): Promise<{ flags: FeatureFlag[]; state: "fresh" | "stale" | "failed" }>` 를 같은 파일에 추가한다.
  - `fresh`: 이번 호출에서 Firestore 읽기 성공(문서 없음 → DEFAULT 포함 — 설정을 안 한 것이지 장애가 아니다).
  - `stale`: 이번 읽기는 실패했지만 이 프로세스에서 **한 번 이상 성공한 값**이 캐시에 있다.
  - `failed`: 이 프로세스에서 한 번도 성공하지 못했다(캐시가 DEFAULT 초기값뿐). **실패 뒤 5초 재시도 대기 중 캐시를 돌려줄 때도, 성공 이력이 없으면 `failed`**(대기 중이라고 fresh 로 바꾸지 마라).
  - 성공 이력이 있는 캐시를 TTL(30초) 안에 돌려줄 때만 `fresh`, 성공 이력이 있는데 이번 재읽기가 실패했으면 `stale`. 5초 재시도 간격 동작은 그대로.
- **기존 시험 목(mock) 보강**: `vi.mock(...featureFlags...)` 로 모듈을 통째로 바꾸는 시험 11개(owns 에 열거)는 새 함수 `listFeatureFlagsWithState` 가 없으면 flagGuard·maintenanceGate 경로에서 런타임 실패한다 — 각 목 팩토리에 `listFeatureFlagsWithState` 를 추가해(기존 배열 목을 `{flags, state:"fresh"}` 로 감싸) **기존 단언은 그대로 통과**시켜라. 실제 모듈 코드에 '목에 함수가 없으면 옛 함수로 대체' 같은 분기를 넣지 마라.
- **고객 화면의 클라이언트 기본값 폴백은 이 묶음 범위 밖**: `shared/rentalQuote.ts:73` 이 rules 가 없으면 DEFAULT 로 계산하므로, 가격 API 오류 때 고객 화면은 지금과 똑같이 기본값 견적을 보인다(현행과 동일 — 악화 아님). 호출부 15곳 정리는 후속 배치 PL-B10. 이 묶음은 REPORT 에 그 15곳 표만 남긴다.
- **fail-closed 는 `failed` 일 때만**. `stale` 은 실제로 받아 온 값이므로 통과.
- 정산·계좌 경로에 새 플래그 가드를 붙이는 것은 **이 묶음 범위가 아니다**(200줄 한도 위험 — 마스터 플랜 B3 에서). 단, 해도 되는 것: flagGuard 내부 리팩터.
- 가격 규칙 **문서 없음 = DEFAULT 유지**(운영에 문서가 없을 수 있다 — 바꾸면 견적 전체가 깨진다). Firestore 오류만 throw 로 바꿔 기존 stale 폴백을 타게 한다. 틀린 필드를 DEFAULT 로 덮는 기존 병합 규칙(33-35)은 그대로.

## 할 일
### 1. 플래그 상태 함수 (featureFlags.ts)
- 실패하는 시험 먼저: `server/featureFlags.withState.test.ts` — 변형 입력 ① 첫 호출부터 Firestore throw → `state:"failed"`, flags 는 DEFAULT ② ①직후 1초 뒤(재시도 대기 중) 재호출 → 여전히 `failed`(Firestore 호출 0회) ③ 성공 1회 → 시계 31초 전진 → 두 번째 읽기 throw → `state:"stale"`, flags 는 마지막 성공값(성공값에서 excel_data_export=false 로 두고 DEFAULT 아님을 단언) ④ 성공 → `fresh` ⑤ 문서 없음(빈 스냅샷) → `fresh` + DEFAULT ⑥ TTL 30초 안 재호출 → Firestore 호출 0회·`fresh`.
- `listFeatureFlags()` 는 새 함수의 `.flags` 를 반환하도록 내부만 공유해도 되나 **외부 반환·동작은 기존 시험이 그대로 통과**해야 한다(`featureFlags.failclosed.test.ts` 의 기존 단언이 깨지면 그 시험만 새 의미로 고치고 이유를 REPORT 에).
- 파일 200줄 이하.

### 2. flagGuard fail-closed (flagGuard.ts)
- 실패하는 시험 먼저(`_core/flagGuard.test.ts` 에 추가): ① `state:"failed"` + FAIL_CLOSED 키(excel_data_export) → FORBIDDEN, `next` 0회 ② `state:"failed"` + 비민감 키 → 통과 ③ `state:"stale"` + 민감 키, 그 값이 true → 통과 ④ 값이 false(꺼짐) → 기존처럼 차단 ⑤ 함수가 throw → 민감 키 차단(기존 동작 유지).
- flagGuard 는 `listFeatureFlagsWithState` 를 쓴다.

### 3. 킬스위치 게이트 민감 경로 (maintenanceGate.ts)
- 민감 프로시저 목록 상수(이 파일 안) — **개인정보 원문·계좌·대량 내보내기·문자 발송**을 하는 프로시저. 아래 기능의 **실제 tRPC 경로(server/routers.ts 등록명 기준)** 를 grep 으로 확정해 넣고 REPORT 에 목록을 붙인다: 상담 CSV 내보내기(consultationsExport.exportCsv), 주민번호 저장·열람(intake.storeSensitive·revealSensitive), 인테이크 원문 조회(intake.getPacket), 파트너 서류 업로드·열람(partnerPortal.uploadDoc·docs), 파트너 계좌 조회·저장(partnerPortal.getBankAccount·saveBankAccount), 관리자 계좌 열람(partnerAdmin.revealBankAccount), 정산 CSV(partnerAdmin.exportSettlementCsv·settlementExport 의 기간 내보내기), 본사 리포트 생성(hqReportExport.create), 마케팅 동의 CSV(marketingConsents.exportCsv), 감사 로그 CSV(auditLogs 의 exportCsv), 문자(smsSend.preview·send). 경로를 못 찾은 항목은 빼지 말고 REPORT 에 "미발견"으로.
- 킬스위치 상태를 모를 때(1초 타임아웃·`state:"failed"`·throw): 요청 경로가 `/api/trpc/` 이고 프로시저 이름 목록(쉼표 배치, URL 인코딩된 `%2C`·`%2c` 포함 — `decodeURIComponent` 실패 시 원문으로 비교) 중 하나라도 민감 목록에 있으면 **503 `{error:"MAINTENANCE_UNKNOWN"}`**, 아니면 기존처럼 통과. 킬스위치가 확실히 켜진 경우의 기존 동작(503 MAINTENANCE + 면제 목록)은 그대로.
- 실패하는 시험 먼저(`_core/maintenanceGate.test.ts`): ① 타임아웃(가짜 타이머 1초 초과) + `/api/trpc/consultationsExport.exportCsv` → 503 ② 같은 조건 + 배치 `/api/trpc/products.list,smsSend.send` → 503 ③ 같은 조건 + `%2C` 인코딩 배치 → 503 ④ 같은 조건 + 잘못된 인코딩(`%E0%A4%A`)이 섞인 비민감 경로 → 예외 없이 통과 ⑤ `state:"failed"` + 계좌 조회 경로 → 503 ⑥ 함수가 throw + 민감 → 503, 비민감 → 통과 ⑦ 같은 조건 + 비민감 `/api/trpc/products.list` → 통과(기존 (f) 유지) ⑧ `/api/health` → 언제나 통과 ⑨ 정상(fresh, 킬스위치 off) + 민감 → 통과.
- 별건(고치지 말고 REPORT 에 사실만): 면제 목록의 `featureFlags.list` 는 존재하지 않는 프로시저명(실제는 listAll).

### 4. 가격 규칙·특판 코드 (pricingRulesRead.ts, pricingRules.ts, AdminPricingRules.tsx)
- `loadPublicPricingRules`: Firestore 읽기 오류는 throw(삼키지 마라). 문서 없음 → DEFAULT(기존 유지).
- `pricingRules.get` 의 catch 에서 DEFAULT 반환 제거 → `captureServerError` 후 `TRPCError({ code: "SERVICE_UNAVAILABLE", message: "가격 정보를 잠시 불러올 수 없습니다" })`(내부 원인 문구 금지). `cachedPublicRead` 가 stale 폴백을 먼저 시도하므로 마지막 정상값이 있으면 그 값이 나간다.
- `validateSpecialCode`: 반환을 허용목록 `{ code, label, channel, active, validFrom, validTo }` 로만. 없음·비활성·기간 밖 → null(기존). **validFrom·validTo 가 날짜로 파싱되지 않으면(공백·"garbage"·빈 문자열) null**(지금은 Invalid Date 비교가 모두 false 라 활성으로 통과한다 — pricingRules.ts:102-105).
- `AdminPricingRules.tsx`: `pricingRules.get` 이 오류면 편집 폼을 채우지 말고 오류 문구 + 저장 버튼 비활성(서버 기본값으로 실제 규칙을 덮는 경로 차단). 문구는 화면의 기존 오류 문구 형식을 따르고, 새 문구는 한국어 하드코딩 금지 — 기존 i18n 키가 없으면 `t()` 키를 만들지 말고 화면에 이미 있는 공용 오류 컴포넌트/문구를 재사용한다(locales 는 owns 아님).
- 실패하는 시험 먼저: `server/pricingRules.failure.test.ts` — ① Firestore throw + stale 캐시 있음 → 그 값(DEFAULT 아님 단언: stale 값의 registrationFee 를 DEFAULT 와 다르게) ② Firestore throw + 캐시 없음 → SERVICE_UNAVAILABLE, 응답 메시지에 'Firestore'·'index'·'https://' 0 ③ 문서 없음 → DEFAULT ④ 성공 후 Firestore throw 시 stale 키가 DEFAULT 로 덮이지 않음. `prc2.test.ts` 의 "Firestore throw → 기본값" 단언은 새 정책으로 고치고 REPORT 에 이유. `formAbuse.test.ts` 에 validateSpecialCode 문서에 `internalNote`·`createdBy` 를 넣어 반환에서 빠지는지 단언 추가, validTo " "·"garbage"·validFrom 빈 문자열 → null, 경계(지금 시각 = validTo) 동작을 기존 비교식 그대로 단언.
- 고객 화면이 `pricingRules.get` 오류를 어떻게 렌더하는지는 **고치지 말고** 호출부 11곳(EstimateReceiptWidget, StoreCartDrawer, StoreBenefits, StoreCategory, StoreProductBody, StoreSearch, ProductCombos, AdminProductList, LeadQuoteSimulator, CtiSalesCopilotWidget, AdminPricingRules)을 grep 해 각각 오류 시 동작(크래시/빈 값/클라이언트 DEFAULT 폴백)을 REPORT 표로 남긴다(후속 배치 근거).

## 절대 하지 마라 / 해도 되는 것
- 하지 마라: `listFeatureFlags()` 반환형 변경, app.ts 수정, 정산·계좌 라우터 수정, locales 수정, publicReadCache.ts 수정, DEFAULT_PRICING_RULES 값 변경, 금고 접근, push.
- 해도 된다: featureFlags.ts·flagGuard.ts·maintenanceGate.ts 내부 리팩터와 헬퍼 추가(같은 파일 안), owns 의 시험 파일에 시험 추가·기존 단언을 새 정책에 맞게 수정(REPORT 에 이유), public-writes.json 재생성 명령 실행.

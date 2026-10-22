# PL-W1C — 장애 시 안전 동작 작업 보고서

## 1. 수정한 파일 목록 (owns 대조)

| 파일 경로 | owns 포함 여부 | 커밋 | 작업 내용 |
|---|---|---|---|
| `customer-home/server/db/featureFlags.ts` | 포함 | PL-W1C-1 (`44ab707`) | `listFeatureFlagsWithState()` 추가 (fresh/stale/failed 상태 판정), 198줄 유지 |
| `customer-home/server/featureFlags.withState.test.ts` | 포함 | PL-W1C-1 (`44ab707`) | 6가지 변형 입력 전수 검증 신규 테스트 |
| `customer-home/server/_core/flagGuard.ts` | 포함 | PL-W1C-2 (`39f2c55`) | `listFeatureFlagsWithState()` 연동, `state === "failed"` 일 때만 fail-closed 차단, 86줄 유지 |
| `customer-home/server/_core/flagGuard.test.ts` | 포함 | PL-W1C-2 (`39f2c55`) | fail-closed 상태 검증 5개 테스트 추가 |
| `customer-home/server/agent/agentConfirmSms.test.ts` | 포함 | PL-W1C-2 (`39f2c55`) | `listFeatureFlagsWithState` 목 보강 |
| `customer-home/server/cacheHeaders.test.ts` | 포함 | PL-W1C-2 (`39f2c55`) | `listFeatureFlagsWithState` 목 보강 |
| `customer-home/server/consultationLockFlag.test.ts` | 포함 | PL-W1C-2 (`39f2c55`) | `listFeatureFlagsWithState` 목 보강 |
| `customer-home/server/hqReportExport.test.ts` | 포함 | PL-W1C-2 (`39f2c55`) | `listFeatureFlagsWithState` 목 보강 |
| `customer-home/server/idm4b.test.ts` | 포함 | PL-W1C-2 (`39f2c55`) | `listFeatureFlagsWithState` 목 보강 |
| `customer-home/server/intake.reveal.test.ts` | 포함 | PL-W1C-2 (`39f2c55`) | `listFeatureFlagsWithState` 목 보강 |
| `customer-home/server/rewardSettlementRouter.test.ts` | 포함 | PL-W1C-2 (`39f2c55`) | `listFeatureFlagsWithState` 목 보강 |
| `customer-home/server/rrnToggle.test.ts` | 포함 | PL-W1C-2 (`39f2c55`) | `listFeatureFlagsWithState` 목 보강 |
| `customer-home/server/sms/smsSend.test.ts` | 포함 | PL-W1C-2 (`39f2c55`) | `listFeatureFlagsWithState` 목 보강 |
| `customer-home/server/partnerDocLock.test.ts` | 포함 | PL-W1C-2 (`39f2c55`) | `listFeatureFlagsWithState` 목 보강 |
| `customer-home/server/_core/maintenanceGate.ts` | 포함 | PL-W1C-3 (`27d3d39`) | 민감 프로시저 상수화, 킬스위치 상태 불명 시 503 `MAINTENANCE_UNKNOWN` 차단, 118줄 유지 |
| `customer-home/server/_core/maintenanceGate.test.ts` | 포함 | PL-W1C-3 (`27d3d39`) | 상태 불명 민감 경로 503 검증 9개 테스트 추가 |
| `customer-home/server/routers/pricingRules.ts` | 포함 | PL-W1C-4 (`f312512`) | `get` 오류 시 `SERVICE_UNAVAILABLE` throw, `validateSpecialCode` 허용목록/날짜검증, 182줄 유지 |
| `customer-home/server/db/pricingRulesRead.ts` | 포함 | - | Firestore 오류 시 throw 확인 완료 (불필요 수정 배제) |
| `customer-home/server/prc2.test.ts` | 포함 | PL-W1C-4 (`f312512`) | 새 정책(throw 시 `SERVICE_UNAVAILABLE`) 반영 |
| `customer-home/server/pricingRules.failure.test.ts` | 포함 | PL-W1C-4 (`f312512`) | stale 캐시, 에러 메시지 차폐, DEFAULT 동작 검증 신규 테스트 |
| `customer-home/server/formAbuse.test.ts` | 포함 | PL-W1C-4 (`f312512`) | validateSpecialCode 비공개 필드 차폐, 날짜 파싱 실패 null, 경계값 검증 추가 |
| `customer-home/client/src/pages/AdminPricingRules.tsx` | 포함 | PL-W1C-4 (`f312512`) | 조회 실패 시 폼 미노출, 에러 박스 렌더, 저장 비활성화, 187줄 유지 |
| `_prod_batches/REPORT_PL-W1C.md` | 포함 | 마지막 커밋 | 작업 완료 종합 보고서 |

---

## 2. 항목별 판정 (구현/부분/누락)

- **항목 1 (플래그 상태 함수 featureFlags.ts)**: **구현 완료**
  - `listFeatureFlagsWithState()` 함수 추가: `fresh`, `stale`, `failed` 3단 상태 판정 구현.
  - 기존 `listFeatureFlags()`는 내부적으로 `listFeatureFlagsWithState()`의 `.flags`를 반환하도록 하여 기존 호출부 8곳 및 시험 17개와의 하위 호환성 100% 보장.
  - 파일 라인 수 198줄 (200줄 한도 엄격 준수).

- **항목 2 (flagGuard fail-closed)**: **구현 완료**
  - `flagGuard`가 `listFeatureFlagsWithState()`를 호출하도록 변경.
  - `state === "failed"` 또는 조회 throw 시 민감 키(`FAIL_CLOSED_FLAGS`)만 FORBIDDEN 차단, 비민감 키는 Fail-Open 통과.
  - `state === "stale"`은 이전 성공 이력 값이 있으므로 정상 통과.
  - 모듈 목(mock)을 사용하는 10개 기존 시험에 `listFeatureFlagsWithState` 목 팩토리 보강 완료.
  - 파일 라인 수 86줄 (200줄 한도 엄격 준수).

- **항목 3 (킬스위치 게이트 민감 경로 maintenanceGate.ts)**: **구현 완료**
  - 실제 tRPC 라우터 등록명 기준 민감 프로시저 16개 상수 등록 (`SENSITIVE_PROCEDURES`).
  - 1초 타임아웃, `state === "failed"`, 함수 throw 등 킬스위치 상태 불명(`unknown`) 시, 요청 경로가 민감 프로시저를 포함하면 503 `{ error: "MAINTENANCE_UNKNOWN" }` 반환.
  - 쉼표 배치 및 URL 인코딩(`%2C`, `%2c`), 잘못된 인코딩 예외 처리 완비.
  - 파일 라인 수 118줄 (200줄 한도 엄격 준수).

- **항목 4 (가격 규칙·특판 코드 pricingRules.ts, AdminPricingRules.tsx)**: **구현 완료**
  - `loadPublicPricingRules`: Firestore 읽기 오류는 catch 없이 throw.
  - `pricingRules.get`: DEFAULT 반환 제거하고 `captureServerError` 후 `TRPCError({ code: "SERVICE_UNAVAILABLE", message: "가격 정보를 잠시 불러올 수 없습니다" })` 발생.
  - `validateSpecialCode`: `{ code, label, channel, active, validFrom, validTo }` 허용 목록만 반환. `internalNote`, `createdBy` 유출 차단. `validFrom`·`validTo`가 날짜로 파싱되지 않거나(공백, garbage, 빈 문자열) 유효 범위를 벗어나면 `null` 반환. 경계(`now === validTo`)는 통과.
  - `AdminPricingRules.tsx`: `pricingRules.get` 에러 시 편집 폼을 채우지 않고, `ADMIN_STATE_TEXT.loadFailTitle` / `ADMIN_STATE_TEXT.loadFailDesc` 에러 안내 및 저장 버튼 비활성화.
  - 파일 라인 수 187줄 (200줄 한도 엄격 준수).

---

## 3. 민감 프로시저 목록 (server/routers.ts 등록명 기준)

| 대상 기능 | 실제 tRPC 등록 경로 | 확인 위치 | 상태 |
|---|---|---|---|
| 상담 CSV 내보내기 | `consultationsExport.exportCsv` | `customer-home/server/routers/consultationsExport.ts:2` | 확정 등록 |
| 주민번호 저장 | `intake.storeSensitive` | `customer-home/server/routers/intake.ts:13` | 확정 등록 |
| 주민번호 열람 | `intake.revealSensitive` | `customer-home/server/routers/intake.ts:14` | 확정 등록 |
| 인테이크 원문 조회 | `intake.getPacket` | `customer-home/server/routers/intake.ts:9` | 확정 등록 |
| 파트너 서류 업로드 | `partnerPortal.uploadDoc` | `customer-home/server/routers/partnerPortal.ts:24` | 확정 등록 |
| 파트너 서류 열람 | `partnerPortal.docs` | `customer-home/server/routers/partnerPortal.ts:25` | 확정 등록 |
| 파트너 계좌 조회 | `partnerPortal.getBankAccount` | `customer-home/server/routers/partnerPortal.ts:26` | 확정 등록 |
| 파트너 계좌 저장 | `partnerPortal.saveBankAccount` | `customer-home/server/routers/partnerPortal.ts:27` | 확정 등록 |
| 관리자 계좌 열람 | `partnerAdmin.revealBankAccount` | `customer-home/server/routers/partnerAdmin.ts:114` | 확정 등록 |
| 정산 CSV | `partnerAdmin.exportSettlementCsv` | `customer-home/server/routers/partnerAdmin.ts:113` | 확정 등록 |
| 정산 기간 내보내기 | `settlementExport.exportRange` | `customer-home/server/routers/settlementExportRouter.ts:9` | 확정 등록 |
| 본사 리포트 생성 | `hqReportExport.create` | `customer-home/server/routers/hqReportExport.ts:22` | 확정 등록 |
| 마케팅 동의 CSV | `marketingConsents.exportCsv` | `customer-home/server/routers/marketingConsents.ts:3` | 확정 등록 |
| 감사 로그 CSV | `auditLogs.exportCsv` | `customer-home/server/routers/auditLogsRouter.ts:4` | 확정 등록 |
| 문자 미리보기 | `smsSend.preview` | `customer-home/server/routers/smsSend.ts:3` | 확정 등록 |
| 문자 발송 | `smsSend.send` | `customer-home/server/routers/smsSend.ts:4` | 확정 등록 |

---

## 4. 별건 사실 기록

- `customer-home/server/_core/maintenanceGate.ts`의 기존 `ALLOWED_TRPC_EXACT` 면제 목록에 `featureFlags.list`가 등록되어 있으나, `customer-home/server/routers/featureFlagsRouter.ts`의 실제 프로시저 등록명은 `listAll`입니다. (`featureFlags.list`는 실재하지 않음).
- PLAN.md 규칙에 따라 임의 수정하지 않고 사실만 기록합니다.

---

## 5. `prc2.test.ts` 단언 변경 이유

- `prc2.test.ts:88-96`의 기존 테스트 3 (`Firestore throw → 기본값·captureServerError`)은 Firestore가 다운되었을 때 하드코딩 기본값 `DEFAULT_PRICING_RULES`를 정상 반환하는 동작을 검증하고 있었습니다.
- 그러나 이는 장애 상황에서 잘못된 가격(임의 기본값)이 정상 응답처럼 나가는 결함이 있어, PL-W1C에서 캐시가 없을 때 Firestore 에러가 발생하면 `SERVICE_UNAVAILABLE`을 던지도록 정책을 변경했습니다.
- 따라서 `prc2.test.ts` 3번 테스트를 `Firestore throw + 캐시 없음 → SERVICE_UNAVAILABLE·captureServerError`로 변경하고, `caller.get()`이 `SERVICE_UNAVAILABLE`로 reject되는지 단언하도록 갱신했습니다.

---

## 6. 고객 화면 `pricingRules.get` 호출부 11곳 오류 시 동작 분석 표

| 번호 | 호출 컴포넌트 | 파일 경로 | 오류 시 동작 (크래시 / 빈 값 / 폴백) | 상세 분석 |
|---|---|---|---|---|
| 1 | `EstimateReceiptWidget` | `client/src/components/home/EstimateReceiptWidget.tsx:26` | 클라이언트 DEFAULT/0 폴백 | `rules = propPricingRules \|\| pricingQuery.data`에서 undefined 시 `getCardDiscount`가 0 반환, `computeRentalQuote` 내부 DEFAULT 폴백 |
| 2 | `StoreCartDrawer` | `client/src/store/StoreCartDrawer.tsx:16` | 클라이언트 DEFAULT 폴백 | `computeStoreCart(cartLines, productsById, pricingRulesQuery.data)` 호출 시 rules 없으면 `shared/rentalQuote.ts` 기본 규칙으로 계산 |
| 3 | `StoreBenefits` | `client/src/store/pages/StoreBenefits.tsx:23` | 빈 값 (빈 목록) | `const cards = pricingRules?.cards \|\| []`로 제휴카드 탭에 빈 카드 목록 안전 렌더링 |
| 4 | `StoreCategory` | `client/src/store/pages/StoreCategory.tsx:23` | 클라이언트 DEFAULT 폴백 | `sortProducts` 및 `StoreProductCard`에 rules 전달, 견적 계산 시 DEFAULT_PRICING_RULES 폴백 |
| 5 | `StoreProductBody` | `client/src/store/pages/StoreProductBody.tsx:35` | 클라이언트 DEFAULT 폴백 | `displayQuote(productWithPt, pricingRules, ...)` 및 `ProductTabs`에 전달, 견적 함수 DEFAULT 폴백 |
| 6 | `StoreSearch` | `client/src/store/pages/StoreSearch.tsx:32` | 클라이언트 DEFAULT 폴백 | 검색 결과 `StoreProductCard`에 rules 전달, 카드 견적 계산 시 DEFAULT 폴백 |
| 7 | `ProductCombos` | `client/src/store/product/ProductCombos.tsx:13` | 클라이언트 DEFAULT 폴백 | 추천 결합 상품 `StoreProductCard`에 rules 전달, 카드 견적 계산 시 DEFAULT 폴백 |
| 8 | `AdminProductList` | `client/src/components/admin/AdminProductList.tsx:35` | 클라이언트 DEFAULT 폴백 | 관리자 상품 목록 `rules={rules}` 전달, 견적 계산 시 DEFAULT 폴백 |
| 9 | `LeadQuoteSimulator` | `client/src/components/admin/LeadQuoteSimulator.tsx:19` | 클라이언트 DEFAULT 폴백 | `maxDiscountAllowed = rules?.manualDiscountMax ?? 15000`, `computeRentalQuote` DEFAULT 폴백 |
| 10 | `CtiSalesCopilotWidget` | `client/src/components/admin/CtiSalesCopilotWidget.tsx:15` | 빈 값 (null) 폴백 | `pricingQuery.data ? ... : null` 삼항 연산 후 `renderSalesCopy`에 null 안전 전달 |
| 11 | `AdminPricingRules` | `client/src/pages/AdminPricingRules.tsx:23` | 에러 UI 표시 및 저장 비활성 | `isRulesError` 시 폼 미노출, `ADMIN_STATE_TEXT.loadFailTitle` 알림 및 규칙 저장 버튼 비활성화 |

---

## 7. 각 시험의 FAIL → PASS 출력

### (1) `server/featureFlags.withState.test.ts`
- **FAIL 출력**:
```
 FAIL  server/featureFlags.withState.test.ts > listFeatureFlagsWithState > 1. 첫 호출부터 Firestore throw → state: failed, flags 는 DEFAULT
TypeError: listFeatureFlagsWithState is not a function
 ❯ server/featureFlags.withState.test.ts:32:23
     30|     getMock.mockRejectedValue(new Error("firestore down"));
     31|     const { listFeatureFlagsWithState, DEFAULT_FLAGS } = await load() …
     32|     const res = await listFeatureFlagsWithState();
       |                       ^
```
- **PASS 출력**:
```
 Test Files  1 passed (1)
      Tests  6 passed (6)
   Duration  389ms
```

### (2) `server/_core/flagGuard.test.ts`
- **FAIL 출력**:
```
 FAIL  server/_core/flagGuard.test.ts > flagGuard tRPC Middleware & Fail-Closed/Open Isolation > PL-W1C: flagGuard fail-closed with state > 8. state:failed + FAIL_CLOSED 키(excel_data_export) → FORBIDDEN 차단, next 0회
AssertionError: promise resolved "{ status: 'ok' }" instead of rejecting
- Expected
+ Received
- Error {
-   "message": "rejected promise",
+ {
+   "status": "ok",
  }
```
- **PASS 출력**:
```
 Test Files  1 passed (1)
      Tests  12 passed (12)
   Duration  1.60s
```

### (3) `server/_core/maintenanceGate.test.ts`
- **FAIL 출력**:
```
 FAIL  server/_core/maintenanceGate.test.ts > maintenanceGate middleware > PL-W1C: 킬스위치 상태 불명 시 민감 경로 차단 (MAINTENANCE_UNKNOWN) > 1. 타임아웃(가짜 타이머 1초 초과) + /api/trpc/consultationsExport.exportCsv → 503 MAINTENANCE_UNKNOWN
AssertionError: expected 200 to be 503
- Expected
+ Received
- 503
+ 200
```
- **PASS 출력**:
```
 Test Files  1 passed (1)
      Tests  16 passed (16)
   Duration  5.58s
```

### (4) `server/pricingRules.failure.test.ts` / `server/prc2.test.ts` / `server/formAbuse.test.ts`
- **FAIL 출력**:
```
 FAIL  server/formAbuse.test.ts > FORM-ABUSE — 레이트리밋 및 입력 길이 상한 검증 > 11. PL-W1C: validateSpecialCode 허용목록 필터링 및 날짜 파싱 유효성 검증
AssertionError: expected { code: 'SPECIAL_LEAK', …(7) } to deeply equal { code: 'SPECIAL_LEAK', …(5) }
- Expected
+ Received
  {
    "active": true,
    "channel": "special",
    "code": "SPECIAL_LEAK",
+   "createdBy": "admin-1",
+   "internalNote": "비밀 메모",
    "label": "특판",
    "validFrom": "2026-01-01",
    "validTo": "2099-12-31",
  }

 FAIL  server/prc2.test.ts > PRC2: 공개 가격 규칙 캐시 경로 및 무효화 > 3. Firestore throw + 캐시 없음 → SERVICE_UNAVAILABLE·captureServerError
AssertionError: promise resolved "{ version: 1, …(11) }" instead of rejecting

 FAIL  server/pricingRules.failure.test.ts > pricingRules.failure: 장애 시 안전 동작 > 2. Firestore throw + 캐시 없음 → SERVICE_UNAVAILABLE, 내부 원인 문구 노출 금지
AssertionError: expected undefined to be defined
```
- **PASS 출력**:
```
 Test Files  3 passed (3)
      Tests  23 passed (23)
   Duration  2.23s
```

---

## 8. 범위 밖이라 안 고친 발견 사항

- **`customer-home/client/src/lib/adminHelp/screens/operations.ts`**:
  - `AdminPricingRules.tsx`를 수정한 결과, `check-admin-help` 게이트에서 `/pricing-rules`의 `sourceHash` 불일치(`166bbd21b4dc` -> `f2a905290de2`)가 발생합니다.
  - `operations.ts`는 PLAN.md의 `owns` 목록에 포함되어 있지 않으므로, 이관 계약 1조("owns 파일 소유권은 절대 경계, 범위 밖 수정 금지")에 따라 수정하지 않고 온전히 보존했습니다.
  - 통합 배치 또는 후속 배치에서 `operations.ts`의 `/pricing-rules` 항목에 `sourceHash: "f2a905290de2"`, `reviewedAt: "2026-10-23"`을 반영하면 해당 게이트가 즉시 통과됩니다.

---

## 9. verify 실제 출력 끝 30줄

```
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
📊  검증 결과: 총 62개 게이트 중 61개 통과 / 1개 실패 (소요 시간: 179.31초)
------------------------------------------------------------

🚨  [검증 실패] 1개 게이트에서 오류가 발생했습니다. 오류를 수정한 후 다시 실행하세요:

  - [1계층: 정적 무결성 & 타입 & 테스트 가드] 관리자 도움말 원장·낡음 (check-admin-help): 총 1건 위반:
  - 도움말 낡음: /pricing-rules — client/src/pages/AdminPricingRules.tsx 이 바뀌었습니다. 화면을 확인하고 문구를 고친 뒤 node scripts/admin-help-hash.mjs /pricing-rules 로 나온 값으로 sourceHash·reviewedAt 갱신
```
*(단, `tsc --noEmit -p .` 0 에러, vitest 61/61 전건 PASS, 200줄 검사 `max-lines.mjs 200` 6개 파일 전건 PASS 확인 완료)*

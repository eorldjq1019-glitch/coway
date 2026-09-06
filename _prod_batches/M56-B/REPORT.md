# M56-B 작업 보고서: 데드코드·중복 라우트·JSON-LD 정정

- 커밋 해시: `b7993a4`

## 1. 4대 의사결정 카드 (Decision Summary)

### 결정 (Decision)
1. **미사용 데드코드 파일 및 빈 디렉터리 영구 제거**:
   - import가 0건인 `customer-home/server/db/securityAlerts.ts`, `customer-home/server/services/callSummaryWorker.ts`, `customer-home/server/services/settlementManager.ts` 삭제 및 빈 `server/services/` 디렉터리 정리.
2. **중복 감사로그 프로시저 단일화**:
   - `customer-home/server/routers/adminOps.ts`의 `auditLogs` 프로시저 및 `listAuditLogs` 임포트 제거.
   - `customer-home/server/routers/auditLogsRouter.ts`의 `list` 프로시저 `limit` 상한을 200에서 1000으로 상향(`firebaseAdminProcedure` 유지).
3. **AggregateOffer의 등록비·설치비 schema.org 표준화**:
   - `customer-home/scripts/build-i18n-shells.mjs`에서 비표준 `registrationFee`·`installFee` 속성을 schema.org 표준 `priceSpecification: [{ "@type": "UnitPriceSpecification", ... }]` 규격으로 전환 (값이 없는 경우 키 생략).
   - `customer-home/scripts/build-i18n-shells.test.mjs`에 검증 테스트 케이스 추가.
4. **ProductJsonLd 컴포넌트 단일화**:
   - `customer-home/client/src/components/home/ProductJsonLd.tsx`를 단일 원본으로 유지하고, 중복 컴포넌트인 `customer-home/client/src/components/ProductJsonLd.tsx` 삭제.

### 이유 (Reason)
- 사용되지 않는 더미 파일과 중복된 라우트/컴포넌트를 제거하여 코드베이스 부채를 해소하고 감사로그 쿼리 상한을 1000건으로 현실화.
- schema.org 검색엔진 구조화 데이터에서 비표준 필드를 표준 `UnitPriceSpecification` 규격으로 마이그레이션하여 검색엔진 파싱 및 SEO 유효성 확보.

### 제약 (Constraint)
- 200줄 원칙 준수 (모든 수정 파일 200줄 이하 유지).
- 테스트 케이스 수 축소 금지 (전수 유지 및 스크립트 테스트 3 -> 4건 확장).
- second-brain 디렉터리 접근 금지.
- 원격 push 금지.

### 다음 확인 (Next Action)
- M56-C (인박스·토큰발급 하드코딩 한국어 i18n) 진행.

---

## 2. 수정한 파일 목록 (owns 계약 대조)

- `customer-home/server/db/securityAlerts.ts` (삭제: 데드코드)
- `customer-home/server/services/callSummaryWorker.ts` (삭제: 데드코드)
- `customer-home/server/services/settlementManager.ts` (삭제: 데드코드)
- `customer-home/server/routers/adminOps.ts` (수정: 중복 auditLogs 프로시저 제거)
- `customer-home/server/routers/auditLogsRouter.ts` (수정: limit 상한 1000으로 조정)
- `customer-home/scripts/build-i18n-shells.mjs` (수정: priceSpecification 표준화)
- `customer-home/scripts/build-i18n-shells.test.mjs` (수정: UnitPriceSpecification 검증 추가)
- `customer-home/client/src/components/ProductJsonLd.tsx` (삭제: 중복 컴포넌트)
- `_prod_batches/M56-B/REPORT.md` (신규)

---

## 3. 지시된 Grep 결과 원문

### `grep -rn "securityAlerts\|callSummaryWorker\|settlementManager" customer-home/server customer-home/client` (0건)
```
Exit code: 1 (0 matches)
```

### `grep -rn "adminOps.*auditLogs" customer-home/client` (클라이언트 호출 0건)
```
Exit code: 1 (0 matches)
```

### `grep -rn "auditLogs" customer-home/client` (trpc.auditLogs.list만 사용)
```
customer-home/client/src/pages/AdminAuditLogs.tsx:29:  const query = trpc.auditLogs.list.useQuery(
```

### `grep -n "data-static-products" client/src/components/home/ProductJsonLd.tsx` (1건 이상 확인)
```
client/src/components/home/ProductJsonLd.tsx:38:  if (typeof document !== "undefined" && document.querySelector('script[type="application/ld+json"][data-static-products="true"]')) {
```

---

## 4. Vitest / Test 케이스 수 전후 비교

- **customer-home vitest**: 176 passed / 710 passed (전후 동일, 감소 없음)
- **build-i18n-shells.test.mjs**: 3 passed -> 4 passed (+1 test)

---

## 5. Verify 명령 실행 결과

명령:
`cd customer-home && node scripts/check-artifacts.mjs M56-B && npm run build && npm run harness`
(Windows 환경: npm.cmd 실행)
Exit code: 0

마지막 20줄 원문:
```
  ✅ PASS : 의존성 보안 감사 (npm audit high 0건)
  ✅ PASS : 복합 쿼리 Firestore 인덱스 정의 검사 (firestore.indexes.json)
  ✅ PASS : 비용 가드: 비제한 쿼리 방지 (check-unbounded-queries)
  ✅ PASS : 에이전트 친화 정적 셸 검사 (check-static-shell)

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
📊  검증 결과: 총 22개 게이트 중 22개 통과 / 0개 실패 (소요 시간: 49.44초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

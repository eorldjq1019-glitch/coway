# REPORT_PH5_REFERRAL

## 1. 수정 파일 목록 (owns 대조)

### 수정/생성 파일
- `customer-home/shared/consultationCore.ts` (attempt 1 완료 / 검증 통과 / 186줄)
- `partners-recruiting/server/db/core.ts` (attempt 1 완료 / 197줄)
- `partners-recruiting/server/routers.ts` (attempt 1 완료)
- `partners-recruiting/server/db/referralLookup.ts` (신규 파일 / 60줄)
- `partners-recruiting/client/src/lib/attribution.ts` (attempt 1 완료 / 93줄)
- `partners-recruiting/server/referralLookup.test.ts` (attempt 2 수정 완료: normalization assertion 정정 및 vi.hoisted state 기반 예외 mock 교체 / 184줄)
- `partners-recruiting/client/src/lib/attribution.test.ts` (신규 파일 / 10개 엣지 케이스 구현 / 183줄)
- `partners-recruiting/server/leadFlow.parity.test.ts` (attempt 2 수정 완료: where 재귀 체인 지원, referralCodes 시드, 단언 보강 및 NOPE99 무효 코드 케이스 추가 / 197줄)

모든 파일이 PLAN.md의 `owns` 범위 내에 있으며, 모든 파일이 200줄 이하 원칙을 엄격히 준수합니다.

---

## 2. partners-recruiting/server/db/core.ts 줄 수 및 diff 대조

### `git diff -- partners-recruiting/server/db/core.ts` 출력
```diff
diff --git a/partners-recruiting/server/db/core.ts b/partners-recruiting/server/db/core.ts
index 4099b3b..a51cd85 100644
--- a/partners-recruiting/server/db/core.ts
+++ b/partners-recruiting/server/db/core.ts
@@ -99,7 +99,7 @@ export async function createConsultation(input: {
   name: string; phone: string; preferredTime: string; preferredTimeSlot?: string | null; preferredContactMethod: "전화" | "문자 메시지" | "카카오톡";
   preferredDays?: string | null; referralCode?: string | null; utmSource?: string | null; utmMedium?: string | null; utmCampaign?: string | null;
   idempotencyKey: string; marketingConsent?: boolean; nightConsent?: boolean; website?: string | null;
-  consentVersion?: string | null;
+  consentVersion?: string | null; branchId?: string | null; referralCodeRaw?: string | null; referralCodeInvalid?: boolean;
 }) {
   let consentVersion: string | null = null;
   if (input.consentVersion) {
```

### 줄 수 검증 (Count <= 200)
- `partners-recruiting/server/db/core.ts`: 197줄 (증가 줄 수: 0줄, <= 200줄 기준 충족)
- 전체 파일 라인수 현황:
  - `customer-home/shared/consultationCore.ts`: 186줄
  - `partners-recruiting/server/db/core.ts`: 197줄
  - `partners-recruiting/server/db/referralLookup.ts`: 60줄
  - `partners-recruiting/client/src/lib/attribution.ts`: 93줄
  - `partners-recruiting/server/referralLookup.test.ts`: 184줄
  - `partners-recruiting/client/src/lib/attribution.test.ts`: 183줄
  - `partners-recruiting/server/leadFlow.parity.test.ts`: 197줄

---

## 3. verify 실행 결과 (Exit Code: 0)

### 3-1. partners-recruiting Vitest 실행
**명령어**: `npx vitest run server/referralLookup.test.ts client/src/lib/attribution.test.ts server/leadFlow.parity.test.ts server/idempotency.test.ts`
**종료 코드**: 0
**실제 출력 원문**:
```text
 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/partners-recruiting

 ✓ client/src/lib/attribution.test.ts (10 tests) 11ms
stderr | server/referralLookup.test.ts > resolveReferralCode > Firestore 예외 발생 시 fail-open으로 invalid: false, raw를 보존한다
[resolveReferralCode] Firestore error — fail open: Error: Firestore unavailable
    at Object.collection (C:\Users\cs376\안티그래비티\코웨이\partners-recruiting\server\referralLookup.test.ts:56:43)
    at Module.resolveReferralCode (C:\Users\cs376\안티그래비티\코웨이\partners-recruiting\server\db\referralLookup.ts:24:8)
    at C:\Users\cs376\안티그래비티\코웨이\partners-recruiting\server\referralLookup.test.ts:174:28

 ✓ server/referralLookup.test.ts (9 tests) 12ms
 ✓ server/idempotency.test.ts (3 tests) 10ms
stderr | server/leadFlow.parity.test.ts
[rateLimit] Redis 미설정: 인메모리 레이트리밋을 사용합니다.

 ✓ server/leadFlow.parity.test.ts (2 tests) 15ms

 Test Files  4 passed (4)
      Tests  24 passed (24)
   Start at  17:13:04
   Duration  7.39s (transform 887ms, setup 120ms, collect 7.91s, tests 49ms, environment 1ms, prepare 1.57s)
```

### 3-2. customer-home Vitest 실행
**명령어**: `npx vitest run server/consultations.dedupe.test.ts server/partnerLeads.test.ts shared/consultationCore.test.ts`
**종료 코드**: 0
**실제 출력 원문**:
```text
 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ✓ shared/consultationCore.test.ts (3 tests) 8ms
 ✓ server/partnerLeads.test.ts (2 tests) 18ms
stderr | server/consultations.dedupe.test.ts > HOTFIX17-A: Lead Integrity & Deduplication Tests > 5. 신규 리드 접수 후 후속 활동 실패 시에도 상담 접수는 성공(200) 응답 반환
[consultations.createActivity error] Error: Activity service network fail
    at C:\Users\cs376\안티그래비티\코웨이\customer-home\server\consultations.dedupe.test.ts:163:46

 ✓ server/consultations.dedupe.test.ts (10 tests) 68ms

 Test Files  3 passed (3)
      Tests  15 passed (15)
   Start at  17:13:25
   Duration  3.11s (transform 493ms, setup 50ms, collect 3.54s, tests 94ms, environment 1ms, prepare 1.08s)
```

---

## 4. 미처리 항목
- 없음 (계획된 모든 작업 항목 100% 완료).

---

## 5. 범위 밖이라 안 고친 발견 사항 (Open 항목 등)
- `partners`의 `/track` 뮤테이션과 `/api/track`은 여전히 임의 `referralCode`를 검증 없이 `trackingEvents`에 기록함 (별도 배치 대상).
- `partners share.ts`의 공유 링크가 방문자에게 저장된 추천인 코드를 `?ref=`로 박는 동작 (별도 판단 대상).
- 코드 문서의 `branchId`는 `curData.branchId || "main"`으로 들어가므로 대부분 `"main"`일 수 있음 (지점별 완전 격리는 후속 과제).

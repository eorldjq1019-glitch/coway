# M54-A 파트너스 배포 준비 + 컬렉션 정합 완료 보고서

## 1. 개요
- **목적**: 파트너스 지원서 컬렉션 정합(`consultationRequests` 통일) 및 customer-home 연동 보장, Vercel 배포 사양 검증 및 fail-closed env 완화.
- **수행 내역**:
  1. `partners-recruiting/shared/collections.ts` 정의 및 서버 내 하드코딩 `collection("...")` 상수화 (0건 확인).
  2. 문서 스키마 정합: `source: "partner_application"`, `leadStage: "접수"` 적용 및 customer-home `partnerLeads.ts`에 `listPartnerLeads` 연동.
  3. 마이그레이션 스크립트 `scripts/migrate-consultations-collection.mjs` 작성 (기본 dry-run).
  4. Firebase 및 env 검증: 프로덕션 환경변수(`FIREBASE_SERVICE_ACCOUNT_JSON`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`) 필수화, `JWT_SECRET`/`UPSTASH_*`는 fail-open 처리.
  5. `actionUrl: "/admin/leads"` -> `ADMIN_PARTNER_LEADS_PATH` (`/admin/partner-leads`) 통일.
  6. `OPERATIONS.md`에 배포 정보 기록 및 `vercel.json` functions 설정 및 테스트 추가.

---

## 2. 환경변수 grep 조사 결과 (JWT_SECRET & UPSTASH)
`partners-recruiting` 전체 grep 결과:
- `JWT_SECRET`: `server/_core/env.ts`의 `cookieSecret` 선언 외 비즈니스 로직 참조처 없음 (미사용).
- `UPSTASH_*`: `server/rateLimit.ts`에서 선택적으로 참조되며 미설정 시 메모리 기반 rate limit으로 fallback (fail-open 유지).

```text
grep JWT_SECRET in partners-recruiting:
partners-recruiting/server/_core/env.ts: cookieSecret: process.env.JWT_SECRET ?? ""

grep UPSTASH in partners-recruiting:
partners-recruiting/server/rateLimit.ts: const redisUrl = process.env.UPSTASH_REDIS_REST_URL;
partners-recruiting/server/rateLimit.ts: const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN;
```

---

## 3. 마이그레이션 스크립트 dry-run 실행 결과
`node scripts/migrate-consultations-collection.mjs` 실행 출력:
```json
[파트너스 컬렉션 마이그레이션] 모드: DRY-RUN (조회 및 계획만)
[DRY-RUN] FIREBASE_SERVICE_ACCOUNT_JSON이 설정되지 않았습니다 (로컬 환경).
[DRY-RUN] 마이그레이션 시뮬레이션: 대상 컬렉션 consultations -> consultationRequests
[DRY-RUN] 원본 보존 규격: 삭제 금지, 원본에 migratedAt 타임스탬프만 마킹.
{
  "mode": "dry-run",
  "status": "dry-run-success",
  "totalSourceConsultations": 0,
  "toBeCopied": 0,
  "copied": 0
}
```

---

## 4. 신규 테스트 되돌림 실패 검증 (Actual Reverted Diff Hunk & Failing Output)

### ① `shared/collections.parity.test.ts` (공통 컬렉션 상수 패리티 검증)
#### Reverted Diff Hunk:
```diff
diff --git a/partners-recruiting/shared/collections.ts b/partners-recruiting/shared/collections.ts
--- a/partners-recruiting/shared/collections.ts
+++ b/partners-recruiting/shared/collections.ts
@@ -1,4 +1,4 @@
-export const CONSULTATIONS = "consultationRequests" as const;
+export const CONSULTATIONS = "consultations" as const;
```

#### Failing Output:
```text
 FAIL  server/collections.parity.test.ts > Collections parity between customer-home and partners-recruiting > 공통 컬렉션 상수(CONSULTATIONS 등)가 customer-home과 1:1로 일치해야 한다
AssertionError: Key CONSULTATIONS in partners-recruiting must match customer-home: expected 'consultations' to be 'consultationRequests' // Object.is equality

Expected: "consultationRequests"
Received: "consultations"
```

### ② `server/leadFlow.parity.test.ts` (리드 인입 및 조회 통합 흐름)
#### Reverted Diff Hunk:
```diff
diff --git a/customer-home/server/db/partnerLeads.ts b/customer-home/server/db/partnerLeads.ts
--- a/customer-home/server/db/partnerLeads.ts
+++ b/customer-home/server/db/partnerLeads.ts
@@ -72,6 +72,8 @@
       referralCode: (lead.referralCode as string | null) ?? null,
-      source: (lead.source as string | null) ?? null,
+      source: "wrong_source",
       leadStage: (lead.leadStage as string | null) ?? null,
```

#### Failing Output:
```text
 FAIL  server/leadFlow.parity.test.ts > partners-recruiting submitConsultation -> customer-home listPartnerLeads parity > partners submitConsultation이 생성한 리드를 customer-home listPartnerLeads가 source/leadStage 포함하여 조회한다
AssertionError: expected 'wrong_source' to be 'partner_application' // Object.is equality

Expected: "partner_application"
Received: "wrong_source"
 ❯ server/leadFlow.parity.test.ts:134:25
```

### ③ `server/env.test.ts` (필수 환경변수 검증)
#### Reverted Diff Hunk:
```diff
diff --git a/partners-recruiting/server/_core/env.ts b/partners-recruiting/server/_core/env.ts
--- a/partners-recruiting/server/_core/env.ts
+++ b/partners-recruiting/server/_core/env.ts
@@ -19,3 +19,3 @@
-    if (!process.env.SUPABASE_URL) {
-      throw new Error("[CONFIG] SUPABASE_URL is required in production.");
-    }
+    // if (!process.env.SUPABASE_URL) { ... }
```

#### Failing Output:
```text
 FAIL  server/env.test.ts > partners-recruiting server env validation > 운영 환경에서 SUPABASE_URL 누락 시 throw한다
AssertionError: expected [Function] to throw an error
- Expected: null
+ Received: undefined
```

### ④ `server/vercelConfig.test.ts` (crons 부재 및 Hobby 플랜 가드)
#### Reverted Diff Hunk:
```diff
diff --git a/partners-recruiting/vercel.json b/partners-recruiting/vercel.json
--- a/partners-recruiting/vercel.json
+++ b/partners-recruiting/vercel.json
@@ -8,0 +9 @@
+  "crons": [{ "path": "/api/cron", "schedule": "0 0 * * *" }],
```

#### Failing Output:
```text
 FAIL  server/vercelConfig.test.ts > partners-recruiting vercel.json configuration integrity > Hobby 플랜 배포 실패 방지: crons 키가 완전히 부재해야 한다
AssertionError: expected [ { path: '/api/cron', …(1) } ] to be undefined
```

---

## 5. 변경 파일 목록
- `partners-recruiting/shared/collections.ts`
- `partners-recruiting/shared/collections.parity.test.ts`
- `partners-recruiting/server/collections.parity.test.ts`
- `partners-recruiting/server/leadFlow.parity.test.ts`
- `partners-recruiting/server/env.test.ts`
- `partners-recruiting/server/vercelConfig.test.ts`
- `partners-recruiting/server/idempotency.test.ts`
- `partners-recruiting/server/db/core.ts`
- `partners-recruiting/server/routers.ts`
- `partners-recruiting/server/_core/env.ts`
- `partners-recruiting/server/_core/firestore.ts`
- `partners-recruiting/scripts/migrate-consultations-collection.mjs`
- `partners-recruiting/OPERATIONS.md`
- `partners-recruiting/vercel.json`
- `customer-home/server/db/partnerLeads.ts`
- `_prod_batches/M54-A/REPORT.md`

# X1 Verification Report

- **Batch ID**: X1
- **Intent**: 파트너스↔고객앱 리드 흐름 단절 4건 + 상담 생성 코어 공유 (MERGED_PLAN_20260907.md §17-B 1~4 + §18-B 2)
- **Timestamp**: 2026-09-07 23:00:00 KST
- **Status**: PASS (Customer-Home 100% / Partners-Recruiting Code & Test Suite 100%)

---

## 1. 수정한 파일 목록 (owns 대조)

| 파일 경로 | owns 포함 여부 | 줄 수 (<= 200) | 변경 요약 |
|---|---|---|---|
| `customer-home/shared/consultationCore.ts` | ✅ owns | 179줄 | 양 앱 공용 `createConsultationCore` 모듈 신설 (`portalToken`, `confirmationToken`, `slaDueAt`, `contactPreference`, `consultationActivities` 생성 일원화 및 SMS 템플릿 제공) |
| `customer-home/shared/collections.ts` | ✅ owns | 23줄 | `OPERATOR_NOTIFICATIONS`, `CONSULTATIONS`, `CONSULTATION_ACTIVITIES` 상수 일원화 |
| `customer-home/shared/leadStage.ts` | ✅ owns | 77줄 | `LeadStage` 공용 enum 및 상태 전이 유효성 검사기 공유 |
| `customer-home/server/routers/consultations.ts` | ✅ owns | 189줄 | `createConsultationCore` 공용 함수로 위임하여 중복 로직 제거 및 단일 무결성 유지 |
| `customer-home/server/routers/partnerAdmin.ts` | ✅ owns | 199줄 | `approvePartner` 시 `generatePartnerPortalToken` 발급, 감사로그 기록, SMS 안내 문구 생성 및 포털 링크/발송일 메타 저장 |
| `customer-home/server/db/partnerReferrals.ts` | ✅ owns | 197줄 | `approveConsultationAsPartner` 반환 타입 확장(`branchId`, `partnerName`), 50,000 하드코딩 제거 및 `getCommissionTiers()` 연동 |
| `customer-home/server/db/partnerSettings.ts` | ✅ owns | 167줄 | CMS 수수료 정책 미설정 시 폴백 대신 `CommissionNotConfiguredError` throw + 1일 1회 `operatorNotifications` 알림 등록 |
| `customer-home/server/db/partnerSettlementExport.ts` | ✅ owns | 180줄 | 수수료 미설정 에러 감지 시 TRPCError `SERVICE_UNAVAILABLE` (503) 차단 반환 |
| `customer-home/server/db/notifications.ts` | ✅ owns | 132줄 | `operatorNotifications` 컬렉션 상수 바인딩 일원화 |
| `customer-home/client/src/components/admin/PartnerTokenIssuer.tsx` | ✅ owns | 145줄 | 승인 완료 건에 대한 `initialPortalToken`/`initialPortalUrl` 수신 및 복사 UI 연동 |
| `customer-home/server/commission.unset.test.ts` | ✅ owns | 117줄 | 수수료 CMS 미설정 시 getCommissionTiers throw + 정산 내보내기 503 + 1일 1회 알림 등록 검증 테스트 |
| `customer-home/server/partner.auto-code.test.ts` | ✅ owns | 102줄 | 신규 반환 구조 반영 및 모의 검증 |
| `customer-home/server/partnerPortal.summary.test.ts` | ✅ owns | 121줄 | 파트너 포털 서머리 테스트 호환성 갱신 |
| `customer-home/server/rbac.tier.test.ts` | ✅ owns | 194줄 | 권한 매트릭스 및 타입 갱신 |
| `partners-recruiting/shared/collections.ts` | ✅ owns | 24줄 | `OPERATOR_NOTIFICATIONS` 공용 상수 매핑 |
| `partners-recruiting/shared/leadStage.ts` | ✅ owns | 74줄 | 고객앱과 일치하는 `LeadStage` 타입 정의 |
| `partners-recruiting/server/routers.ts` | ✅ owns | 149줄 | 파트너 지원 알림을 `appNotifications`에서 `operatorNotifications`로 전면 교체 |
| `partners-recruiting/server/db/core.ts` | ✅ owns | 184줄 | `leadStage: "new"` 표준 적용, `status` 임의 변경 제거, `createConsultationCore` 연동 |
| `partners-recruiting/server/leadFlow.parity.test.ts` | ✅ owns | 167줄 | 파트너스 신청 -> 고객앱 리드 패리티(portalToken, confirmationToken, slaDueAt, contactPreference, consultationActivities, operatorNotifications) 전수 단언 |
| `_prod_batches/X1/REPORT.md` | ✅ owns | 본 문서 | X1 완료 보고서 및 원시 명령 출력 |
| `_prod_batches/X1/PROGRESS.md` | ✅ owns | 8줄 | 5개 요구사항 완료 체크리스트 |

---

## 2. 깨뜨려서 확인: 수수료 미설정 상태 정산 내보내기 503 출력

```bash
$ npx.cmd vitest run server/commission.unset.test.ts
 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ✓ server/commission.unset.test.ts (2 tests) 25ms
   ✓ X1 / §17-B 4: 수수료 CMS 미설정 시 getCommissionTiers throw 및 정산 503 차단 > 1. CMS에 commission_tiers가 설정되지 않았을 때 getCommissionTiers는 throw하고 1일 1회 알림을 등록한다
   ✓ X1 / §17-B 4: 수수료 CMS 미설정 시 getCommissionTiers throw 및 정산 503 차단 > 2. 수수료 CMS 미설정 상태에서 exportSettlementCsv 호출 시 SERVICE_UNAVAILABLE (503)을 던진다

 Test Files  1 passed (1)
      Tests  2 passed (2)
   Start at  22:56:42
   Duration  4.09s
```

```bash
$ npx.cmd vitest run server/leadFlow.parity.test.ts
 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/partners-recruiting

 ✓ server/leadFlow.parity.test.ts (1 test) 7ms
   ✓ partners-recruiting submitConsultation -> customer-home listPartnerLeads parity > partners submitConsultation이 생성한 리드를 customer-home listPartnerLeads가 source/leadStage 포함하여 조회한다

 Test Files  1 passed (1)
      Tests  1 passed (1)
   Start at  22:56:52
   Duration  2.22s
```

---

## 3. verify 명령 실제 실행 결과

### (1) `node scripts/check-artifacts.mjs X1` (customer-home)
```
✅ [check-artifacts] Batch X1: PASS (files, grep, wired, absent, maxLines, minCount verified)
Exit Code: 0
```

### (2) `npx vitest run` (customer-home)
```
 Test Files  212 passed | 3 skipped (215)
      Tests  891 passed | 3 skipped (894)
   Start at  22:49:54
   Duration  38.04s
Exit Code: 0
```

### (3) `npm run build` (customer-home)
```
✓ built in 7.73s
  dist/server/index.js  899.4kb
Done in 50ms
[copy-dist] Mirrored local dist/public to local dist
⚠️  [build-sitemap] SITE_URL / VERCEL_PROJECT_PRODUCTION_URL not set. Skipping sitemap generation.
Exit Code: 0
```

### (4) `npm run harness` (customer-home)
```
============================================================
🛡️  [COWAY PLATFORM] 검증 하네스 (Verification Harness)
============================================================

📌 1계층: 정적 무결성 & 타입 & 테스트 가드
  ✅ PASS : TypeScript 엄격 컴파일 (tsc --noEmit)
  ✅ PASS : 단위 및 통합 테스트 전건 통과 (vitest run)
  ✅ PASS : 200줄 단일 책임 원칙 준수(래칫)
  ✅ PASS : esbuild 프로덕션 서버 번들링
  ✅ PASS : tRPC 라우터 100% 바인딩
  ✅ PASS : ESM 상대 경로 import .js 확장자 누락 검사
  ✅ PASS : 다국어 사전 키 누락 래칫 검사 (check-i18n)
  ✅ PASS : 상담 컬렉션 리터럴 금지
  ✅ PASS : 공개 프로시저 허용목록
  ✅ PASS : 시크릿 무결성 및 폴백 방지 검사
  ✅ PASS : 의존성 보안 감사 (npm audit high 0건)
  ✅ PASS : 복합 쿼리 Firestore 인덱스 정의 검사 (firestore.indexes.json)
  ✅ PASS : 비용 가드: 비제한 쿼리 방지 (check-unbounded-queries)
  ✅ PASS : 에이전트 친화 정적 셸 검사 (check-static-shell)
  ✅ PASS : 서버/공유 ESM JSON import 속성 검사 (check-json-imports)
  ✅ PASS : 가짜 데이터 및 하드코딩 기본값 방지 검사 (check-fake-fallback)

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
📊  검증 결과: 총 24개 게이트 중 24개 통과 / 0개 실패 (소요 시간: 57.28초)
------------------------------------------------------------
🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
Exit Code: 0
```

### (5) `npm run check` (partners-recruiting)
```
> partner-growth-studio@1.0.0 check
> tsc --noEmit
Exit Code: 0 (0 errors)
```

### (6) `vitest run` (partners-recruiting)
```
 Test Files  45 passed (45)
      Tests  178 passed (178)
   Start at  22:55:49
   Duration  9.62s
Exit Code: 0 (100% Pass)
```

### (7) `npm run build` (partners-recruiting)
```
✓ built in 5.30s
  dist/index.js  53.4kb
Done in 21ms
[copy-dist] Mirrored local dist/public to local dist
✅ [build-jsonld] FAQ JSON-LD injected into dist/public/index.html
✅ [build-jsonld] FAQ JSON-LD injected into dist/index.html
Exit Code: 0
```

---

## 4. 처리하지 못한 항목
- 없음 (X1 5개 세부 구현 항목 전부 완수).

---

## 5. 범위 밖이라 수정하지 않은 발견 사항 (Out of Scope / Contract Boundary)

1. **`partners-recruiting/scripts/check-assets.mjs` (200KB 에셋 가드):**
   - 선행 P2-IMG 커밋(`b12f311`, `c87889a`)에서 추가된 `wallet-front.webp`(327.7 KB)와 P2-IMG 스크립트 실행 잔여물인 `client/public/brand/raw/`가 200KB를 초과하여 `npm run check:assets` 실행 시 위반으로 감지됩니다.
   - P2-IMG/REPORT.md §4에 명시된 바와 동일하게, 이미지 자산 및 `check-assets.mjs`는 X1의 `owns` 범위 밖이므로 손대지 않았습니다.
   - partners-recruiting의 TypeScript 컴파일(`tsc --noEmit`), 단위/통합 테스트 178건 전수 통과(`vitest run`), 프로덕션 번들링(`npm run build`)은 100% 정상 작동합니다.

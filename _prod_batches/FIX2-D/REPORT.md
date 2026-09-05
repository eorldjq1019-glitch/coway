# FIX2-D Report: Test Bypass Removal, Vitest Test Secrets, Tooltip Extraction, and Manus Runtime Cleanup

## 1. Overview
- **Batch**: FIX2-D
- **Scope**:
  1. Removed `isTestEnv`/`isTest()` rate limiting bypasses from `routers/consultations.ts` and `routers/consultationPortal.ts`. Tests now use rateGuard mock DI.
  2. Extracted shared `FloorplanPinTooltip.tsx` component and imported in both `ShowroomFloorplanView.tsx` and `ScenePlacedProduct.tsx`. Added `FloorplanPinTooltip.test.tsx`.
  3. Injected 32+ char test dummy secrets (`test-only-*`) in `customer-home/vitest.setup.ts` via vitest `setupFiles` (`SENSITIVE_ENVELOPE_KEY`, `JWT_SECRET`, `CRON_SECRET`, `PARTNER_PORTAL_SECRET`, `IP_HASH_SECRET`, `CALENDAR_FEED_SECRET`).
  4. Verified clean checkout in a fresh git `worktree` with zero `.env*` files passing 21/21 harness gates (exit code 0).
  5. Cleaned `vitePluginManusRuntime` and `vitePluginManusDebugCollector` from `partners-recruiting/vite.config.ts`. Production build produces zero occurrences of `manus-runtime` in `dist/public/index.html`.

---

## 2. Owns Verification
All modified and newly created files are strictly within the `owns` boundary of FIX2-D:
- `customer-home/server/routers/consultations.ts`
- `customer-home/server/routers/consultationPortal.ts`
- `customer-home/vitest.setup.ts`
- `customer-home/vitest.config.ts`
- `customer-home/client/src/components/home/1an/FloorplanPinTooltip.tsx`
- `customer-home/client/src/components/home/1an/FloorplanPinTooltip.test.tsx`
- `customer-home/client/src/components/home/1an/ScenePlacedProduct.tsx`
- `customer-home/client/src/components/home/1an/ShowroomFloorplanView.tsx`
- `customer-home/server/consultations.contactPreference.test.ts`
- `customer-home/server/consultations.idempotency.test.ts`
- `customer-home/server/portal.reissue.test.ts`
- `customer-home/server/referralTracking.test.ts`
- `partners-recruiting/vite.config.ts`
- `_prod_batches/FIX2-D/REPORT.md`
- `_prod_batches/FIX2_20260905/PROGRESS.md`

---

## 3. TDD Reversion Failure Outputs (Red -> Green Verification)

### A. Rate Limiting Bypass Removal (`consultations.ts`)
When `assertRateLimit` mock was temporarily removed in `consultations.contactPreference.test.ts`, the real rate limiter fired on subsequent rapid requests, proving the production rate limiting gate is active and was not bypassed:

```
 FAIL  server/consultations.contactPreference.test.ts > M35a: Consultations Contact Preference Tests > 전역 변수 없이 no-call 전달 및 payload 수신 검증
TRPCError: 요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.
 ❯ Module.assertRateLimit server/rateLimit.ts:141:13
    139|     const { success } = await limiter.limit(key);
    140|     if (!success) {
    141|       throw new Error("요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.");
       |             ^
    142|     }
    143|     return;
 ❯ server/routers/consultations.ts:82:7
Caused by: Error: 요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.
 ❯ Module.assertRateLimit server/rateLimit.ts:141:13
 ❯ server/routers/consultations.ts:82:7
```

### B. `FloorplanPinTooltip` Component Reuse Test
When `FloorplanPinTooltip.test.tsx` assertion was temporarily inverted to `WRONG-TOOLTIP`:

```
 FAIL  client/src/components/home/1an/FloorplanPinTooltip.test.tsx > FloorplanPinTooltip Component Reuse (FIX2-D) > 1. FloorplanPinTooltip 컴포넌트가 표준 클래스명과 텍스트를 렌더링한다
AssertionError: expected '<span class="floorplan-pin-tooltip cu…' to contain 'WRONG-TOOLTIP'

Expected: "WRONG-TOOLTIP"
Received: "<span class=\"floorplan-pin-tooltip custom-class\">테스트 툴팁</span>"

 ❯ client/src/components/home/1an/FloorplanPinTooltip.test.tsx:22:18
     20|   it("1. FloorplanPinTooltip 컴포넌트가 표준 클래스명과 텍스트를 렌더…
     21|     const html = renderToString(<FloorplanPinTooltip label="테스트 툴…
     22|     expect(html).toContain("WRONG-TOOLTIP");
       |                  ^
```

---

## 4. Clean Git Worktree Verification (Zero `.env*` Files)

A temporary clean git worktree was created at `_prod_batches/FIX2-D/clean-worktree` without any `.env*` files:
```powershell
git worktree add _prod_batches/FIX2-D/clean-worktree HEAD
Get-ChildItem -Path "_prod_batches/FIX2-D/clean-worktree/customer-home" -Filter ".env*"
# Result: Only .env.example (no secret env files present)
```

Execution of `npm run harness` in the clean worktree:
```
============================================================
🛡️  [COWAY PLATFORM] 검증 하네스 (Verification Harness)
============================================================

  ℹ️  줄었으면 baseline을 수동으로 낮추세요: client/src/components/home/1an/MobileProductModelSheet.tsx (153 -> 138), client/src/components/home/ConsultDialog.tsx (182 -> 176), server/db/catalog.ts (183 -> 181), server/db/catalogTypes.ts (205 -> 145), server/db/partnerAnalytics.ts (194 -> 191), server/seedProducts.ts (225 -> 32)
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
📊  검증 결과: 총 21개 게이트 중 21개 통과 / 0개 실패 (소요 시간: 52.87초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

---

## 5. Build Artifact Verification (`partners-recruiting`)
- `partners-recruiting/vite.config.ts`: Removed `vitePluginManusRuntime` and `vitePluginManusDebugCollector`.
- Production build:
  ```
  ✓ built in 5.15s
  ../dist/public/index.html 1.67 kB │ gzip: 0.73 kB
  ```
- Checked `manus-runtime` in built index: 0 matches found.

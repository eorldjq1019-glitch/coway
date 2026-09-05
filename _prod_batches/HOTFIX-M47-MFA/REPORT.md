# HOTFIX: M47 MFA 강제 완화 및 i18n 셸 VERCEL URL 폴백 보고서

- **작업 일시**: 2026-09-05
- **커밋 의도**: origin/main(d50dea4)에 배포된 M47의 비정상 관리자 잠금 위험(MFA 등록 절차 부재)을 완화하고, Vercel 배포 환경에서 `SITE_URL` 누락 시 `VERCEL_PROJECT_PRODUCTION_URL` 폴백을 적용하여 빌드 실패를 원천 차단.

---

## 1. 수정 및 생성 파일 내역 (`owns` 준수)
1. `customer-home/server/_core/trpc.ts` (181줄, <= 200줄):
   - MFA 검증 로직 2단계 분리:
     - (a) `mfaEnabled && !mfaVerified` -> 즉시 차단 (`FORBIDDEN: 2단계 인증(MFA)이 필요합니다.`)
     - (b) `isManagerPlus && !mfaEnabled` -> 차단하지 않고 `ctx.mfaSetupRequired = true` 플래그 표시만 유지 (M47b에서 강제 전환 예정).
     - 유예기간 (`ENV.mfaSetupGraceUntil`) 초과 시에만 예외 차단 (`FORBIDDEN: MFA_SETUP_REQUIRED`).
     - KST 가드 준수 (`ymdKst()`).
2. `customer-home/server/_core/env.ts` (195줄, <= 200줄):
   - `mfaSetupGraceUntil` 필드 추가 및 `validateCoreEnv` 내 YYYY-MM-DD 포맷 검증 추가.
3. `customer-home/server/mfa.enforce.test.ts` (75줄, <= 200줄):
   - (i) manager·mfaEnabled=false -> 차단 없이 통과 및 `ctx.mfaSetupRequired === true`
   - (ii) manager·mfaEnabled=true·mfaVerified=false -> FORBIDDEN 차단
   - (iii) agent -> 영향 없음 (통과 & mfaSetupRequired=false)
   - (iv) manager·mfaEnabled=false + MFA_SETUP_GRACE_UNTIL 만료 시 -> FORBIDDEN 차단
   - (v) manager·mfaEnabled=false + MFA_SETUP_GRACE_UNTIL 유효 시 -> 통과 & mfaSetupRequired=true
4. `customer-home/scripts/build-i18n-shells.mjs` (125줄, <= 200줄):
   - `--check-env` 옵션 추가: 환경변수 해석 결과 출력 및 exit 0.
   - `SITE_URL` 부재 시 `VERCEL_PROJECT_PRODUCTION_URL` 폴백 연동, 둘 다 부재 시에만 exit 1.

---

## 2. 검증 결과 (`verify`)

### 2.1. Type Check (`npm run check`)
```
> rental-home-experience@1.0.0 check
> tsc --noEmit
(Exit Code: 0)
```

### 2.2. Unit & Integration Tests (`npx vitest run`)
```
Test Files  142 passed | 3 skipped (145)
     Tests  549 passed | 3 skipped (552)
  Duration  18.00s
(Exit Code: 0)
```

### 2.3. Production Build (`npm run build`)
```
✓ built in 6.46s
  dist\server\index.js  520.8kb
[copy-dist] Mirrored local dist/public to local dist
✅ [build-i18n-shells] 8개 언어 정적 셸 생성 완료
(Exit Code: 0)
```

### 2.4. Verification Harness (`npm run harness`)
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
📊  검증 결과: 총 21개 게이트 중 21개 통과 / 0개 실패 (소요 시간: 39.55초)
------------------------------------------------------------
🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

### 2.5. Shell Environment Fallback Verification
```bash
$ node scripts/build-i18n-shells.mjs --check-env
[build-i18n-shells] --check-env:
  SITE_URL: https://coway-home.vercel.app
  VERCEL_PROJECT_PRODUCTION_URL: (unset)
  Resolved URL: https://coway-home.vercel.app

$ node -e "process.env.SITE_URL=''; process.env.VERCEL_PROJECT_PRODUCTION_URL='coway-home-preview.vercel.app'; import('./scripts/build-i18n-shells.mjs')" -- --check-env
[build-i18n-shells] --check-env:
  SITE_URL: (unset)
  VERCEL_PROJECT_PRODUCTION_URL: coway-home-preview.vercel.app
  Resolved URL: https://coway-home-preview.vercel.app

$ node -e "process.env.SITE_URL=''; process.env.VERCEL_PROJECT_PRODUCTION_URL=''; import('./scripts/build-i18n-shells.mjs')"
[build-i18n-shells] Neither SITE_URL nor VERCEL_PROJECT_PRODUCTION_URL is set. Exiting with code 1.
```

---

## 3. Git Commit Info (`git show --stat`)
```
commit bebea05d346241b7b3e5a5801da86514782b45a1
Author: eorldjq1019-glitch <eorldjq1019@gmail.com>
Date:   Sat Sep 5 10:19:45 2026 +0900

    HOTFIX: M47 MFA 표시 전환 + i18n 셸 VERCEL URL 폴백

 _prod_batches/HOTFIX-M47-MFA/REPORT.md      | 110 +++++++++++++++++++++++
 customer-home/scripts/build-i18n-shells.mjs |  11 ++-
 customer-home/server/_core/env.ts           |   4 +
 customer-home/server/_core/trpc.ts          | 130 +++++++++++++---------------
 customer-home/server/mfa.enforce.test.ts    |  78 +++++++++++++++++
 5 files changed, 260 insertions(+), 73 deletions(-)
```

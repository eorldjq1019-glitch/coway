# HOTFIX9-C 완료 보고서: CSP 재착지

## 1. 개요 및 구현 내역

1. **`server/zodJitless.test.ts` 소스 정적 검사 교체**:
   - 런타임에서 `z.config()`를 직접 호출하지 않고, `fs.readFileSync`를 통해 `client/src/main.tsx` 및 `server/_core/index.ts`의 첫 두 줄이 `import { z } from "zod"` 및 `z.config({ jitless: true })`로 선언되어 있는지 정적으로 검증.
   - 테스트 실행 중 전역 zod 인스턴스 오염 원천 차단.

2. **외부 폰트 import 제거 및 CSS 가드 단언**:
   - `client/src/index.css` 내 `@import url('https://fonts.googleapis.com/css2?...')` 제거.
   - `client/src/lib/cssClassGuard.test.ts`에 `index.css` 및 `index.html` 내 `fonts.googleapis.com` 0건 단언 추가.

3. **CSP SSOT 및 vercel.json 동기화**:
   - `customer-home/shared/csp.ts` (SSOT)의 `CSP_DIRECTIVES.styleSrc`에 `https://fonts.googleapis.com`, `fontSrc`에 `https://fonts.gstatic.com` 추가.
   - `buildCspHeaderString()` 및 `CSP_HEADER_VALUE`에 해당 출처 반영.
   - `customer-home/vercel.json`의 `Content-Security-Policy-Report-Only` 헤더와 100% 일치시킴.
   - `server/csp.test.ts` (드리프트 방지 테스트) 및 `server/vercelConfig.test.ts` 통과.

---

## 2. 검증 명령 실행 결과 (Raw Output)

### ① check-artifacts HOTFIX9-C
```
> node scripts/check-artifacts.mjs HOTFIX9-C
✅ [check-artifacts] Batch HOTFIX9-C: PASS (all required files, greps, wired patterns, and counts verified)
```

### ② 단위 테스트 (vitest run server/zodJitless.test.ts server/vercelConfig.test.ts server/csp.test.ts)
```
> npx vitest run server/zodJitless.test.ts server/vercelConfig.test.ts server/csp.test.ts

 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ✓ server/zodJitless.test.ts (2 tests) 3ms
 ✓ server/vercelConfig.test.ts (7 tests) 11ms
 ✓ server/csp.test.ts (5 tests) 4ms

 Test Files  3 passed (3)
      Tests  14 passed (14)
   Start at  23:42:28
   Duration  998ms (transform 111ms, setup 44ms, collect 513ms, tests 18ms, environment 1ms, prepare 378ms)
```

### ③ 프로덕션 빌드 (npm run build)
```
> npm run build
✓ built in 7.01s
dist\server\index.js  845.7kb
Done in 45ms
[copy-dist] Mirrored local dist/public to local dist
```

### ④ 전체 하네스 (npm run harness)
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
📊  검증 결과: 총 23개 게이트 중 23개 통과 / 0개 실패 (소요 시간: 46.19초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

---

## 3. 수정 파일 목록 및 owns 준수 확인
- `customer-home/server/zodJitless.test.ts` (신규)
- `customer-home/client/src/main.tsx`
- `customer-home/server/_core/index.ts`
- `customer-home/client/src/index.css`
- `customer-home/client/src/lib/cssClassGuard.test.ts`
- `customer-home/vercel.json`
- `customer-home/server/vercelConfig.test.ts`
- `customer-home/shared/csp.ts`
- `customer-home/server/csp.test.ts`
- `_prod_batches/HOTFIX9-C/REPORT.md` (신규)
- 전수 `owns` 허용 범위 100% 일치.

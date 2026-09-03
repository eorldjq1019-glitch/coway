# M33b REPORT: 주거 선택 화면 테마 스코프 + 글자색 토큰화

## 1. 개요 및 구현 내용
- **테마 스코프 부여**: `HousingSelectionScreen.tsx` 루트 `<div className="housing-selection-screen" data-theme="showroom">`에 `data-theme="showroom"`을 추가하여, 1단계 화면에서도 `index.css`의 쇼룸 다크 토큰(`--background: #0f1c15`, `--card: #15271e`, `--foreground: #f2f7f4` 등)이 정상 적용되도록 수정.
- **글자색 토큰화**: `HousingSelectionScreen.css`에서 하드코딩된 글자색을 CSS 변수 토큰(`var(--foreground, #f2f7f4)`, `var(--muted-foreground, #a7f3d0)`)으로 전면 치환. 브랜드 강조 녹색(`#34d399`, `#10b981`)은 지침에 따라 유지.
- **가드 테스트 보강**: `cssClassGuard.test.ts`에 `HousingSelectionScreen.tsx`의 `data-theme="showroom"` 존재 여부 및 `HousingSelectionScreen.css` 내 원시 헥스 컬러 미사용 검증 추가 (전건 통과).

---

## 2. 검증 실행 결과

### (1) verify 체인 실행 출력
```
> cmd.exe /c "npm run check && npx vitest run client/src/lib/cssClassGuard.test.ts && node scripts/check-artifacts.mjs M33b && npm run harness"

> rental-home-experience@1.0.0 check
> tsc --noEmit

 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ✓ client/src/lib/cssClassGuard.test.ts (3 tests) 21ms

 Test Files  1 passed (1)
      Tests  3 passed (3)
   Start at  08:16:59
   Duration  458ms (transform 40ms, setup 0ms, collect 34ms, tests 21ms, environment 0ms, prepare 135ms)

✅ [check-artifacts] Batch M33b: PASS (files, grep, wired, absent, maxLines, minCount verified)

> rental-home-experience@1.0.0 harness
> node scripts/harness.mjs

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
📊  검증 결과: 총 16개 게이트 중 16개 통과 / 0개 실패 (소요 시간: 20.68초)
------------------------------------------------------------
🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

---

## 3. 실측 확인
Playwright CLI(1.62.1)가 시스템에 존재하나 로컬 프로젝트 `node_modules` 내 패키지가 없어 임의 설치 금지 지침에 따라:
**Playwright 없음, 클로드 실측 필요**

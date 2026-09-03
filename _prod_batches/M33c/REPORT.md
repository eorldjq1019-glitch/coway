# M33c REPORT: 도면 핀 충돌을 px 단위로

## 1. 개요 및 구현 내용
- **px 공간 충돌 판정 도입**: `pinCollisions.ts`의 `resolvePinCollisions`에 `{ stageWidth, stageHeight, pillHeightPx }` 옵션을 추가하여, 화면 크기(px)에 기반해 두 핀의 가로 거리 `|dx| < (estimatePillWidth(a.name) + estimatePillWidth(b.name)) / 2` 및 세로 거리 `|dy| < pillHeightPx`를 정밀 판정.
- **양방향 교대 오프셋 해소**: 충돌 발생 시 위·아래 교대(`+step, -step, +2step, -2step ...`)로 오프셋을 탐색하고, 스테이지 상/하한(`[pillHeightPx / 2, stageHeight - pillHeightPx / 2]`)을 이탈하지 않도록 바운더리 가드 적용.
- **뷰 연동**: `ShowroomFloorplanView.tsx`에서 측정된 `stageSize.width`, `stageSize.height`를 넘겨주도록 수정하여 `estimatePillWidth` 실사용 연동 완료.
- **실측 단위 테스트**: `pinCollisions.test.ts`에 모바일 375px 환경(343×214px 스테이지, 원룸 핀 7개) 기준 모든 핀 쌍의 겹침 0(`|dx| >= avgWidth` 또는 `|dy| >= 30px`) 및 스테이지 내부 위치를 100% 검증하는 테스트 추가.

---

## 2. 검증 실행 결과

```
> cmd.exe /c "npm run check && npx vitest run client/src/lib/pinCollisions.test.ts && node scripts/check-artifacts.mjs M33c && npm run harness"

> rental-home-experience@1.0.0 check
> tsc --noEmit

 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ✓ client/src/lib/pinCollisions.test.ts (7 tests) 301ms

 Test Files  1 passed (1)
      Tests  7 passed (7)
   Start at  08:19:28
   Duration  731ms (transform 187ms, setup 0ms, collect 41ms, tests 301ms, environment 0ms, prepare 123ms)

✅ [check-artifacts] Batch M33c: PASS (files, grep, wired, absent, maxLines, minCount verified)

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
📊  검증 결과: 총 16개 게이트 중 16개 통과 / 0개 실패 (소요 시간: 20.90초)
------------------------------------------------------------
🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

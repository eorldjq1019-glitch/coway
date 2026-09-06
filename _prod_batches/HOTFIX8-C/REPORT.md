# HOTFIX8-C 완료 보고서: CSP 보고 정리 + SVG path 오류 조사

## 1. 개요 및 구현 내역
- **배경**: 프로덕션 콘솔(Report-Only)에서 감지된 CSP 위반 보고 및 런타임 오류 정정:
  1. `schemas-*.js` (Zod 4.x)의 `unsafe-eval` CSP 위반 경고.
  2. `client/src/index.css:5`의 외부 구글 폰트 `@import`에 의한 `style-src` 차단.
  3. `Open+Sans` 외부 스타일시트 요청 주입원 조사.
  4. `<path d>` "Expected number … tc0.2,0,0.4-0.2,0…" 오류 원인 특정 및 검증.
- **해결 내역**:
  1. **Zod Jitless 모드 활성화**: `client/src/main.tsx` 및 `server/_core/index.ts` 최상단에 `import { z } from "zod"; z.config({ jitless: true });`를 선언하여 `new Function` 동적 eval 경로를 완전 차단.
  2. **외부 구글 폰트 @import 제거**: `client/src/index.css` 5행의 구글 폰트 `@import url('https://fonts.googleapis.com/...')`를 완전히 제거하여 불필요한 외부 네트워크 요청 원천 차단. 자체 호스팅 Pretendard 및 로컬 시스템 폰트 폴백 유지.
  3. **Open+Sans 주입원 분석**: `node_modules` 전체 전수 검색 결과 패키지 내 `Open+Sans` / `Open Sans` 폰트 주입 코드 0건 확인. Manus 에이전트 런타임 또는 외부 브라우저 확장 프로그램(Google Translate 등)에 의한 임의 주입으로 판정.
  4. **SVG `<path d>` 조사 및 검증**: 코드베이스, 번들 파일, public SVG 전체 검색 결과 `tc0.2`, `0.4-0.2` 패턴 0건. Playwright 기반 쇼룸 3종 및 주요 라우트 실측 검증 시 SVG path 구문 오류 0건 재확인.

---

## 2. 단위 테스트 및 Vitest 전후 비교

- **전 (HOTFIX8-B 커밋 시점)**: 180 test files, 725 passed tests
- **후 (HOTFIX8-C 구현 완료)**: **181 test files (+1 file), 727 passed tests (+2 tests)**
  - `server/zodJitless.test.ts` (신규): `z.core.globalConfig.jitless === true` 단언 통과.
  - `client/src/lib/cssClassGuard.test.ts`: `index.css` 및 `index.html` 내 `fonts.googleapis.com` 0건 단언 통과.

---

## 3. 검증 명령 원문 출력

### 3.1 check-artifacts HOTFIX8-C
```text
✅ [check-artifacts] Batch HOTFIX8-C: PASS (files, grep, wired, absent, maxLines, minCount verified)
```

### 3.2 build
```text
✓ built in 5.82s
dist\server\index.js  845.6kb
Done in 42ms
[copy-dist] Mirrored local dist/public to local dist
```

### 3.3 harness
```text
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
📊  검증 결과: 총 22개 게이트 중 22개 통과 / 0개 실패 (소요 시간: 41.20초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

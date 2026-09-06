# HOTFIX10 완료 보고서: 도면 화면 상단 빈 공간 제거 (상단 정렬)

## 1. 개요 및 구현 내역

쇼룸 도면 화면(375px 모바일 뷰포트)에서 상단 안내 pill과 도면 스테이지 사이에 약 350px의 거대한 빈 공간이 발생하던 레이아웃 이슈를 외과적으로 정정 완료했습니다.

### ① 상단 정렬 및 흐름 배치 전환 (`ShowroomFloorplanView.css`)
- `.floorplan-view-container`:
  - `justify-content: flex-start` 및 `gap: 12px` 적용
  - 내용이 뷰포트를 초과할 경우 세로 스크롤 허용(`overflow-y: auto`, `overflow-x: hidden`)
  - 100vh / 100dvh 규격 유지
  - `.floorplan-view-container.is-top-aligned` 보조 클래스 추가
- `.floorplan-resume-realscene-btn` (실사 복귀 안내 pill):
  - 기존 `position: absolute; top: 18px; right: 18px;` 절대 위치에서 흐름 배치(`position: relative; align-self: flex-end;`)로 전환
  - 도면 스테이지 상단에서 12px 간격을 두고 자연스럽게 이어지도록 배치
- `.floorplan-stage`:
  - 모바일 `max-height: 52vh` 적용 (기존 60vh에서 조정)
- `.floorplan-legend-bar` & `.floorplan-summary-card`:
  - 컨테이너의 `gap: 12px` 흐름에 맞춰 `margin-top: 0`으로 정리
- 남는 여백은 화면 상단이 아닌 **하단**에만 자연스럽게 잔여 배치되도록 정렬 완료.

### ② 데스크톱(≥768px) 가운데 정렬 유지 (미디어 쿼리)
- `@media (min-width: 768px)`:
  - `.floorplan-view-container`: `justify-content: center; overflow-y: hidden; gap: 0;`
  - `.floorplan-stage`: `max-height: 60vh;`
  - `.floorplan-resume-realscene-btn`: 기존 데스크톱 절대 위치(`position: absolute; top: 18px; right: 18px; align-self: auto;`) 유지
  - `.floorplan-legend-bar`: `margin-top: 8px;`
  - `.floorplan-summary-card`: `margin-top: 12px;`

### ③ 컴포넌트 클래스 및 무결성 단위 테스트
- `ShowroomFloorplanView.tsx`: 컨테이너 요소에 `is-top-aligned` 클래스 반영 (`<div className="floorplan-view-container is-top-aligned">`, 198줄 엄격 유지).
- `ShowroomFloorplanView.test.tsx`: 기존 7개 테스트 케이스 100% 유지 + 컨테이너의 `is-top-aligned` 클래스 단언 테스트 1건 추가 (총 8개 전건 PASS, 125줄 유지).

---

## 2. 375×812 모바일 실측 스크린샷

상단 안내 pill 바로 아래 12px 간격으로 도면 스테이지가 밀착 배치되어 상단 빈 공간이 완전히 제거되었음을 실측 검증했습니다.

- **원룸 (studio)**:
  - 파일: `_prod_batches/HOTFIX10/screenshot-studio-375px.png` (381,521 bytes)
- **투룸 (tworoom)**:
  - 파일: `_prod_batches/HOTFIX10/screenshot-tworoom-375px.png` (405,573 bytes)
- **패밀리 84A (84a)**:
  - 파일: `_prod_batches/HOTFIX10/screenshot-84a-375px.png` (365,968 bytes)

---

## 3. 검증 실행 결과 (Raw Output)

실행 명령:
```bash
cmd /c "cd customer-home && node scripts/check-artifacts.mjs HOTFIX10 && npx vitest run client/src/components/home/1an/ShowroomFloorplanView.test.tsx && npm run build && npm run harness"
```

출력 원문 (Exit Code: 0):
```text
✅ [check-artifacts] Batch HOTFIX10: PASS (files, grep, wired, absent, maxLines, minCount verified)
npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ✓ client/src/components/home/1an/ShowroomFloorplanView.test.tsx (8 tests) 20ms

 Test Files  1 passed (1)
      Tests  8 passed (8)
   Start at  01:25:56
   Duration  796ms (transform 128ms, setup 12ms, collect 260ms, tests 20ms, environment 0ms, prepare 101ms)

npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

> rental-home-experience@1.0.0 prebuild
> node scripts/build-scene-assets.mjs

✅ [build-scene-assets] Found 0 empty asset(s) -> C:\Users\cs376\안티그래비티\코웨이\customer-home\shared\sceneAssets.generated.json

> rental-home-experience@1.0.0 build
> vite build && esbuild server/_core/index.ts --platform=node --packages=external --bundle --format=esm --outdir=dist/server && node copy-dist.cjs && node scripts/build-i18n-shells.mjs && node scripts/build-sitemap.mjs

vite v7.3.6 building client environment for production...
transforming...
✓ 2554 modules transformed.
rendering chunks...
computing gzip size...
✓ built in 5.91s

  dist\server\index.js  846.0kb

Done in 43ms
[copy-dist] Mirrored local dist/public to local dist
⚠️  [build-sitemap] SITE_URL / VERCEL_PROJECT_PRODUCTION_URL not set. Skipping sitemap generation.
npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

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
📊  검증 결과: 총 23개 게이트 중 23개 통과 / 0개 실패 (소요 시간: 38.53초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

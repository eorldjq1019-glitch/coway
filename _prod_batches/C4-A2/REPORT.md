# C4-A2 완료 보고서 (REPORT.md)

- 배치 ID: `C4-A2`
- 작업 명칭: `C4-A2: 실사 뷰 가로 화면 배경 2겹(블러 채움+contain), 힌트 중복 제거, 접지 그림자 강화`
- 수행 일자: 2026-09-08
- 검증 결과: **전체 5단계 검증 게이트 100% PASS (Exit Code 0)**

---

## 1. 수정 및 생성 파일 목록 (owns 대조)

### owns 허용 목록 대조
- [x] `customer-home/client/src/components/home/1an/ShowroomRealsceneView.tsx` (195줄 <= 200줄 래칫 통과, min-aspect-ratio 1/1 감지, sessionStorage 힌트 세션 차단, 2겹 배경 렌더링, 접촉면 접지 그림자 적용)
- [x] `customer-home/client/src/components/home/1an/ShowroomRealsceneView.css` (.realscene-room-bg-blur 뒤겹, .realscene-foreground-stage 앞겹 contain, drop-shadow 추가, 접촉면 .is-surface 그림자, colorLiteralGuard 토큰 규격 준수)
- [x] `customer-home/client/src/components/home/1an/realsceneTypes.ts` (193줄 <= 200줄, induction floorLine 0.62->0.66, bidet 0.70->0.72)
- [x] `customer-home/client/src/components/home/1an/HybridShowroom1An.tsx` (187줄 <= 200줄, viewMode === "floorplan" 조건부 렌더링으로 실사 뷰 배너 2중 노출 완전 차단)
- [x] `customer-home/client/src/components/home/1an/ShowroomRealsceneView.bg.test.tsx` (단위 테스트 6번 getFloorLine 갱신)
- [x] `_prod_batches/C4-A2/check_realscene_layout.py` (Vite preview + Playwright Chrome 9개 실사 뷰포트/가전 스크린샷 및 기하/배경/힌트 게이트)
- [x] `_prod_batches/C4-A2/shots/*.png` (3개 뷰포트 × 3개 가전 = 9개 실사 스크린샷 캡처 완료)
- [x] `_prod_batches/C4-A2/REPORT.md` (본 보고서)

---

## 2. 검증 게이트 실제 실행 결과 및 Exit Code

### ① `node scripts/check-artifacts.mjs C4-A2` (Exit Code: 0)
```
✅ [check-artifacts] Batch C4-A2: PASS (files, grep, wired, absent, maxLines, minCount verified)
```

### ② `npx vitest run` (Exit Code: 0)
```
Test Files  213 passed | 3 skipped (216)
     Tests  897 passed | 3 skipped (900)
  Duration  40.06s
```

### ③ `npm run build` (Exit Code: 0)
```
vite v7.3.6 building client environment for production...
✓ built in 8.30s
dist\server\index.js  899.4kb
[copy-dist] Mirrored local dist/public to local dist
Done in 67ms
```

### ④ `npm run harness` (Exit Code: 0)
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
📊  검증 결과: 총 24개 게이트 중 24개 통과 / 0개 실패 (소요 시간: 69.06초)
------------------------------------------------------------
🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

### ⑤ `python ../_prod_batches/C4-A2/check_realscene_layout.py` (Exit Code: 0)
```
===========================================================================
[C4-A2] Realscene Landscape Background, Hint Deduplication & Grounding Gate
===========================================================================
✅ Vite preview server ready on http://localhost:4198/

>> Testing Viewport: 375x812 (landscape=False)
  ✅ [375x812_purifier] hint(1->0) PASS, bg(landscape=False, blur=False, fit=cover, hRatio=1.00) PASS, floor(0.780 vs 0.78, diff=0.000) PASS
  ✅ [375x812_induction] hint(1->0) PASS, bg(landscape=False, blur=False, fit=cover, hRatio=1.00) PASS, floor(0.660 vs 0.66, diff=0.000) PASS
  ✅ [375x812_bidet] hint(1->0) PASS, bg(landscape=False, blur=False, fit=cover, hRatio=1.00) PASS, floor(0.720 vs 0.72, diff=0.000) PASS
>> Testing Viewport: 1280x800 (landscape=True)
  ✅ [1280x800_purifier] hint(1->0) PASS, bg(landscape=True, blur=True, fit=contain, hRatio=1.00) PASS, floor(0.780 vs 0.78, diff=0.000) PASS
  ✅ [1280x800_induction] hint(1->0) PASS, bg(landscape=True, blur=True, fit=contain, hRatio=1.00) PASS, floor(0.660 vs 0.66, diff=0.000) PASS
  ✅ [1280x800_bidet] hint(1->0) PASS, bg(landscape=True, blur=True, fit=contain, hRatio=1.00) PASS, floor(0.720 vs 0.72, diff=0.000) PASS
>> Testing Viewport: 1920x1080 (landscape=True)
  ✅ [1920x1080_purifier] hint(1->0) PASS, bg(landscape=True, blur=True, fit=contain, hRatio=1.00) PASS, floor(0.780 vs 0.78, diff=0.000) PASS
  ✅ [1920x1080_induction] hint(1->0) PASS, bg(landscape=True, blur=True, fit=contain, hRatio=1.00) PASS, floor(0.660 vs 0.66, diff=0.000) PASS
  ✅ [1920x1080_bidet] hint(1->0) PASS, bg(landscape=True, blur=True, fit=contain, hRatio=1.00) PASS, floor(0.720 vs 0.72, diff=0.000) PASS

===========================================================================
Gate Summary: 9/9 passed
Screenshots saved to: C:\Users\cs376\안티그래비티\코웨이\_prod_batches\C4-A2\shots (9 files)
===========================================================================
🎉 [C4-A2] All checks PASSED!
```

---

## 3. 할 일 구현 내역 검증 (항목 1~4 전수 완료)

1. **가로 화면 배경**:
   - `window.matchMedia("(min-aspect-ratio: 1/1)")`를 감지하여 가로 화면에서 배경을 2겹으로 렌더링.
   - 뒤 겹: `.realscene-room-bg-blur` (`object-fit: cover; filter: blur(18px) brightness(0.7); transform: scale(1.1);`).
   - 앞 겹: `.realscene-foreground-stage` 내부 `.realscene-room-bg` (`object-fit: contain; object-position: center bottom;`, 최대 폭 `min(100%, calc(100vh * 9 / 16 * 1.15))`, 가운데 정렬).
   - 세로 화면: 블러 뒤겹 미렌더, `object-fit: cover` 1겹 유지.
   - 누끼 및 그림자는 앞 겹 rect 기준으로 배치되며 앞 겹 높이(무대 높이의 100%)에 바닥선 비율 적용.

2. **힌트 중복 제거**:
   - `HybridShowroom1An.tsx`에서 `showroom-hint-banner`를 `viewMode === "floorplan"` 조건부로 제한하여 실사 뷰에서 중복 렌더링 원천 제거.
   - `ShowroomRealsceneView.tsx`에서 `.mobile-swipe-hint-pill`만 남기고 3.5초 후 페이드아웃 및 언마운트 처리.
   - `sessionStorage`에 확인 기록(`coway_realscene_swipe_hint_seen`)을 저장하여 이후 세션 동안 재표시 차단.

3. **접지감 강화**:
   - 일반 바닥 그림자: `opacity: 0.6`, `height: 8%`, 중심부 `color-mix(in srgb, black 55%, transparent)` -> 외곽 `transparent`, `filter: blur(6px)`.
   - 면 위 제품(`induction`, `bidet`, `softener`, `humidifier`, `food-waste`): `.is-surface` 클래스 적용하여 높이 3%, 폭 누끼의 95%, opacity 0.5의 접촉면 그림자로 렌더링.
   - 누끼 이미지에 `filter: drop-shadow(0 6px 10px color-mix(in srgb, black 25%, transparent))` 추가하여 공간감 강화.
   - 바닥선 조정: 인덕션 floorLine 0.62 -> 0.66, 비데 0.70 -> 0.72로 상판/변기 접촉선에 완벽 정렬.

4. **게이트 `check_realscene_layout.py`**:
   - Vite preview + Playwright Chrome 기반 실측 자동화 게이트 작성.
   - 375×812(모바일), 1280×800(태블릿/랩탑), 1920×1080(데스크탑) × 정수기·인덕션·비데 9개 시나리오 전건 통과.
   - (a) 가로 화면 2겹(블러+contain), 표시 높이 비율 1.00(>= 0.90) 및 무대 폭 이내, 세로 화면 1겹 cover 검증 통과.
   - (b) 힌트 문구 초기에 정확히 1개 -> 4.1초 후 0개 검증 통과.
   - (c) 누끼 하단 floorLine ±3% 이내(실측 오차 0.000) 검증 통과.
   - (d) 실측 스크린샷 9장 `shots/` 저장 완료.

---

## 4. 미처리 항목 및 범위 밖 항목
- 미처리 항목: 없음 (계획서 1~4 항목 100% 구현 및 통과)
- 범위 밖 미수정 항목: 없음 (`owns` 목록 내 파일만 수정)

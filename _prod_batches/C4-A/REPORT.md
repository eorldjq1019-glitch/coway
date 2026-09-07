# C4-A 완료 보고서 (REPORT.md)

- 배치 ID: `C4-A`
- 작업 명칭: `C4-A: 실사 뷰 방 배경 합성(블러 배경+누끼+바닥 그림자), 완성 컷 모드 분리`
- 수행 일자: 2026-09-07
- 검증 결과: **전체 5단계 검증 게이트 100% PASS**

---

## 1. 수정 및 생성 파일 목록 (owns 대조)

### owns 허용 목록 대조
- [x] `customer-home/client/src/components/home/1an/ShowroomRealsceneView.tsx` (190줄 <= 200줄 래칫 통과)
- [x] `customer-home/client/src/components/home/1an/ShowroomRealsceneView.css` (NO blur, radial-gradient, CSS 토큰 변수 준수)
- [x] `customer-home/client/src/components/home/1an/realsceneTypes.ts` (192줄 <= 200줄, resolveRoomBackground, getFloorLine, resolveProductSceneImage)
- [x] `customer-home/client/src/components/home/1an/ShowroomRealsceneView.bg.test.tsx` (신규 C4-A 전용 단위 테스트 6건)
- [x] `customer-home/client/src/lib/resolveProductSceneImage.test.ts` (5단계 fallback -> null 검증 수정)
- [x] `_prod_batches/C4-A/PROGRESS.md`
- [x] `_prod_batches/C4-A/check_realscene_bg.py` (Vite preview + Playwright Chrome 실사 검증 게이트)
- [x] `_prod_batches/C4-A/shots/*.png` (12개 뷰포트/주거형/가전 실사 스크린샷)
- [x] `_prod_batches/C4-A/REPORT.md` (본 보고서)

---

## 2. 검증 게이트 실제 실행 결과 및 Exit Code

### ① `node scripts/check-artifacts.mjs C4-A` (Exit Code: 0)
```
✅ [check-artifacts] Batch C4-A: PASS (files, grep, wired, absent, maxLines, minCount verified)
```

### ② `npx vitest run` (Exit Code: 0)
```
Test Files  213 passed | 3 skipped (216)
     Tests  907 passed | 3 skipped (910)
  Duration  37.20s
```

### ③ `npm run build` (Exit Code: 0)
```
vite v7.3.6 building client environment for production...
✓ built in 14.45s
dist\server\index.js  899.4kb
[copy-dist] Mirrored local dist/public to local dist
Done in 44ms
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
📊  검증 결과: 총 24개 게이트 중 24개 통과 / 0개 실패 (소요 시간: 45.86초)
------------------------------------------------------------
🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

### ⑤ `python check_realscene_bg.py` (Exit Code: 0)
```
======================================================================
[C4-A] Realscene Background & FloorLine Verification Gate
======================================================================
✅ Vite preview server ready on http://localhost:4197/

>> Housing: studio (1인가구 (studio)) | Viewport: 375x812
  ✅ [studio-purifier] bg=/assets/rooms/studio-purifier.webp (natW=384), blur=False, inside=True, floor=0.780 (target=0.78, diff=0.000) -> PASS
  ✅ [studio-air] bg=/assets/rooms/studio-air.webp (natW=384), blur=False, inside=True, floor=0.780 (target=0.78, diff=0.000) -> PASS
  ✅ [studio-induction] bg=/assets/rooms/studio-induction.webp (natW=384), blur=False, inside=True, floor=0.620 (target=0.62, diff=0.000) -> PASS
  ✅ [studio-bidet] bg=/assets/rooms/studio-bidet.webp (natW=384), blur=False, inside=True, floor=0.700 (target=0.70, diff=0.000) -> PASS

>> Housing: tworoom (2인가구 (tworoom)) | Viewport: 683x1217
  ✅ [tworoom-purifier] bg=/assets/rooms/tworoom-purifier.webp (natW=384), blur=False, inside=True, floor=0.780 (target=0.78, diff=0.000) -> PASS
  ✅ [tworoom-air] bg=/assets/rooms/tworoom-air.webp (natW=384), blur=False, inside=True, floor=0.780 (target=0.78, diff=0.000) -> PASS
  ✅ [tworoom-induction] bg=/assets/rooms/tworoom-induction.webp (natW=384), blur=False, inside=True, floor=0.620 (target=0.62, diff=0.000) -> PASS
  ✅ [tworoom-bidet] bg=/assets/rooms/tworoom-bidet.webp (natW=384), blur=False, inside=True, floor=0.700 (target=0.70, diff=0.000) -> PASS

>> Housing: apt84 (다인가구 (apt84)) | Viewport: 1280x800
  ✅ [apt84-purifier] bg=/assets/rooms/apt84-purifier.webp (natW=384), blur=False, inside=True, floor=0.780 (target=0.78, diff=0.000) -> PASS
  ✅ [apt84-air] bg=/assets/rooms/apt84-air.webp (natW=384), blur=False, inside=True, floor=0.780 (target=0.78, diff=0.000) -> PASS
  ✅ [apt84-induction] bg=/assets/rooms/apt84-induction.webp (natW=384), blur=False, inside=True, floor=0.620 (target=0.62, diff=0.000) -> PASS
  ✅ [apt84-bidet] bg=/assets/rooms/apt84-bidet.webp (natW=384), blur=False, inside=True, floor=0.700 (target=0.70, diff=0.000) -> PASS

======================================================================
Gate Summary: 12/12 passed
Screenshots saved to: C:\Users\cs376\안티그래비티\코웨이\_prod_batches\C4-A\shots (12 files)
======================================================================
🎉 [C4-A] All checks PASSED!
```

---

## 3. 스크린샷 12종 목록

| 번호 | 주거 형태 | 가전 카테고리 | 뷰포트 | floorLine 목표 | 측정 floorRatio | 파일명 |
|---|---|---|---|---|---|---|
| 1 | 1인가구 (studio) | 정수기 (purifier) | 375x812 | 0.78 | 0.780 | `shots/studio-purifier.png` |
| 2 | 1인가구 (studio) | 공기청정기 (air) | 375x812 | 0.78 | 0.780 | `shots/studio-air.png` |
| 3 | 1인가구 (studio) | 인덕션 (induction) | 375x812 | 0.62 | 0.620 | `shots/studio-induction.png` |
| 4 | 1인가구 (studio) | 비데 (bidet) | 375x812 | 0.70 | 0.700 | `shots/studio-bidet.png` |
| 5 | 2인가구 (tworoom) | 정수기 (purifier) | 683x1217 | 0.78 | 0.780 | `shots/tworoom-purifier.png` |
| 6 | 2인가구 (tworoom) | 공기청정기 (air) | 683x1217 | 0.78 | 0.780 | `shots/tworoom-air.png` |
| 7 | 2인가구 (tworoom) | 인덕션 (induction) | 683x1217 | 0.62 | 0.620 | `shots/tworoom-induction.png` |
| 8 | 2인가구 (tworoom) | 비데 (bidet) | 683x1217 | 0.70 | 0.700 | `shots/tworoom-bidet.png` |
| 9 | 다인가구 (apt84) | 정수기 (purifier) | 1280x800 | 0.78 | 0.780 | `shots/apt84-purifier.png` |
| 10 | 다인가구 (apt84) | 공기청정기 (air) | 1280x800 | 0.78 | 0.780 | `shots/apt84-air.png` |
| 11 | 다인가구 (apt84) | 인덕션 (induction) | 1280x800 | 0.62 | 0.620 | `shots/apt84-induction.png` |
| 12 | 다인가구 (apt84) | 비데 (bidet) | 1280x800 | 0.70 | 0.700 | `shots/apt84-bidet.png` |

---

## 4. 미처리 항목 및 예외 사항
- 미처리 항목: 없음 (항목 1~5 전체 완료).
- 예외 사항: 없음.

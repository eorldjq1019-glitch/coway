# HOTFIX9-B 완료 보고서: 쇼룸 마스크·배지 재착지

## 1. 개요 및 구현 내역
1. **세대 외곽 다각형 마스크 (`SCENE_UNIT_POLYGON`) 실측 및 정의**:
   - 원룸(`studio`), 투룸(`tworoom`), 84A(`84a`) 크롭본 기준 픽셀 좌표를 실측하여 각 방별 6개 꼭짓점으로 구성된 다각형 좌표 정의.
   - `shared/sceneCrops.ts`에 `SCENE_UNIT_POLYGON`, `getUnitPolygon`, `getUnitPolygonClipPath`, `isPointInPolygon` 구현.
   - `ShowroomFloorplanView.tsx`의 도면 이미지에 `style={{ clipPath: getUnitPolygonClipPath(housingTypeId) }}` 적용으로 이웃 세대 픽셀 완전 차단.
2. **`<picture>` WebP + JPG 폴백 및 크롭 상수 단일화**:
   - `ShowroomFloorplanView.tsx`에 `<picture className="floorplan-picture">` 적용 (WebP `<source>`, JPEG `<source>`, JPG fallback `<img>`).
   - `scripts/crop-scene-center.mjs`에서 중복 상수를 제거하고 `shared/sceneCrops.ts`의 `SCENE_CROPS`를 단일 진실 공급원(Single Source of Truth)으로 import.
3. **누끼 크기 확대 및 스타일 개선**:
   - `shared/sceneSlots.ts` 데이터 상에서 각 슬롯의 `heightPct`를 1.35배(상한 32%)로 확대 적용.
   - `ScenePlacedProduct.css`에서 흰 박스 테두리(`outline: 2px solid ...`, `border-radius: 4px`)를 제거하고 누끼 자체 드롭 섀도우 및 바닥 타원 그림자만 유지.
4. **다국어 (i18n) 키 체계 전환**:
   - `ScenePlacedProduct.tsx`의 한글 리터럴 `aria-label` 2건을 `t("showroom.floorplan.placedProductAria", ...)` 및 `t("showroom.floorplan.placedBadgeAria", ...)`로 전환.
   - 8개 언어(`ko`, `en`, `ja`, `zh`, `vi`, `th`, `ms`, `id`) 사전에 `showroom.floorplan.placedProductAria`, `showroom.floorplan.placedBadgeAria` 키 추가.
   - `ScenePlacedProduct.tsx`에 `배치 순서` 문자열 0건 준수.
5. **무결성 단위 테스트**:
   - `shared/sceneSlots.test.ts`: 모든 슬롯의 중심 좌표가 세대 외곽 다각형(`SCENE_UNIT_POLYGON`) 내부에 존재하는지 점-다각형 포함 검사(`isPointInPolygon`) 통과.
   - `client/src/components/home/1an/ShowroomFloorplanView.test.tsx`: 기존 6개 테스트 유지 + `<picture>` 2개 `<source>` 및 `clip-path` 적용 검증 테스트 추가 (총 7개 통과).
   - `client/src/components/home/1an/ScenePlacedProduct.test.tsx`: i18n mock 반영 4개 테스트 전건 통과.

---

## 2. 세대 외곽 다각형 실측 좌표 (크롭본 기준 백분율)

### 원룸 (`studio`) — 6꼭짓점
- 꼭짓점 1 (지붕 상단): `[52.0%, 1.5%]`
- 꼭짓점 2 (우측 상단 모서리): `[96.0%, 24.5%]`
- 꼭짓점 3 (우측 하단 모서리): `[96.0%, 74.0%]`
- 꼭짓점 4 (바닥 하단 코너): `[53.5%, 94.5%]`
- 꼭짓점 5 (좌측 하단 모서리): `[4.5%, 74.0%]`
- 꼭짓점 6 (좌측 상단 모서리): `[4.5%, 24.5%]`

### 투룸 (`tworoom`) — 6꼭짓점
- 꼭짓점 1 (지붕 상단): `[50.0%, 2.5%]`
- 꼭짓점 2 (우측 상단 모서리): `[96.5%, 26.0%]`
- 꼭짓점 3 (우측 하단 모서리): `[96.5%, 75.0%]`
- 꼭짓점 4 (바닥 하단 코너): `[52.0%, 95.0%]`
- 꼭짓점 5 (좌측 하단 모서리): `[4.0%, 75.0%]`
- 꼭짓점 6 (좌측 상단 모서리): `[4.0%, 26.0%]`

### 84A (`84a`) — 6꼭짓점
- 꼭짓점 1 (지붕 상단): `[50.0%, 3.0%]`
- 꼭짓점 2 (우측 상단 모서리): `[97.0%, 27.0%]`
- 꼭짓점 3 (우측 하단 모서리): `[97.0%, 76.0%]`
- 꼭짓점 4 (바닥 하단 코너): `[50.0%, 96.0%]`
- 꼭짓점 5 (좌측 하단 모서리): `[3.5%, 76.0%]`
- 꼭짓점 6 (좌측 상단 모서리): `[3.5%, 27.0%]`

---

## 3. 실측 및 검증 스크린샷 자산

- 다각형 오버레이 시각 검증:
  - `_prod_batches/HOTFIX9-B/overlay_studio.png`
  - `_prod_batches/HOTFIX9-B/overlay_tworoom.png`
  - `_prod_batches/HOTFIX9-B/overlay_84a.png`
- Playwright 모바일 375px 실측 렌더링 스크린샷:
  - `_prod_batches/HOTFIX9-B/screenshot-studio-375px.png` (387,637 bytes)
  - `_prod_batches/HOTFIX9-B/screenshot-tworoom-375px.png` (406,732 bytes)
  - `_prod_batches/HOTFIX9-B/screenshot-84a-375px.png` (367,111 bytes)

---

## 4. 검증 명령 원문 출력

### 4.1 check-artifacts HOTFIX9-B
```text
✅ [check-artifacts] Batch HOTFIX9-B: PASS (files, grep, wired, absent, maxLines, minCount verified)
```

### 4.2 Vitest (sceneSlots.test.ts & ShowroomFloorplanView.test.tsx)
```text
 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ✓ shared/sceneSlots.test.ts (5 tests) 4ms
 ✓ client/src/components/home/1an/ShowroomFloorplanView.test.tsx (7 tests) 23ms

 Test Files  2 passed (2)
      Tests  12 passed (12)
   Start at  23:27:19
   Duration  1.01s (transform 227ms, setup 32ms, collect 400ms, tests 27ms, environment 0ms, prepare 272ms)
```

### 4.3 build
```text
✓ built in 7.21s

  dist\server\index.js  845.5kb

Done in 45ms
[copy-dist] Mirrored local dist/public to local dist
⚠️  [build-sitemap] SITE_URL / VERCEL_PROJECT_PRODUCTION_URL not set. Skipping sitemap generation.
```

### 4.4 harness.mjs (23/23 통과)
```text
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
📊  검증 결과: 총 23개 게이트 중 23개 통과 / 0개 실패 (소요 시간: 45.79초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

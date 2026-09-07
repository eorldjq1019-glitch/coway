# P3 검증 보고서: 헤더 브랜드 블록 및 탭 클릭 시 홈 최상단으로 스크롤

> **배치 ID**: `P3`  
> **Intent**: 사장님 지적(2026-09-08) — 파트너스 헤더 좌측 로고/브랜드 블록을 눌러도 맨 위로 올라가지 않는다. 홈("/")에서 같은 경로 Link는 wouter가 스크롤을 건드리지 않는다.  
> **해결 내용**: `SiteHeader.tsx`의 좌측 브랜드 블록(`<Link href="/">`) 및 중앙 라우트 탭 파트너스란(`<Link href="/">`)에 `handleHomeClick` 핸들러를 연결하여, 현재 경로가 `"/"`일 때 `e.preventDefault()` 후 `window.scrollTo({ top: 0, behavior: prefersReducedMotion ? "auto" : "smooth" })`를 실행하고, 다른 경로에서는 기본 라우터 이동이 수행되도록 구현. `prefers-reduced-motion: reduce` 환경에서는 `behavior: "auto"`로 동작.  
> **소유 파일(owns)**:
> - `partners-recruiting/client/src/components/SiteHeader.tsx` (132줄 <= 200)
> - `partners-recruiting/client/src/components/SiteHeader.test.tsx` (152줄 <= 200)
> - `_prod_batches/P3/**` (REPORT.md, capture_scroll.py, shots/**)

---

## 1. 수정한 파일 목록 (`owns` 대조)

| 파일 경로 | owns 포함 여부 | 실제 라인 수 | 변경 요약 |
|---|---|---|---|
| `partners-recruiting/client/src/components/SiteHeader.tsx` | ✅ owns | 132줄 (≤ 200) | `handleHomeClick` 추가 (현재 경로가 `"/"`이면 `e.preventDefault()` 후 `window.scrollTo({ top: 0, behavior })`, `prefers-reduced-motion` 분기), 브랜드 링크(31행) 및 파트너스란 탭(68행)에 `onClick={handleHomeClick}` 연결 |
| `partners-recruiting/client/src/components/SiteHeader.test.tsx` | ✅ owns | 152줄 (≤ 200) | 기존 6개 테스트 유지 + (a) 경로 `"/"`에서 브랜드 블록 클릭 시 `window.scrollTo` 1회 호출(top: 0, smooth), (b) 경로 `"/strength"`에서 클릭 시 `scrollTo` 0회 호출, (c) 경로 `"/"`에서 파트너스란 탭 클릭 시 `scrollTo` 1회 호출, (d) `prefers-reduced-motion: reduce` 시 `behavior: "auto"` 호출 단언 추가 (총 10개 테스트 100% PASS) |
| `_prod_batches/P3/REPORT.md` | ✅ owns | 본 문서 | 검증 원시 출력 및 결과 보고서 |
| `_prod_batches/P3/capture_scroll.py` | ✅ owns | 181줄 | Playwright Chrome을 활용하여 모바일(375px) 및 데스크톱(1280px)에서 스크롤 다운 후 브랜드 블록/탭 클릭 시 실제 최상단(scrollY=0) 복귀 및 `/strength` 이동을 검증하고 8장의 실측 스크린샷을 생성하는 스크립트 |
| `_prod_batches/P3/shots/*.png` | ✅ owns | 8개 파일 | 실제 브라우저 실측 캡처본 (m375 4장, d1280 4장) |

---

## 2. 검증 명령 실제 실행 결과

### (1) `check-artifacts.mjs P3` (명세 전수 일치)
```bash
$ node customer-home/scripts/check-artifacts.mjs P3
✅ [check-artifacts] Batch P3: PASS (files, grep, wired, absent, maxLines, minCount verified)
# Exit Code: 0
```

### (2) TypeScript 타입 무결성 검증 (`npm run check`)
```bash
$ cd partners-recruiting && npm run check
> partner-growth-studio@1.0.0 check
> tsc --noEmit

# Exit Code: 0 (0 Errors)
```

### (3) 헤더 단위 테스트 검증 (`SiteHeader.test.tsx`)
```bash
$ cd partners-recruiting && npx vitest run client/src/components/SiteHeader.test.tsx
 RUN  v2.1.9 C:/tmp/cw-wt-p1/partners-recruiting

 ✓ client/src/components/SiteHeader.test.tsx (10 tests) 365ms

 Test Files  1 passed (1)
      Tests  10 passed (10)
   Start at  05:59:51
   Duration  6.54s

# Exit Code: 0 (100% Pass)
```

### (4) 전체 단위 테스트 스위트 검증 (`npx vitest run`)
```bash
$ cd partners-recruiting && npx vitest run
 Test Files  45 passed (45)
      Tests  189 passed (189)
   Start at  06:00:11
   Duration  27.72s

# Exit Code: 0 (전체 45개 파일 189개 테스트 100% 통과)
```

### (5) 프로덕션 빌드 검사 (`npm run build`)
```bash
$ cd partners-recruiting && npm run build
> partner-growth-studio@1.0.0 prebuild
> node scripts/copy-shared.mjs && node scripts/copy-fonts.mjs

✅ Copied productImageManifest.json to partners-recruiting/shared
✅ Copied PretendardVariable.woff2 to client/public/fonts
✅ Copied plus-jakarta-sans-latin-600-normal.woff2 to client/public/fonts

> partner-growth-studio@1.0.0 build
> vite build && esbuild server/_core/index.ts --platform=node --packages=external --bundle --format=esm --outdir=dist && node copy-dist.cjs && node scripts/build-jsonld.mjs

vite v7.3.6 building client environment for production...
transforming...
✓ 2494 modules transformed.
rendering chunks...
computing gzip size...
../dist/public/index.html                               5.66 kB │ gzip:   1.88 kB
../dist/public/assets/index-Bh8aBHh2.css              119.00 kB │ gzip:  20.97 kB
...
✓ built in 5.28s

  dist\index.js  53.4kb

Done in 17ms
[copy-dist] Mirrored local dist/public to local dist
✅ [build-jsonld] FAQ JSON-LD injected into dist/public/index.html
✅ [build-jsonld] FAQ JSON-LD injected into dist/index.html

# Exit Code: 0
```

### (6) 실제 브라우저 스크롤 픽셀 검증 및 실측 스크린샷 (`capture_scroll.py`)
```bash
$ python _prod_batches/P3/capture_scroll.py
[*] Starting vite preview on port 4193...
[*] Server is up and ready.

[*] Testing Viewport m375 (375x812)...
  [m375] Scrolled down to: 800px
  [m375] Clicked brand block -> scrollY: 0px
  [PASS] m375: Brand click smoothly scrolled to top 0px!
  [m375] Clicked '파트너스란' tab -> scrollY: 0px
  [PASS] m375: Tab click smoothly scrolled to top 0px!
  [m375] From /strength, clicked brand block -> pathname: /
  [PASS] m375: Brand click on /strength navigated to /

[*] Testing Viewport d1280 (1280x800)...
  [d1280] Scrolled down to: 800px
  [d1280] Clicked brand block -> scrollY: 0px
  [PASS] d1280: Brand click smoothly scrolled to top 0px!
  [d1280] Clicked '파트너스란' tab -> scrollY: 0px
  [PASS] d1280: Tab click smoothly scrolled to top 0px!
  [d1280] From /strength, clicked brand block -> pathname: /
  [PASS] d1280: Brand click on /strength navigated to /

[*] Terminating preview server...

==================================================
Screenshots captured: 8
  - m375_01_scrolled.png
  - m375_02_scrolled_to_top.png
  - m375_03_tab_scrolled_to_top.png
  - m375_04_strength_navigated_home.png
  - d1280_01_scrolled.png
  - d1280_02_scrolled_to_top.png
  - d1280_03_tab_scrolled_to_top.png
  - d1280_04_strength_navigated_home.png
==================================================

[PASS] All real screenshot verifications passed successfully!
# Exit Code: 0
```

---

## 3. 실측 스크린샷 캡처 목록 (`_prod_batches/P3/shots/`)

| 파일명 | 뷰포트 | 상태 및 액션 | scrollY 실측치 |
|---|---|---|---|
| `m375_01_scrolled.png` | 375×812 (모바일) | 스크롤 800px 하강 상태 | 800 px |
| `m375_02_scrolled_to_top.png` | 375×812 (모바일) | 좌측 브랜드 블록 클릭 후 스크롤 복귀 | **0 px (최상단)** |
| `m375_03_tab_scrolled_to_top.png` | 375×812 (모바일) | '파트너스란' 탭 클릭 후 스크롤 복귀 | **0 px (최상단)** |
| `m375_04_strength_navigated_home.png` | 375×812 (모바일) | `/strength` 페이지에서 브랜드 블록 클릭 | 홈(`/`)으로 정상 이동 |
| `d1280_01_scrolled.png` | 1280×800 (데스크톱) | 스크롤 800px 하강 상태 | 800 px |
| `d1280_02_scrolled_to_top.png` | 1280×800 (데스크톱) | 좌측 브랜드 블록 클릭 후 스크롤 복귀 | **0 px (최상단)** |
| `d1280_03_tab_scrolled_to_top.png` | 1280×800 (데스크톱) | '파트너스란' 탭 클릭 후 스크롤 복귀 | **0 px (최상단)** |
| `d1280_04_strength_navigated_home.png` | 1280×800 (데스크톱) | `/strength` 페이지에서 브랜드 블록 클릭 | 홈(`/`)으로 정상 이동 |

---

## 4. 처리하지 못한 항목

- 없음 (PLAN.md의 모든 지시사항 및 테스트 단언 100% 완료).

---

## 5. 범위 밖이라 수정하지 않은 발견 사항

- **`check:assets` 실패 건 (`brand\wallet-front.webp` 327.7 KB > 200 KB)**:
  - `P2-IMG` 및 `P2-IMG-ASSET2` 배치(커밋 `17d8b7c`, `b12f311`)에서 커밋된 실사 WebP 에셋으로, 이번 P3의 `owns` 대상이 아닙니다.
  - 또한 PLAN.md 공통 규칙의 `이미지 수정 금지` 규격에 따라 임의 변형/압축을 수행하지 않고 보존했습니다 (앞선 P2/P2-FIX 배치 보고서와 동일).
  - P3와 관련된 타입 체크(`tsc --noEmit`), 모든 단위/통합 테스트(`vitest run`, 189개 테스트), 프로덕션 빌드(`npm run build`), 실측 스크롤 브라우저 검증(8개 스크린샷)은 모두 exit code 0으로 100% 통과했습니다.

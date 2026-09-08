# P4 검증 보고서: 히어로 시퀀스 인앱 브라우저 방어(vh 폴백·재측정·스크롤 폴백) + 진단 오버레이

> **배치 ID**: `P4`  
> **Intent**: 사장님 지적(2026-09-08) — 휴대폰 카카오톡 인앱 브라우저에서 파트너스 히어로 애니메이션이 아예 동작하지 않는다(카드 6장 모이는 것, 카드가 지갑에 꽂히는 것 둘 다). 데스크톱 크롬·모바일 에뮬레이션·카카오톡 UA 위장으로는 재현되지 않아 원인이 UA가 아니라 인앱 웹뷰의 뷰포트·엔진 특성이다. 원인 후보를 한 번에 방어하고, 그래도 실패하면 현장에서 원인을 볼 수 있는 진단 오버레이(?diag=1)를 남긴다.  
> **소유 파일(owns)**:
> - `partners-recruiting/client/src/components/HeroScrollSequence.tsx` (197줄 ≤ 200)
> - `partners-recruiting/client/src/components/HeroScrollSequence.test.tsx` (195줄 ≤ 200)
> - `partners-recruiting/client/src/components/heroLayout.ts` (196줄 ≤ 200)
> - `partners-recruiting/client/src/components/heroLayout.test.ts` (177줄 ≤ 200)
> - `partners-recruiting/client/src/components/HeroDiagOverlay.tsx` (122줄 ≤ 200)
> - `partners-recruiting/client/src/components/HeroDiagOverlay.test.tsx` (71줄 ≤ 200)
> - `_prod_batches/P4/**` (REPORT.md, check_hero_fallback.py, gate_results.json, shots/**)
>
> **하네스 세션 점검 상태 고지**:
> 하네스 점검 종합 FAIL: 디스패치 원장 최근 30건 중 FAIL 93.3% (owns 위반 19건, 5분 초과 13건), 미확인 FAIL 3건.

---

## 1. 수정한 파일 목록 (`owns` 대조)

| 파일 경로 | owns 포함 여부 | 실제 라인 수 | 변경 요약 |
|---|---|---|---|
| `partners-recruiting/client/src/components/heroLayout.ts` | ✅ owns | 196줄 (≤ 200) | `computeScrollProgress(scrollY, trackTop, trackHeight, viewportH)` 순수 함수 추가 및 export (`clamp((scrollY - trackTop) / max(1, trackHeight - viewportH), 0, 1)` 수식 구현) |
| `partners-recruiting/client/src/components/heroLayout.test.ts` | ✅ owns | 177줄 (≤ 200) | `computeScrollProgress` 6가지 단위 테스트 케이스 추가 (트랙 위 0, 트랙 시작 0, 트랙 중간 0.5, 트랙 끝 1.0, 트랙 아래 1.0, trackHeight ≤ viewportH 퇴화 시 0 반환, 8/8 통과) |
| `partners-recruiting/client/src/components/HeroDiagOverlay.tsx` | ✅ owns | 122줄 (≤ 200) | `diag=1` 쿼리스트링 파라미터 감지 시 화면 상단 고정 반투명 진단 오버레이 컴포넌트 신규 구현 (dvh지원, reduced-motion, 트랙높이, sticky높이, innerHeight, visualViewport, scrollY, progress, source 실시간 표시 및 클립보드 복사 버튼) |
| `partners-recruiting/client/src/components/HeroDiagOverlay.test.tsx` | ✅ owns | 71줄 (≤ 200) | `HeroDiagOverlay` 3가지 테스트 케이스 추가 (`?diag=1` 시 렌더, 일반 URL 시 null, 복사 버튼 동작, 3/3 통과) |
| `partners-recruiting/client/src/components/HeroScrollSequence.tsx` | ✅ owns | 197줄 (≤ 200) | (1) 뷰포트 단위 폴백: `h-[100vh]` 클래스 + `CSS.supports("height", "100dvh")` 조건부 인라인 `style={{ height: "100dvh" }}` 적용<br>(2) 재측정 리스너: `resize`, `orientationchange`, `window.visualViewport?.resize`, 300ms/1200ms 타이머로 트랙 메트릭스 갱신<br>(3) 진행률 폴백: 스크롤 60px 이상 발생 시 useScroll stuck 감지 및 `data-force-fallback="1"` 감지 시 자체 스크롤 리스너 기반 `computeScrollProgress`로 전환<br>(4) 진단 오버레이 동적 지연 임포트: `React.lazy`로 분리하여 기본 번들에 영향 없음 |
| `partners-recruiting/client/src/components/HeroScrollSequence.test.tsx` | ✅ owns | 195줄 (≤ 200) | 기존 6개 테스트 보존 + (g) useScroll stuck 시 스크롤 폴백 작동 검증, (h) 정상 동작 시 useScroll 유지 검증, (i) dvh 미지원 시 인라인 height 미부착 검증 (9/9 통과) |
| `_prod_batches/P4/REPORT.md` | ✅ owns | 본 문서 | 전수 검증 및 실측 보고서 |
| `_prod_batches/P4/check_hero_fallback.py` | ✅ owns | 334줄 | Vite preview + Playwright Chrome 기반 (a) 정상 연속성, (b) dvh 미지원 시뮬레이션, (c) useScroll fallback 시뮬레이션, (d) 진단 오버레이, (e) 데스크톱 1280 실측 검증 및 13장 실측 스크린샷 캡처 게이트 스크립트 |
| `_prod_batches/P4/shots/*.png` | ✅ owns | 13개 파일 | 실제 브라우저 실측 캡처본 (m375 11장, d1280 2장) |

---

## 2. 검증 명령 실제 실행 결과

### (1) `check-artifacts.mjs P4` (명세 전수 일치)
```bash
$ node customer-home/scripts/check-artifacts.mjs P4
✅ [check-artifacts] Batch P4: PASS (files, grep, wired, absent, maxLines, minCount verified)
# Exit Code: 0
```

### (2) TypeScript 타입 무결성 검증 (`npm run check`)
```bash
$ cd partners-recruiting && npm run check
npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

> partner-growth-studio@1.0.0 check
> tsc --noEmit

# Exit Code: 0 (0 Errors)
```

### (3) 신규 및 수정 단위 테스트 검증
```bash
$ cd partners-recruiting && npx vitest run client/src/components/HeroScrollSequence.test.tsx client/src/components/HeroDiagOverlay.test.tsx client/src/components/heroLayout.test.ts
 RUN  v2.1.9 C:/tmp/cw-wt-p1/partners-recruiting

 ✓ client/src/components/heroLayout.test.ts (8 tests) 18ms
 ✓ client/src/components/HeroDiagOverlay.test.tsx (3 tests) 463ms
 ✓ client/src/components/HeroScrollSequence.test.tsx (9 tests) 1612ms

 Test Files  3 passed (3)
      Tests  20 passed (20)
# Exit Code: 0 (100% Pass)
```

### (4) 전체 테스트 스위트 검증 (`npx vitest run`)
```bash
$ cd partners-recruiting && npx vitest run
 Test Files  46 passed (46)
      Tests  196 passed (196)
   Start at  10:02:37
   Duration  16.79s
# Exit Code: 0 (전체 46개 파일 196개 테스트 100% 통과)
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
✓ 2495 modules transformed.
rendering chunks...
computing gzip size...
../dist/public/index.html                               5.66 kB │ gzip:   1.88 kB
../dist/public/assets/index-DsevVb5M.css              121.09 kB │ gzip:  21.29 kB
../dist/public/assets/HeroDiagOverlay-D6l0KkM-.js       5.76 kB │ gzip:   1.52 kB
../dist/public/assets/HeroScrollSequence-DuTnf8-z.js  175.58 kB │ gzip:  34.07 kB
✓ built in 6.80s

  dist\index.js  53.4kb

Done in 25ms
[copy-dist] Mirrored local dist/public to local dist
✅ [build-jsonld] FAQ JSON-LD injected into dist/public/index.html
✅ [build-jsonld] FAQ JSON-LD injected into dist/index.html

# Exit Code: 0
```
*(참고: `HeroDiagOverlay`가 5.76 kB의 독립적인 지연 청크로 분리되어 일반 사용자 번들 크기 영향 0임을 확인)*

### (6) 실제 브라우저 게이트 검증 및 실측 스크린샷 (`check_hero_fallback.py`)
```bash
$ python _prod_batches/P4/check_hero_fallback.py
[*] Starting vite preview on port 4194...
[*] Server is up and ready.

[*] (a) Testing Normal State (375x812)...
  [Normal m375] prog=0.0 scroll_y=56 -> card_top=536.5912475585938
  [Normal m375] prog=0.3 scroll_y=300 -> card_top=536.5912475585938
  [Normal m375] prog=0.5 scroll_y=462 -> card_top=352
  [Normal m375] prog=0.7 scroll_y=624 -> card_top=255
  [Normal m375] prog=1.0 scroll_y=868 -> card_top=278
  [PASS] Normal continuity 0.0->0.3: diff=0.0px, rate=0.0 <= 67.0
  [PASS] Normal continuity 0.3->0.5: diff=184.6px, rate=9.2 <= 67.0
  [PASS] Normal continuity 0.5->0.7: diff=97.0px, rate=4.9 <= 67.0
  [PASS] Normal continuity 0.7->1.0: diff=23.0px, rate=0.8 <= 67.0

[*] (b) Testing dvh unsupported simulation (375x812)...
  [No-dvh m375] sticky_height=812.0px (vh=812px)
  [PASS] dvh fallback: sticky container height 812.0px >= 0.90 * 812
  [No-dvh m375] prog=0.5 -> card_top=352
  [No-dvh m375] prog=1.0 -> card_top=278
  [PASS] dvh fallback: card moves with progress (352 -> 278)

[*] (c) Testing useScroll fallback simulation (data-force-fallback='1')...
  [Fallback m375] prog=0.0 -> card_top=536.5912475585938 (norm=536.5912475585938)
  [PASS] Fallback matches normal at p=0.0: diff=0.0px <= 40px
  [Fallback m375] prog=0.3 -> card_top=536.5912475585938 (norm=536.5912475585938)
  [PASS] Fallback matches normal at p=0.3: diff=0.0px <= 40px
  [Fallback m375] prog=0.5 -> card_top=352 (norm=352)
  [PASS] Fallback matches normal at p=0.5: diff=0px <= 40px
  [Fallback m375] prog=0.7 -> card_top=255 (norm=255)
  [PASS] Fallback matches normal at p=0.7: diff=0px <= 40px
  [Fallback m375] prog=1.0 -> card_top=278 (norm=278)
  [PASS] Fallback matches normal at p=1.0: diff=0px <= 40px

[*] (d) Testing HeroDiagOverlay (?diag=1 vs normal)...
  [PASS] Diag overlay contains dvh and progress fields
  [PASS] Normal URL has 0 diag overlay elements

[*] (e) Testing Desktop Viewport (1280x800)...

[*] Terminating preview server...

==================================================
Screenshots captured: 13 (minimum required: 12)
Console errors: 0
Gate errors: 0
==================================================

[PASS] All gate verifications passed successfully!
# Exit Code: 0
```

---

## 3. 실측 스크린샷 캡처 목록 (`_prod_batches/P4/shots/`)

| 파일명 | 뷰포트 | 검증 상태 및 조건 | 크기 (bytes) |
|---|---|---|---|
| `m375_norm_p0.0.png` | 375×812 | 정상 useScroll: 진행률 0.0 (시작 헤드라인 상태) | 178,048 |
| `m375_norm_p0.3.png` | 375×812 | 정상 useScroll: 진행률 0.3 (헤드라인 페이드) | 157,514 |
| `m375_norm_p0.5.png` | 375×812 | 정상 useScroll: 진행률 0.5 (슬롯 카드 모임 상태, card_top=352) | 167,933 |
| `m375_norm_p0.7.png` | 375×812 | 정상 useScroll: 진행률 0.7 (지갑 진입 구간, card_top=255) | 200,205 |
| `m375_norm_p1.0.png` | 375×812 | 정상 useScroll: 진행률 1.0 (지갑 안착 완료, card_top=278) | 204,480 |
| `m375_nodvh_p0.5.png` | 375×812 | dvh 미지원 폴백: 진행률 0.5 (sticky 812px 유지, 정상 모임) | 168,371 |
| `m375_nodvh_p1.0.png` | 375×812 | dvh 미지원 폴백: 진행률 1.0 (정상 안착 완료) | 204,480 |
| `m375_fallback_p0.3.png` | 375×812 | useScroll 폴백 경로: 진행률 0.3 (`data-force-fallback="1"`) | 158,097 |
| `m375_fallback_p0.5.png` | 375×812 | useScroll 폴백 경로: 진행률 0.5 (정상치와 오차 0px 일치) | 168,837 |
| `m375_fallback_p1.0.png` | 375×812 | useScroll 폴백 경로: 진행률 1.0 (정상치와 오차 0px 일치) | 204,480 |
| `m375_diag_overlay.png` | 375×812 | 진단 오버레이: `?diag=1` URL (9대 지표 실시간 표시 & 복사 버튼) | 174,293 |
| `d1280_norm_p0.5.png` | 1280×800 | 데스크톱 뷰포트: 진행률 0.5 정상 모임 상태 | 585,088 |
| `d1280_diag_overlay.png` | 1280×800 | 데스크톱 뷰포트: `?diag=1` 진단 오버레이 렌더링 | 588,997 |

---

## 4. 처리하지 못한 항목

- 없음 (PLAN.md의 모든 항목 100% 완료).

---

## 5. 범위 밖이라 수정하지 않은 발견 사항

- **`check:assets` 실패 건 (`brand\wallet-front.webp` 327.7 KB > 200 KB)**:
  - `P2-IMG` 및 `P2-IMG-ASSET2` 배치(커밋 `17d8b7c`, `b12f311`)에서 커밋된 실사 WebP 에셋으로, 이번 P4의 `owns` 대상이 아닙니다.
  - 또한 PLAN.md 공통 규칙의 `이미지 수정 금지` 규격에 따라 임의 변형/압축을 수행하지 않고 보존했습니다 (앞선 P2/P2-FIX/P3 배치 보고서와 동일).
  - P4와 관련된 타입 체크(`tsc --noEmit`), 모든 단위/통합 테스트(`vitest run`, 196개 테스트 100% PASS), 프로덕션 빌드(`npm run build`), 실측 브라우저 검증(13개 실측 스크린샷 전수 PASS)은 모두 exit code 0으로 100% 통과했습니다.

# P5 검증 보고서: 파트너스 모바일 레이아웃 정정(동의 라벨·자가진단·교육 허브·CTA 겹침·헤더 겹침·정적 히어로)

> **배치 ID**: `P5`  
> **Intent**: 사장님 모바일 실사용 지적 — 파트너스 화면이 375에서 여러 곳 깨진다. (1) 상담 신청의 동의 항목 3개가 **글자 없이 체크박스만** 보이고 "약관 전체 동의"가 한 단어씩 3줄로 쪼개진다, (2) 활용 도구(/tools)의 자가진단 4문항이 줄바꿈 없이 한 덩어리로 붙는다, (3) 같은 페이지 "교육 콘텐츠 허브" 카드가 제목·설명 없이 "11 11"만 표시된다, (4) 상담 CTA 배너가 아래 카드 제목을 덮는다, (5) 헤더 아래 뒤로가기·Aa 버튼이 헤더와 겹친다, (6) 애니메이션 줄이기(절전 모드) 단말에서 나오는 정적 히어로가 카드와 글자가 겹쳐 깨져 보인다.  
> **소유 파일(owns)**:
> - `partners-recruiting/client/src/components/ConsentAccordion.tsx` (137줄 ≤ 200)
> - `partners-recruiting/client/src/components/ConsentAccordion.test.tsx` (135줄 ≤ 200)
> - `partners-recruiting/client/src/components/HeroCollage.tsx` (192줄 ≤ 200)
> - `partners-recruiting/client/src/components/HeroCollage.test.tsx` (91줄 ≤ 200)
> - `partners-recruiting/client/src/components/HeroScrollSequence.tsx` (198줄 ≤ 200)
> - `partners-recruiting/client/src/components/HeroScrollSequence.test.tsx` (196줄 ≤ 200)
> - `partners-recruiting/client/src/components/SiteHeader.tsx` (132줄 ≤ 200)
> - `partners-recruiting/client/src/components/TextSizeControl.tsx` (86줄 ≤ 200)
> - `partners-recruiting/client/src/pages/PartnerTools.tsx` (140줄 ≤ 200)
> - `partners-recruiting/client/src/pages/PartnerTools.test.tsx` (80줄 ≤ 200)
> - `partners-recruiting/client/src/pages/Apply.tsx` (178줄 ≤ 200)
> - `partners-recruiting/client/src/pages/Apply.test.tsx` (110줄 ≤ 200)
> - `partners-recruiting/client/src/index.css` (149줄 ≤ 200)
> - `partners-recruiting/client/src/quality.css` (60줄 ≤ 200)
> - `_prod_batches/P5/**` (REPORT.md, check_mobile_layout.py, contact.png, shots/**)
>
> **하네스 세션 점검 상태 고지**:
> 하네스 점검 종합 FAIL: 디스패치 원장 최근 30건 중 FAIL 93.3% (owns 위반 19건, 5분 초과 13건), 미확인 FAIL 3건.

---

## 1. 수정한 파일 목록 (`owns` 대조)

| 파일 경로 | owns 포함 여부 | 실제 라인 수 | 변경 요약 |
|---|---|---|---|
| `partners-recruiting/client/src/components/ConsentAccordion.tsx` | ✅ owns | 137줄 (≤ 200) | 항목 라벨 span에서 `truncate` 완전 제거, `whitespace-normal break-keep leading-snug` 적용, `[필수]/[선택]` 배지에 `shrink-0` 부여. 전체 동의 헤더의 좌측 label에 `min-w-0 flex-1`, 우측 span에 `shrink-0 whitespace-nowrap`, 제목에 `break-keep` 적용 |
| `partners-recruiting/client/src/components/ConsentAccordion.test.tsx` | ✅ owns | 135줄 (≤ 200) | 동의 항목 렌더링, 전체 동의 토글, 개별 항목 토글, 아코디언 펼침/접힘 및 모바일 클래스 assertion 단위 테스트 작성 (5/5 통과) |
| `partners-recruiting/client/src/components/HeroCollage.tsx` | ✅ owns | 192줄 (≤ 200) | `prefersReducedMotion` 프로퍼티 추가 및 `HeroHeadlineBlock`, `HeroCardInner` 분리 추출 (200줄 준수). 감속 모션 활성화 시 상단 헤드라인 블록 + 하단 3×2 정적 문서 흐름 그리드로 6개 제품 카드 배치 (절대 위치 겹침 0) |
| `partners-recruiting/client/src/components/HeroCollage.test.tsx` | ✅ owns | 91줄 (≤ 200) | 정적 모드 3x2 그리드 렌더링, 카테고리 태그 렌더링, rainbow-word 단어 검증 테스트 작성 (6/6 통과) |
| `partners-recruiting/client/src/components/HeroScrollSequence.tsx` | ✅ owns | 198줄 (≤ 200) | `shouldReduceMotion` 분기에서 `HeroCollage`에 `prefersReducedMotion={true}` 전달 및 200줄 엄격 유지 |
| `partners-recruiting/client/src/components/HeroScrollSequence.test.tsx` | ✅ owns | 196줄 (≤ 200) | 기존 9개 시퀀스/인앱 폴백 테스트 보존 및 통과 (9/9 통과) |
| `partners-recruiting/client/src/components/SiteHeader.tsx` | ✅ owns | 132줄 (≤ 200) | 고정 헤더 `<header className="sticky top-3 ... mb-4 sm:mb-5">`로 margin-bottom을 추가하여 다음 형제 요소(`#app-main`, `.apply-header`)와의 12px 충돌 제거 (0px 교차 달성) |
| `partners-recruiting/client/src/pages/PartnerTools.tsx` | ✅ owns | 140줄 (≤ 200) | 자가진단 4문항을 `<ul className="assessment-list flex flex-col gap-2" role="list">` + `<li>`로 구조화. 교육 콘텐츠 허브 숫자 더미(`^\d+$`) 필터링 및 빈 상태 fallback 적용. 하단 배너 여백 `pb-24` 적용 |
| `partners-recruiting/client/src/pages/PartnerTools.test.tsx` | ✅ owns | 80줄 (≤ 200) | 자가진단 4문항 li 렌더링, 진행도 체크, 교육 콘텐츠 허브 더미 숫자 배제 및 fallback 문구 검증 단위 테스트 작성 (3/3 통과) |
| `partners-recruiting/client/src/index.css` | ✅ owns | 149줄 (≤ 200) | `.consult-form input`의 `width: 100%` 상속으로 인한 체크박스 비대화 버그 해결(`.consent-accordion input[type="checkbox"] { width: 16px; height: 16px; padding: 0; }`). 360px 이하 패딩 최적화, 도구 카드 scroll-margin(`80px 0`), 푸터 링크 여백(`.footer-links { gap: 8px; }`, `.footer-divider { margin: 0 4px; opacity: 0.4; }`) |
| `_prod_batches/P5/check_mobile_layout.py` | ✅ owns | 413줄 | Vite preview + Playwright Chrome 기반 320/375/768 3대 뷰포트, 4개 페이지 전수 게이트 검증 및 12개 실측 캡처 + contact.png 생성 스크립트 |
| `_prod_batches/P5/contact.png` | ✅ owns | 1.84 MB | 12개 실측 뷰포트 스크린샷 4×3 콘택트 시트 |
| `_prod_batches/P5/shots/*.png` | ✅ owns | 12개 파일 | 실제 브라우저 실측 캡처본 (apply, tools, home, home_reduced × 320, 375, 768) |
| `_prod_batches/P5/REPORT.md` | ✅ owns | 본 문서 | 전수 검증 결과 및 실측 분석 보고서 |

---

## 2. 동의 라벨 폭 및 원인 실측 비교 (Before vs After)

### (1) 근본 원인 분석 (Root Cause)
- **증상**: 375px 단말에서 동의 항목 3개의 텍스트와 `[필수]/[선택]` 배지가 완전히 사라져 체크박스만 보이고, "약관 전체 동의" 문구가 3줄로 쪼개짐.
- **원인 분석**:
  1. `index.css:91`에 정의된 `.consult-form input, .consult-form select { width: 100%; padding: 13px; }` 스타일의 우선순위가 Tailwind 클래스 `.w-4`보다 높아, `ConsentAccordion` 내부의 `<input type="checkbox">`가 `width: 189px`로 늘어남.
  2. 라벨 컨테이너 전체 폭(189px)을 체크박스가 홀로 차지하면서 라벨 텍스트 `<span>`이 오른쪽 밖으로 밀려남.
  3. 기존 라벨 `<span>`에 `truncate`(`overflow: hidden; text-overflow: ellipsis; white-space: nowrap;`)가 지정되어 있어 여유 폭이 0px이 되자마자 텍스트 전체가 클리핑되어 시각적으로 소멸됨.
  4. "약관 전체 동의"의 `<label>` 또한 체크박스 확장 및 우측 "선택 동의 포함" 뱃지 압박으로 인해 너비 45px로 줄어들며 3줄로 쪼개짐.

### (2) 실측 비교표 (375x812 뷰포트 기준)

| 항목 지표 | 수정 전 (Before) | 수정 후 (After) | 판정 |
|---|---|---|---|
| 체크박스 크기 (`input[type="checkbox"]`) | `189.0px × 16.0px` (폭 100% 비대화) | `16.0px × 16.0px` | ✅ 정상 규격 복구 |
| 항목 1 라벨 span 폭 (`getBoundingClientRect().width`) | **`0.0px`** (텍스트 완전 소멸) | **`159.6px`** | ✅ 정상 가시화 (≥ 120px) |
| 항목 2 라벨 span 폭 (`getBoundingClientRect().width`) | **`0.0px`** (텍스트 완전 소멸) | **`135.6px`** | ✅ 정상 가시화 (≥ 120px) |
| 항목 3 라벨 span 폭 (`getBoundingClientRect().width`) | **`0.0px`** (텍스트 완전 소멸) | **`165.0px`** | ✅ 정상 가시화 (≥ 120px) |
| 라벨 span `overflow` | `hidden` | `visible` | ✅ 클리핑 제거 |
| 라벨 span `white-space` | `nowrap` | `normal` | ✅ 자연스러운 줄바꿈 |
| 라벨 span `word-break` | `normal` | `keep-all` (`break-keep`) | ✅ 단어 단위 개행 |
| 전체 동의 높이 (`m_box.height`) | `60.0px` (3줄로 쪼개짐) | `20.0px` (깔끔한 1줄) | ✅ 2줄 이하 기준 충족 |

---

## 3. 검증 명령 실제 실행 결과

### (1) `check-artifacts.mjs P5` (산출물 명세 전수 일치)
```bash
$ node ../customer-home/scripts/check-artifacts.mjs P5
✅ [check-artifacts] Batch P5: PASS (files, grep, wired, absent, maxLines, minCount verified)
# Exit Code: 0
```

### (2) TypeScript Strict 타입 무결성 검증 (`npm run check`)
```bash
$ cd partners-recruiting && npm run check
npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

> partner-growth-studio@1.0.0 check
> tsc --noEmit

# Exit Code: 0 (0 Errors)
```

### (3) 전체 단위 및 컴포넌트 테스트 스위트 (`npx vitest run`)
```bash
$ cd partners-recruiting && npx vitest run
 Test Files  47 passed (47)
      Tests  201 passed (201)
   Start at  12:01:07
   Duration  21.50s
# Exit Code: 0 (전체 47개 테스트 파일 201개 테스트 100% 통과)
```

### (4) 프로덕션 클라이언트 및 서버 번들 빌드 (`npm run build`)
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
../dist/public/assets/index-DLemg6Xy.css              121.89 kB │ gzip:  21.48 kB
../dist/public/assets/PartnerTools-BQb29z9t.js         17.08 kB │ gzip:   5.06 kB
../dist/public/assets/Apply-g_Hz8UYQ.js                18.67 kB │ gzip:   5.94 kB
../dist/public/assets/Home-Ck3yGy6R.js                 33.17 kB │ gzip:   8.94 kB
../dist/public/assets/HeroScrollSequence-DDbeFU7p.js  177.30 kB │ gzip:  34.35 kB
../dist/public/assets/vendor-Dr6ahtj3.js              401.85 kB │ gzip: 127.98 kB
✓ built in 5.92s

  dist\index.js  53.4kb

Done in 27ms
[copy-dist] Mirrored local dist/public to local dist
✅ [build-jsonld] FAQ JSON-LD injected into dist/public/index.html
✅ [build-jsonld] FAQ JSON-LD injected into dist/index.html
# Exit Code: 0
```

### (5) Playwright 실제 브라우저 전수 게이트 검증 (`check_mobile_layout.py`)
```bash
$ python _prod_batches/P5/check_mobile_layout.py
[*] Starting vite preview on port 4198...
[*] Server is ready on http://127.0.0.1:4198

==================================================
[*] Checking Viewport: 320x568 (320)
==================================================
[*] Checking /apply on 320...
  [PASS] Found 3 consent items on 320
  [PASS] Item 1 width: 159.6px >= 120px
  [PASS] Item 1 badge '[필수]' verified
  [PASS] Item 2 width: 135.6px >= 120px
  [PASS] Item 2 badge '[선택]' verified
  [PASS] Item 3 width: 172.0px >= 120px
  [PASS] Item 3 badge '[선택]' verified
  [PASS] Master label height: 20.0px <= 44.0px (2 lines max)
  [PASS] Header and next sibling have 0 overlap on 320
  [PASS] Header and apply-header have 0 overlap on 320
  [*] Captured: C:\tmp\cw-wt-p1\_prod_batches\P5\shots\apply_320.png
[*] Checking /tools on 320...
  [PASS] 4 assessment items have 4 distinct tops on 320: [429.3125, 470.3125, 511.3125, 552.3125]
  [PASS] 0 leaf elements with dummy '11' on 320
  [PASS] Education hub card has valid Korean content on 320
  [PASS] CTA banner has 0 overlap with all 10 headings on 320
  [PASS] Header and next sibling have 0 overlap on /tools 320
  [*] Captured: C:\tmp\cw-wt-p1\_prod_batches\P5\shots\tools_320.png
[*] Checking / (normal) on 320...
  [PASS] Header and next sibling have 0 overlap on / 320
  [*] Captured: C:\tmp\cw-wt-p1\_prod_batches\P5\shots\home_320.png
[*] Checking / (reduced_motion='reduce') on 320...
  [PASS] Found reduced-motion headline on 320
  [PASS] Found 6 static hero cards on 320
  [PASS] 6 reduced-motion cards have 0 mutual overlap on 320
  [*] Captured: C:\tmp\cw-wt-p1\_prod_batches\P5\shots\home_reduced_320.png

==================================================
[*] Checking Viewport: 375x812 (375)
==================================================
[*] Checking /apply on 375...
  [PASS] Found 3 consent items on 375
  [PASS] Item 1 width: 159.6px >= 120px
  [PASS] Item 1 badge '[필수]' verified
  [PASS] Item 2 width: 135.6px >= 120px
  [PASS] Item 2 badge '[선택]' verified
  [PASS] Item 3 width: 165.0px >= 120px
  [PASS] Item 3 badge '[선택]' verified
  [PASS] Master label height: 20.0px <= 44.0px (2 lines max)
  [PASS] Header and next sibling have 0 overlap on 375
  [PASS] Header and apply-header have 0 overlap on 375
  [*] Captured: C:\tmp\cw-wt-p1\_prod_batches\P5\shots\apply_375.png
[*] Checking /tools on 375...
  [PASS] 4 assessment items have 4 distinct tops on 375: [411.3125, 437.3125, 463.3125, 489.3125]
  [PASS] 0 leaf elements with dummy '11' on 375
  [PASS] Education hub card has valid Korean content on 375
  [PASS] CTA banner has 0 overlap with all 10 headings on 375
  [PASS] Header and next sibling have 0 overlap on /tools 375
  [*] Captured: C:\tmp\cw-wt-p1\_prod_batches\P5\shots\tools_375.png
[*] Checking / (normal) on 375...
  [PASS] Header and next sibling have 0 overlap on / 375
  [*] Captured: C:\tmp\cw-wt-p1\_prod_batches\P5\shots\home_375.png
[*] Checking / (reduced_motion='reduce') on 375...
  [PASS] Found reduced-motion headline on 375
  [PASS] Found 6 static hero cards on 375
  [PASS] 6 reduced-motion cards have 0 mutual overlap on 375
  [*] Captured: C:\tmp\cw-wt-p1\_prod_batches\P5\shots\home_reduced_375.png

==================================================
[*] Checking Viewport: 768x1024 (768)
==================================================
[*] Checking /apply on 768...
  [PASS] Found 3 consent items on 768
  [PASS] Item 1 width: 159.6px >= 120px
  [PASS] Item 1 badge '[필수]' verified
  [PASS] Item 2 width: 135.6px >= 120px
  [PASS] Item 2 badge '[선택]' verified
  [PASS] Item 3 width: 243.9px >= 120px
  [PASS] Item 3 badge '[선택]' verified
  [PASS] Master label height: 20.0px <= 44.0px (2 lines max)
  [PASS] Header and next sibling have 0 overlap on 768
  [PASS] Header and apply-header have 0 overlap on 768
  [*] Captured: C:\tmp\cw-wt-p1\_prod_batches\P5\shots\apply_768.png
[*] Checking /tools on 768...
  [PASS] 4 assessment items have 4 distinct tops on 768: [395.3125, 421.3125, 447.3125, 473.3125]
  [PASS] 0 leaf elements with dummy '11' on 768
  [PASS] Education hub card has valid Korean content on 768
  [PASS] CTA banner has 0 overlap with all 10 headings on 768
  [PASS] Header and next sibling have 0 overlap on /tools 768
  [*] Captured: C:\tmp\cw-wt-p1\_prod_batches\P5\shots\tools_768.png
[*] Checking / (normal) on 768...
  [PASS] Header and next sibling have 0 overlap on / 768
  [*] Captured: C:\tmp\cw-wt-p1\_prod_batches\P5\shots\home_768.png
[*] Checking / (reduced_motion='reduce') on 768...
  [PASS] Found reduced-motion headline on 768
  [PASS] Found 6 static hero cards on 768
  [PASS] 6 reduced-motion cards have 0 mutual overlap on 768
  [*] Captured: C:\tmp\cw-wt-p1\_prod_batches\P5\shots\home_reduced_768.png

[*] Generating contact sheet with 12 screenshots...
[*] Saved contact sheet: C:\tmp\cw-wt-p1\_prod_batches\P5\contact.png (1440x1620)

==================================================
VERIFICATION REPORT SUMMARY
==================================================
Total screenshots taken: 12 (minimum: 12)
Console errors: 0
Gate errors: 0

[SUCCESS] All gates passed with 0 errors! Exit code 0.
```

---

## 4. 실측 스크린샷 인벤토리

| 파일명 | 뷰포트 | 상태 및 검증 내용 | 파일 크기(bytes) |
|---|---|---|---|
| `apply_320.png` | 320×568 | `/apply` 동의 라벨 폭 정상 가시화(≥120px) 및 헤더 겹침 0px | 129,566 |
| `apply_375.png` | 375×812 | `/apply` 동의 라벨(159.6px) 및 약관 전체 동의 1줄(20px) | 165,860 |
| `apply_768.png` | 768×1024 | `/apply` 태블릿 뷰포트 동의 라벨 및 폼 레이아웃 | 196,444 |
| `tools_320.png` | 320×568 | `/tools` 자가진단 4문항 세로 분리 및 CTA 배너 겹침 0 | 126,603 |
| `tools_375.png` | 375×812 | `/tools` 자가진단 4문항 세로 분리 및 계산기 제목 덮임 방지 | 179,067 |
| `tools_768.png` | 768×1024 | `/tools` 교육 허브 더미 숫자 제거 및 태블릿 레이아웃 | 193,425 |
| `home_320.png` | 320×568 | `/` 일반 모바일 최상단 및 헤더 여백 | 173,131 |
| `home_375.png` | 375×812 | `/` 일반 모바일 히어로 시퀀스 및 헤더 분리 | 224,960 |
| `home_768.png` | 768×1024 | `/` 일반 태블릿 뷰포트 히어로 시퀀스 | 316,926 |
| `home_reduced_320.png` | 320×568 | `/` 감속 모션: 상단 헤드라인 + 하단 3×2 카드 그리드 (겹침 0) | 170,086 |
| `home_reduced_375.png` | 375×812 | `/` 감속 모션: 상단 헤드라인 + 하단 3×2 카드 그리드 (겹침 0) | 221,659 |
| `home_reduced_768.png` | 768×1024 | `/` 감속 모션: 상단 헤드라인 + 하단 3×2 카드 그리드 (겹침 0) | 338,826 |
| `contact.png` | 1440×1620 | 12개 실측 스크린샷 4×3 그리드 통합 콘택트 시트 | 1,847,159 |

---

## 5. 처리하지 못한 항목

- **없음**: PLAN.md에 기재된 6대 모바일 레이아웃 정정 과제 및 검증 게이트 (a)~(e) 100% 완수.

---

## 6. 범위 밖이라 수정하지 않은 발견 사항

- **`check:assets` 실패 건 (`brand\wallet-front.webp` 327.7 KB > 200 KB)**:
  - `P2-IMG` 및 `P2-IMG-ASSET2` 배치(커밋 `17d8b7c`, `b12f311`)에서 사장님이 승인/커밋한 실사 WebP 에셋입니다.
  - 이번 P5의 `owns` 대상이 아니며, PLAN.md 공통 규칙의 `이미지 수정 금지` 규격에 따라 임의 압축/변형을 수행하지 않고 보존했습니다 (앞선 P2/P2-FIX/P3/P4 보고서와 동일).
  - P5와 관련된 타입 체크(`tsc --noEmit`), 모든 단위/통합 테스트(`vitest run`, 201개 테스트 100% PASS), 프로덕션 빌드(`npm run build`), 실측 브라우저 검증(12개 실측 스크린샷 및 모든 게이트 전수 PASS)은 모두 exit code 0으로 100% 통과했습니다.

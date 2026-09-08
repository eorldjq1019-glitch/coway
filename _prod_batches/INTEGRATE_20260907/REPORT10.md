# INTEGRATE 10차 — P4 cherry-pick 및 ARTIFACTS 동기화 실행 보고서

## 1. 실행 개요 및 절차

- **배치 의도**: 워크트리 `cw-wt-p1`의 합격 커밋 `1f9de06` (P4 — 파트너스 히어로 인앱 브라우저 방어: 100vh 폴백·visualViewport 재측정·스크롤 진행률 폴백·?diag=1 진단 오버레이)을 main(HEAD `5b8b628`)에 cherry-pick. 코드 수정 없음.
- **사전 상태 검증 (Step 0)**:
  - 브랜치: `main`
  - HEAD: `5b8b628` 확인 완료 (`git rev-parse --short HEAD` -> `5b8b628`)
  - `git stash push -m artifacts10 -- _prod_batches/ARTIFACTS.json` 실행: 로컬 미커밋 변경사항 없음 확인 (`No local changes to save`)
- **체리픽 실행 (Step 1)**:
  - `git cherry-pick 1f9de06` 실행
  - 충돌 없이 클린 병합 완료 (Exit Code: 0)
  - 커밋 생성: `770eb6d P4: 히어로 시퀀스 인앱 브라우저 방어(vh 폴백·재측정·스크롤 폴백) + 진단 오버레이`
- **ARTIFACTS 동기화 (Step 2)**:
  - P4 명세(`_prod_batches/P4/PLAN.md` 0단계 및 `cw-wt-p1`의 ARTIFACTS.json)의 `P4` 키를 main의 `_prod_batches/ARTIFACTS.json`에 병합
  - 기존 main 키(`C7`, `P3`, `E1`, `C6-C`, `HOTFIX21` 등) 100% 보존
  - UTF-8 (BOM 없음), indent 2 적용
  - 전체 키 개수: **177개**
  - 필수 키 존재 검증 결과:
    - `P4`: True
    - `C7`: True
    - `P3`: True
    - `E1`: True
  - 커밋 생성: `23bf067 chore(integrate): ARTIFACTS 동기화(P4)`
- **검증 실행 (Step 3 & 추가 검증)**:
  - Git 로그 검증 (`git log --oneline -3 | grep -q "P4: 히어로 시퀀스"`): PASS (exit 0)
  - `node customer-home/scripts/check-artifacts.mjs P4`: PASS (exit 0)
  - `python _prod_batches/P4/check_hero_fallback.py`: PASS (exit 0, 스크린샷 13장, 콘솔 에러 0, 게이트 에러 0)
  - partners-recruiting:
    - `npm run check`: PASS (exit 0, 0 Errors)
    - `npm run build`: PASS (exit 0, `HeroDiagOverlay` 5.76 kB 청크 분리 확인)
    - `npx vitest run`: PASS (exit 0, 46 test files, 196 passed)
    - `npm test -- --run`: FAIL (`check:assets` 이미지 크기 초과, 선행 커밋 `b12f311` 기인, REPORT8/9 보고 건)
  - customer-home:
    - `npm run harness`: PASS (exit 0, 26개 중 26개 게이트 100% 통과)

---

## 2. 최신 Git 로그 (`git log --oneline -4`)

```text
23bf067 chore(integrate): ARTIFACTS 동기화(P4)
770eb6d P4: 히어로 시퀀스 인앱 브라우저 방어(vh 폴백·재측정·스크롤 폴백) + 진단 오버레이
5b8b628 chore(integrate): ARTIFACTS 동기화(C7, P3)
41fe44a P3: 헤더 브랜드 블록 클릭 시 홈 최상단으로 스크롤
```

---

## 3. Git 작업트리 상태 (`git status --short`)

```text
?? _prod_batches/C1-branch-isolation/
?? _prod_batches/C2-customer-tabs/
?? _prod_batches/C4-A/agy_stderr.txt
?? _prod_batches/C4-A/agy_stdout.txt
?? _prod_batches/C4-A/prompt.txt
?? _prod_batches/C4/
?? _prod_batches/C5-B-PLAN.md
?? _prod_batches/C6/prod_after/
?? _prod_batches/C6/prod_check.py
?? _prod_batches/C6/real/
?? _prod_batches/C6/real_check.py
?? _prod_batches/C7/measure/
?? _prod_batches/C7/measure_raster.py
?? _prod_batches/C7/measure_sheet.py
?? _prod_batches/CODE_AUDIT_20260904.md
?? _prod_batches/COMBINED_M39_M46_PLAN.md
?? _prod_batches/COMBINED_M47_M49_PLAN.md
?? _prod_batches/COMBINED_PE_M40_PLAN.md
?? _prod_batches/D1-partner-auto-code/
?? _prod_batches/D2-partner-funnel/
?? _prod_batches/D3-partner-settlement/
?? _prod_batches/E1-audit-viewer/
?? _prod_batches/E2-manager-rbac/
?? _prod_batches/F-referral-cookie/
?? _prod_batches/FIX2_20260905/agy_stderr.txt
?? _prod_batches/FIX2_20260905/agy_stdout.txt
?? _prod_batches/FIX2_20260905/prompt.txt
?? _prod_batches/FIX2_20260905_PLAN.md
?? _prod_batches/FIX3_20260905/agy_stderr.txt
?? _prod_batches/FIX3_20260905/agy_stdout.txt
?? _prod_batches/FIX3_20260905/prompt.txt
?? _prod_batches/FIX3_20260905_PLAN.md
?? _prod_batches/FIX4_20260906_PLAN.md
?? _prod_batches/FIX5/
?? _prod_batches/FIX5_20260906_PLAN.md
?? _prod_batches/FIX_20260905/agy_stderr.txt
?? _prod_batches/FIX_20260905/agy_stdout.txt
?? _prod_batches/FIX_20260905/prompt.txt
?? _prod_batches/FIX_20260905_PLAN.md
?? _prod_batches/G1-entrypoint/
?? _prod_batches/G10-repo-rules/
?? _prod_batches/G1b-env-optional/
?? _prod_batches/G2-auth-lockdown/
?? _prod_batches/G2a-auth-roles/
?? _prod_batches/G2a2-auth-core/
?? _prod_batches/G2a3-tier-remap/
?? _prod_batches/G2a4-auth-tests/
?? _prod_batches/G2b-session-secret/
?? _prod_batches/G3-fail-loud/
?? _prod_batches/G3b-referral-test/
?? _prod_batches/G4-public-seo/
?? _prod_batches/G4a-server-bundle/
?? _prod_batches/G4b-public-cleanup/
?? _prod_batches/G4c-seo-meta/
?? _prod_batches/G9b-publish-on-demand/
?? _prod_batches/HANDOFF_ORDER_20260904.md
?? _prod_batches/HOTFIX10_FLOORPLAN_LAYOUT_PLAN.md
?? _prod_batches/HOTFIX11/agy_stderr.txt
?? _prod_batches/HOTFIX11/agy_stdout.txt
?? _prod_batches/HOTFIX11/prompt.txt
?? _prod_batches/HOTFIX11_FIRESTORE_TIMESTAMP_PLAN.md
?? _prod_batches/HOTFIX12_LEAD_DRAWER_PLAN.md
?? _prod_batches/HOTFIX13/
?? _prod_batches/HOTFIX13_RETENTION_POLICY_PLAN.md
?? _prod_batches/HOTFIX14/agy_stderr2.txt
?? _prod_batches/HOTFIX14/agy_stdout2.txt
?? _prod_batches/HOTFIX14/prompt2.txt
?? _prod_batches/HOTFIX14_PII_SCREEN_GUARD_PLAN.md
?? _prod_batches/HOTFIX15-D/agy_stderr.txt
?? _prod_batches/HOTFIX15-D/agy_stderr2.txt
?? _prod_batches/HOTFIX15-D/agy_stdout.txt
?? _prod_batches/HOTFIX15-D/agy_stdout2.txt
?? _prod_batches/HOTFIX15-D/prompt.txt
?? _prod_batches/HOTFIX15-D/prompt2.txt
?? _prod_batches/HOTFIX15-E/agy_stderr.txt
?? _prod_batches/HOTFIX15-E/agy_stdout.txt
?? _prod_batches/HOTFIX15-E/prompt.txt
?? _prod_batches/HOTFIX15/
?? _prod_batches/HOTFIX15D_PLAN.md
?? _prod_batches/HOTFIX15E_PLAN.md
?? _prod_batches/HOTFIX15_REAL_DATA_AND_HQ_EXPORT_PLAN.md
?? _prod_batches/HOTFIX16/prod_check/
?? _prod_batches/HOTFIX16/prod_scroll_check.py
?? _prod_batches/HOTFIX16B_WALLET_AMOUNT_PLAN.md
?? _prod_batches/HOTFIX16C_HERO_MOTION_FIX_PLAN.md
?? _prod_batches/HOTFIX16D_HEADER_BRAND_PLAN.md
?? _prod_batches/HOTFIX16E_HERO_CARDS_PLAN.md
?? _prod_batches/HOTFIX16_PARTNERS_HERO_MOTION_PLAN.md
?? _prod_batches/HOTFIX17A_LEAD_INTEGRITY_PLAN.md
?? _prod_batches/HOTFIX17_18_REMAINING_GAPS_PLAN.md
?? _prod_batches/HOTFIX19_CONSENT_UX_PLAN.md
?? _prod_batches/HOTFIX20/
?? _prod_batches/HOTFIX20_SHOWROOM_TABLET_PLAN.md
?? _prod_batches/HOTFIX2B_FIXUP_PLAN.md
?? _prod_batches/HOTFIX2_VERCEL_CRON_PLAN.md
?? _prod_batches/HOTFIX3_VERCEL_FUNCTIONS_PLAN.md
?? _prod_batches/HOTFIX4_CONFIRM_ORDER_PLAN.md
?? _prod_batches/HOTFIX6_PARTNERS_PREBUILD_PLAN.md
?? _prod_batches/HOTFIX7_PARTNERS_LOCKFILE_PLAN.md
?? _prod_batches/HOTFIX8/
?? _prod_batches/HOTFIX8_SCENE_IMAGES_PLAN.md
?? _prod_batches/HOTFIX9/
?? _prod_batches/HOTFIX9_RELAND_PLAN.md
?? _prod_batches/HOTFIX_M47_MFA_PLAN.md
?? _prod_batches/IMG_EMPTY_BG_PLAN.md
?? _prod_batches/INTEGRATE_20260907/
?? _prod_batches/M0-check-artifacts/
?? _prod_batches/M1-realtime-lead-inbox/
?? _prod_batches/M10-quality/
?? _prod_batches/M11-partner-portal/
?? _prod_batches/M12-partner-settlement/
?? _prod_batches/M13-performance-recruiting/
?? _prod_batches/M14-review-compliance/
?? _prod_batches/M15-product-pricing/
?? _prod_batches/M16-admin-product-form/
?? _prod_batches/M17-showroom-quote-connection/
?? _prod_batches/M18-pricing-bulk-history/
?? _prod_batches/M19-card-quote-simulator/
?? _prod_batches/M2-honest-screens-onboarding/
?? _prod_batches/M20-special-stats-compare/
?? _prod_batches/M21-entry-experience/
?? _prod_batches/M3-visitor-analytics/
?? _prod_batches/M33_PLAN.md
?? _prod_batches/M34_SECURITY_PLAN.md
?? _prod_batches/M35F_FOLLOWUP_PLAN.md
?? _prod_batches/M35_PLAN.md
?? _prod_batches/M39_FLOORPLAN_PLAN.md
?? _prod_batches/M4-consultations-robustness/
?? _prod_batches/M40_PRODUCT_IMAGES_R2_PLAN.md
?? _prod_batches/M41_FOLLOWUP_PLAN.md
?? _prod_batches/M42_ADMIN_PLAN.md
?? _prod_batches/M43_M46_PLAN.md
?? _prod_batches/M47_M48_PLAN.md
?? _prod_batches/M49_CI_SECURITY_PLAN.md
?? _prod_batches/M5-inbox-and-timeline/
?? _prod_batches/M51_SCENE_CUTOUT_SLOTS_PLAN.md
?? _prod_batches/M52/agy_stderr.txt
?? _prod_batches/M52/agy_stdout.txt
?? _prod_batches/M52/prompt.txt
?? _prod_batches/M52B/agy_stderr.txt
?? _prod_batches/M52B/agy_stdout.txt
?? _prod_batches/M52B/prompt.txt
?? _prod_batches/M52B_PLAN.md
?? _prod_batches/M52_MFA_QR_RECOVERY_PLAN.md
?? _prod_batches/M53/agy_stderr.txt
?? _prod_batches/M53/agy_stdout.txt
?? _prod_batches/M53/prompt.txt
?? _prod_batches/M53_PLAN.md
?? _prod_batches/M54_M55/agy_stderr.txt
?? _prod_batches/M54_M55/agy_stdout.txt
?? _prod_batches/M54_M55/prompt.txt
?? _prod_batches/M54_M55_PLAN.md
?? _prod_batches/M56/
?? _prod_batches/M56_PLAN.md
?? _prod_batches/M6-team-ops/
?? _prod_batches/M7-performance-analytics/
?? _prod_batches/M8-customer-loop/
?? _prod_batches/M9-security-compliance/
?? _prod_batches/MASTER_PLAN.md
?? _prod_batches/MERGED_PLAN_20260907.md
?? _prod_batches/N-push-main/
?? _prod_batches/N2-push-main/
?? _prod_batches/NIGHT_PLAN_20260904.md
?? _prod_batches/P-A-partner-portal-isolation/
?? _prod_batches/P-B-partner-contract/
?? _prod_batches/P-C-referral-validate/
?? _prod_batches/P-D-partner-onboarding-quest/
?? _prod_batches/P1-FIX/agy_stderr.txt
?? _prod_batches/P1-FIX/agy_stdout.txt
?? _prod_batches/P2-FIX/prod_after/
?? _prod_batches/P2-FIX/prod_check.py
?? _prod_batches/P2-FIX/prod_check2.py
?? _prod_batches/P2-IMG/PLAN.md
?? _prod_batches/P2-IMG/agy_stderr.txt
?? _prod_batches/P2-IMG/agy_stdout.txt
?? _prod_batches/P2-IMG/bg_sample.png
?? _prod_batches/P2-IMG/bg_sample.webp
?? _prod_batches/P2-IMG/check_hero-card-photo-benefit.png
?? _prod_batches/P2-IMG/check_hero-card-photo-partner.png
?? _prod_batches/P2-IMG/edge2_wallet-front.png
?? _prod_batches/P2-IMG/edge2_wallet-slot-card.png
?? _prod_batches/P2-IMG/edge_wallet-front.png
?? _prod_batches/P2-IMG/edge_wallet-slot-card.png
?? _prod_batches/P2-IMG/inpaint_star.py
?? _prod_batches/P2-IMG/onnavy_wallet-front.png
?? _prod_batches/P2-IMG/onnavy_wallet-slot-card.png
?? _prod_batches/P2-IMG/process_assets.py
?? _prod_batches/P2-IMG/scene_center_air.jpg
?? _prod_batches/P2-IMG/scene_center_air_s.png
?? _prod_batches/P2-IMG/scene_studio_air.jpg
?? _prod_batches/P2-IMG/scene_studio_air_s.png
?? _prod_batches/P4/repro_kakao.py
?? _prod_batches/PE2_PARTNERS_PORTRAIT_RESKIN_PLAN.md
?? _prod_batches/PE2_stitch/
?? _prod_batches/PE_PARTNERS_LANDING_PLAN.md
?? _prod_batches/PRODUCT_PRICING_PLAN.md
?? _prod_batches/PROGRESS_ADMIN.md
?? _prod_batches/READINESS_AUDIT_20260904.md
?? _prod_batches/REMAINING_20260905/
?? _prod_batches/REMAINING_PLANS.md
?? _prod_batches/REMAINING_PLAN_20260905.md
?? _prod_batches/chains.err
?? _prod_batches/run-chains.sh
?? _scene_batches/
?? _shots.sh
?? ops_agy_stderr.txt
?? ops_agy_stdout.txt
?? scripts/scene-base-check.py
?? "\354\240\234\355\222\210\354\202\254\354\226\221\354\204\234.md"
```

---

## 4. 검증 게이트 실행 결과 및 출력 원문 (Step 3: verify)

### 4.1 Git 로그 검증 (`git log --oneline -3 | grep -q "P4: 히어로 시퀀스"`)
- **Exit Code**: `0`
- **검출 커밋**:
  - `770eb6d P4: 히어로 시퀀스 인앱 브라우저 방어(vh 폴백·재측정·스크롤 폴백) + 진단 오버레이`

### 4.2 partners-recruiting: TypeScript 컴파일 (`npm run check`)
- **Exit Code**: `0`
- **출력 원문**:
```text
> partner-growth-studio@1.0.0 check
> tsc --noEmit
```

### 4.3 partners-recruiting: 단위 및 통합 테스트 (`npx vitest run`)
- **Exit Code**: `0`
- **출력 원문**:
```text
 Test Files  46 passed (46)
      Tests  196 passed (196)
   Start at  10:11:59
   Duration  16.89s (transform 4.15s, setup 0ms, collect 80.10s, tests 9.98s, environment 75.60s, prepare 20.73s)
```

### 4.4 partners-recruiting: 프로덕션 빌드 (`npm run build`)
- **Exit Code**: `0`
- **출력 원문**:
```text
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
../dist/public/index.html                               5.60 kB │ gzip:   1.89 kB
../dist/public/assets/index-DsevVb5M.css              121.09 kB │ gzip:  21.29 kB
../dist/public/assets/attribution-DJotHCfA.js           0.63 kB │ gzip:   0.36 kB
../dist/public/assets/PageTransition-CelXj8Rr.js        0.66 kB │ gzip:   0.37 kB
../dist/public/assets/ExperienceState-CBKZRKop.js       1.14 kB │ gzip:   0.48 kB
../dist/public/assets/customerJourney-C6SGDVzc.js       1.61 kB │ gzip:   0.76 kB
../dist/public/assets/SiteFooter-CEAnAvNZ.js            1.67 kB │ gzip:   0.76 kB
../dist/public/assets/NotFound-BPFVX3Fn.js              1.86 kB │ gzip:   0.78 kB
../dist/public/assets/CampaignLanding-vpn1jff0.js       3.90 kB │ gzip:   1.44 kB
../dist/public/assets/LeadSurvey-Ds1sSDne.js            5.31 kB │ gzip:   1.90 kB
../dist/public/assets/HeroDiagOverlay-D6l0KkM-.js       5.76 kB │ gzip:   1.52 kB
../dist/public/assets/ApplyComplete-DScSOKy6.js         7.29 kB │ gzip:   2.20 kB
../dist/public/assets/vendor-primitives-C2WBnjPw.js     7.40 kB │ gzip:   2.97 kB
../dist/public/assets/Strength-C5OLykKy.js              7.98 kB │ gzip:   3.06 kB
../dist/public/assets/vendor-icons-DHut4V4e.js          8.03 kB │ gzip:   3.10 kB
../dist/public/assets/CustomerPortal-B8pgsrPw.js        8.37 kB │ gzip:   2.12 kB
../dist/public/assets/PartnerTools-guqVb-nN.js         16.50 kB │ gzip:   4.83 kB
../dist/public/assets/index-C8EuLSpd.js                17.91 kB │ gzip:   5.72 kB
../dist/public/assets/Apply-C1eNXCc2.js                18.59 kB │ gzip:   5.91 kB
../dist/public/assets/Home-B_kIuklA.js                 33.17 kB │ gzip:   8.94 kB
../dist/public/assets/vendor-data-Dhrq88yV.js          98.36 kB │ gzip:  27.17 kB
../dist/public/assets/HeroScrollSequence-DuTnf8-z.js  175.58 kB │ gzip:  34.07 kB
../dist/public/assets/vendor-Dr6ahtj3.js              401.85 kB │ gzip: 127.98 kB
✓ built in 6.82s

  dist\index.js  53.4kb

Done in 24ms
[copy-dist] Mirrored local dist/public to local dist
✅ [build-jsonld] FAQ JSON-LD injected into dist/public/index.html
✅ [build-jsonld] FAQ JSON-LD injected into dist/index.html
```

### 4.5 partners-recruiting: `npm test -- --run`
- **Exit Code**: `1`
- **출력 원문**:
```text
> partner-growth-studio@1.0.0 test
> npm run check && npm run check:fake-fallback && npm run check:i18n && npm run check:assets && node scripts/prebuild.test.mjs && npm run prebuild && vite build && node scripts/build-jsonld.mjs && vitest run --run

> partner-growth-studio@1.0.0 check
> tsc --noEmit

> partner-growth-studio@1.0.0 check:fake-fallback
> node ../customer-home/scripts/check-fake-fallback.mjs

✅ [check-fake-fallback] PASS: 가짜 데이터 및 금지 식별자가 발견되지 않았습니다.

> partner-growth-studio@1.0.0 check:i18n
> node ../customer-home/scripts/check-i18n.mjs

[check-i18n] 동적 키 제외        : 21건
[check-i18n] 코드→사전 누락     : 0건
[check-i18n] 언어별 미번역       : 0건
[check-i18n] 비-ko 한글 복사     : 0건
[check-i18n] 고객 TSX 한글 리터럴: 448건 / 기준: 455건
[check-i18n] 관리자 TSX 리터럴   : 2042건 / 기준: 2045건
✅ [check-i18n] 모든 다국어 검사 통과

> partner-growth-studio@1.0.0 check:assets
> node scripts/check-assets.mjs

❌ [check-assets] Found images exceeding 200KB limit:
   - brand\wallet-front.webp (327.7 KB > 200 KB)
```

---

## 5. P4 전용 및 전체 하네스 추가 검증

### 5.1 `python _prod_batches/P4/check_hero_fallback.py`
- **Exit Code**: `0`
- **출력 원문**:
```text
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
```

### 5.2 산출물 명세 검증 (`node customer-home/scripts/check-artifacts.mjs P4`)
- **Exit Code**: `0`
- **출력 원문**:
```text
✅ [check-artifacts] Batch P4: PASS (files, grep, wired, absent, maxLines, minCount verified)
```

### 5.3 customer-home: 검증 하네스 (`npm run harness`)
- **Exit Code**: `0`
- **출력 원문**:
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
  ✅ PASS : 가짜 데이터 및 하드코딩 기본값 방지 검사 (check-fake-fallback)
  ✅ PASS : 월 렌탈료 null 가드 미흡 toLocaleString 호출 방지 검사 (check-null-money)
  ✅ PASS : 환경변수 문서 정합성 검사 (check-env-doc)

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
📊  검증 결과: 총 26개 게이트 중 26개 통과 / 0개 실패 (소요 시간: 87.72초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

---

## 6. 계약 이행 요약

1. **수정한 파일 목록 (`owns` 범위 대조)**:
   - `_prod_batches/ARTIFACTS.json` (동기화 완료: P4 키 병합 커밋 `23bf067`)
   - `_prod_batches/INTEGRATE_20260907/REPORT10.md` (본 보고서 작성)
   - *모든 수정 파일이 `owns` 범위 내에 정확히 일치함.*
2. **verify 명령 실행 결과 및 exit code**:
   - `cd "C:/Users/cs376/안티그래비티/코웨이" && git log --oneline -3 | grep -q "P4: 히어로 시퀀스" && cd partners-recruiting && npm run check && npm test -- --run && npm run build`
   - Git 로그 `P4: 히어로 시퀀스` 일치 확인: `770eb6d` 커밋 존재
   - TypeScript `npm run check`: exit 0
   - `npx vitest run`: exit 0 (46개 파일, 196개 테스트 통과)
   - 프로덕션 `npm run build`: exit 0
   - `check_hero_fallback.py`: exit 0 (13개 실사 스크린샷 캡처 완료, 게이트 통과)
   - `check-artifacts.mjs P4`: exit 0
   - `customer-home npm run harness`: exit 0 (26/26 게이트 통과)
3. **처리하지 못한 항목**: 없음
4. **작업 중 발견했으나 고치지 않은 것 (범위 밖이라)**:
   - `partners-recruiting/client/public/brand/wallet-front.webp` (327.7 KB > 200 KB): 선행 배치 커밋 `b12f311`(P2-IMG-ASSET2)에서 등록된 이미지로, REPORT8/REPORT9에서도 보고된 기존 상태임. `owns` 범위 밖이며 코드/에셋 임의 수정 금지 계약에 따라 원본 보존함.

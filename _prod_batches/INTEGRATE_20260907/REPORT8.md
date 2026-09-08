# INTEGRATE 8차 — P2 + P2-FIX (파트너스) cherry-pick 및 ARTIFACTS 동기화 실행 보고서

## 1. 실행 개요 및 절차
- **체리픽 대상 커밋**:
  - `9bd2717` (P2): 히어로 카드 동선(보드 하단→지갑 슬롯 연속), 제목 페이드 선행, 금액 줄 겹침 제거
  - `1c1e80e` (P2-FIX): 플랜·ARTIFACTS 등록
  - `d6ed97d` (P2-FIX): 카드 동선 연속화(보드 실제 위치 추종 → 분리 → 슬롯), 보드 뒤 z-index
- **사전 상태 검증 (Step 0)**:
  - 브랜치: `main`
  - HEAD: `599b1b0` (C6-C) 확인
  - `_prod_batches/ARTIFACTS.json` 변경 사항 stash 격리 보관 (`artifacts8`)
  - `sceneAssets.generated.json` 및 `C6-C/agy_stdout.txt` 변경사항 checkout 원복
  - 기존 워크트리 복사본 untracked 파일(`_prod_batches/P2/PLAN.md`, `_prod_batches/P2-FIX/PLAN.md`) 격리 제거 후 체리픽 착수
- **체리픽 실행 (Step 1)**:
  - `git cherry-pick 9bd2717 1c1e80e d6ed97d` (순서 고정)
  - 3개 커밋 충돌 없이 clean merge 완료:
    - `24f2a6a` (P2)
    - `4695a6c` (P2-FIX: 플랜·ARTIFACTS 등록)
    - `9d8b060` (P2-FIX: 카드 동선 연속화)
- **ARTIFACTS 동기화 (Step 2)**:
  - `git stash pop` 및 머지 수행
  - `d6ed97d:_prod_batches/ARTIFACTS.json`의 `P2`, `P2-FIX` 키와 stash 원본의 `C6-C`, `HOTFIX21` 등 전체 키 무결성 보존 확인
  - UTF-8 (no BOM), indent 2 적용
  - 확인 출력: 총 키 173개, `P2`: True, `P2-FIX`: True, `C6-C`: True, `HOTFIX21`: True 전부 확인 완료
- **검증 실행 (Step 3)**:
  - Git 로그 검증 (`git log --oneline -4` 기반 `P2-FIX: 카드 동선` 및 `P2: 히어로` 검출) PASS
  - TypeScript 컴파일 (`npm run check`) 0-에러 PASS
  - 단위 및 통합 테스트 (`npx vitest run`) 45개 파일 185개 테스트 100% PASS
  - 프로덕션 빌드 (`npm run build`) 클라이언트/서버 번들링 0-에러 PASS
  - 아티팩트 검증 (`check-artifacts.mjs P2` & `P2-FIX`) 전건 PASS
  - 시각적 픽셀 게이트 (`check_card_path.py`) 30장 스크린샷 전수 PASS

---

## 2. 최신 Git 로그 (`git log --oneline -6`)

```text
9d8b060 P2-FIX: 카드 동선 연속화(보드 실제 위치 추종 → 분리 → 슬롯), 보드 뒤 z-index
4695a6c P2-FIX: 플랜·ARTIFACTS 등록
24f2a6a P2: 히어로 카드 동선(보드 하단→지갑 슬롯 연속), 제목 페이드 선행, 금액 줄 겹침 제거
599b1b0 C6-C: published variants imageUrl 포함, thumb→full 치환, 실사 뷰 원본만 로드
dd124be HOTFIX21: monthlyFee null 크래시 정정(formatWon 통일·7곳·null-money 게이트·홈 렌더 게이트)
9c90d1d C6-B: 스탠드형 정수기 바닥 앵커 전 주거형 적용, scaleAlerts 오류 위장 제거
```

---

## 3. Git 작업트리 상태 (`git status --short`)

```text
?? _prod_batches/ADMIN_MASTER_PLAN.md
?? _prod_batches/B1-lead-lock-chubby/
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
?? _prod_batches/INTEGRATE_20260907/REPORT8.md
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

## 4. 검증 게이트 실행 결과 및 출력 원문

### 4.1 Git 로그 검증 (`git log --oneline -4 | grep "P2-FIX: 카드 동선" && git log --oneline -4 | grep "P2: 히어로"`)
- **Exit Code**: `0`
- **검출 내용**:
  - `9d8b060 P2-FIX: 카드 동선 연속화(보드 실제 위치 추종 → 분리 → 슬롯), 보드 뒤 z-index`
  - `24f2a6a P2: 히어로 카드 동선(보드 하단→지갑 슬롯 연속), 제목 페이드 선행, 금액 줄 겹침 제거`

### 4.2 TypeScript 컴파일 (`npm run check`)
- **Exit Code**: `0` (0 Errors)
- **출력 원문**:
```text
> partner-growth-studio@1.0.0 check
> tsc --noEmit
```

### 4.3 단위 및 통합 테스트 (`npx vitest run`)
- **Exit Code**: `0`
- **출력 요약**:
```text
 Test Files  45 passed (45)
      Tests  185 passed (185)
   Start at  05:24:25
   Duration  11.50s (transform 3.25s, setup 0ms, collect 51.20s, tests 7.08s, environment 50.34s, prepare 14.37s)
```

### 4.4 프로덕션 빌드 (`npm run build`)
- **Exit Code**: `0`
- **출력 요약**:
```text
> partner-growth-studio@1.0.0 build
> vite build && esbuild server/_core/index.ts --platform=node --packages=external --bundle --format=esm --outdir=dist && node copy-dist.cjs && node scripts/build-jsonld.mjs

vite v7.3.6 building client environment for production...
✓ 2494 modules transformed.
dist\index.js  53.4kb
[copy-dist] Mirrored local dist/public to local dist
✅ [build-jsonld] FAQ JSON-LD injected into dist/public/index.html
✅ [build-jsonld] FAQ JSON-LD injected into dist/index.html
```

### 4.5 아티팩트 검증 (`check-artifacts.mjs P2` & `P2-FIX`)
- **Exit Code**: `0`
- **출력 원문**:
```text
✅ [check-artifacts] Batch P2: PASS (files, grep, wired, absent, maxLines, minCount verified)
✅ [check-artifacts] Batch P2-FIX: PASS (files, grep, wired, absent, maxLines, minCount verified)
```

### 4.6 브라우저 픽셀 검증 게이트 (`python ../_prod_batches/P2-FIX/check_card_path.py`)
- **Exit Code**: `0`
- **출력 요약**:
```text
[PASS] All checks passed successfully! (30 screenshots taken)
```

### 4.7 `npm test -- --run` 파이프라인 및 발견 사항
- **실행 결과**:
  - `check` (TypeScript): PASS (0-에러)
  - `check:fake-fallback`: PASS
  - `check:i18n`: PASS
  - `scripts/prebuild.test.mjs`: PASS
  - `npm run prebuild`: PASS
  - `vite build`: PASS
  - `scripts/build-jsonld.mjs`: PASS
  - `vitest run --run`: PASS (45 files, 185 tests)
  - `check:assets`: FAIL (`brand\wallet-front.webp (327.7 KB > 200 KB)`)
    - `c87889a` (P2-IMG-ASSET) 및 `b12f311` (P2-IMG-ASSET2)에서 등록된 실사 WebP 자산의 기존 크기 초과 건.
    - `_prod_batches/P2/REPORT.md:293` 및 `_prod_batches/P2-IMG-FIX2/REPORT.md:229`에 이미 동일하게 문서화된 기확인 사항.
    - 본 배치 계약(`owns`) 및 "이미지 수정 금지" 규격에 따라 임의 변형하지 않고 원본 보존함.

---

## 5. 계약 이행 요약
1. **수정한 파일 목록 (`owns` 범위 대조)**:
   - `_prod_batches/ARTIFACTS.json` (머지 동기화 완료: P2, P2-FIX, C6-C, HOTFIX21 확인)
   - `_prod_batches/INTEGRATE_20260907/REPORT8.md` (본 보고서 작성)
   - *모두 `owns` 범위 내에 정확히 부합함.*
2. **미처리 항목**: 없음
3. **범위 밖이라 고치지 않은 발견 사항**:
   - `partners-recruiting/client/public/brand/wallet-front.webp` (327.7 KB > 200 KB): 선행 배치(P2-IMG-ASSET)에서 도입된 실사 WebP 에셋으로, `owns` 밖이며 "이미지 수정 금지" 규칙에 따라 원본 보존함.

# INTEGRATE 9차 — C7 + P3 cherry-pick 및 ARTIFACTS 동기화 실행 보고서

## 1. 실행 개요 및 절차

- **배치 의도**: 워크트리 합격 커밋 4개를 main(HEAD `7f6b761` E1-FIX)에 cherry-pick:
  - `cw-wt17a`의 `99e303b` (C7 플랜·명세) → `2effdf8` (C7 본체: 실사 뷰 16종 앵커, 확대 선래스터, 라인업 시트 잘림, 마우스 드래그 스와이프)
  - `cw-wt-p1`의 `7769ec4` (P3 플랜·명세) → `d6eb0e6` (P3 헤더 로고 최상단)
- **사전 상태 검증 (Step 0)**:
  - 브랜치: `main`
  - HEAD: `7f6b761` 확인 완료
  - `_prod_batches/ARTIFACTS.json` stash 격리 (`git stash push -m artifacts9 -- _prod_batches/ARTIFACTS.json` -> 작업트리 깨끗함 확인)
- **체리픽 실행 (Step 1)**:
  - `git cherry-pick 99e303b 2effdf8 7769ec4 d6eb0e6` (순서 고정)
  - 충돌 파일: `_prod_batches/ARTIFACTS.json` 단독 충돌 확인
  - 규격에 따라 `git checkout --ours -- _prod_batches/ARTIFACTS.json` 및 `git cherry-pick --continue` 적용하여 4개 커밋 체리픽 완료:
    - `7b19efa` (C7: 플랜·ARTIFACTS 등록)
    - `ed78a15` (C7: 실사 뷰 16종 앵커 전량, 확대 화질(선래스터), 라인업 시트 잘림, 마우스 드래그 스와이프)
    - `721ab1a` (P3: 플랜·ARTIFACTS 등록)
    - `41fe44a` (P3: 헤더 브랜드 블록 클릭 시 홈 최상단으로 스크롤)
- **ARTIFACTS 동기화 (Step 2)**:
  - `2effdf8:_prod_batches/ARTIFACTS.json`의 `C7` 키와 `d6eb0e6:_prod_batches/ARTIFACTS.json`의 `P3` 키를 main의 `_prod_batches/ARTIFACTS.json`에 병합
  - 기존 main 키(`E1`, `C6-C`, `HOTFIX21` 등) 100% 보존
  - UTF-8 (BOM 없음), indent 2 적용
  - 전체 키 개수: **176개**
  - 필수 키 존재 검증 결과:
    - `C7`: True
    - `P3`: True
    - `E1`: True
    - `C6-C`: True
    - `HOTFIX21`: True
  - 커밋 생성: `5b8b628 chore(integrate): ARTIFACTS 동기화(C7, P3)`
- **검증 실행 (Step 3 & Step 4)**:
  - Git 로그 검증 (`git log --oneline -5 | grep -q "C7: 실사 뷰"` && `git log --oneline -5 | grep -q "P3: 헤더"`): PASS (exit 0)
  - customer-home:
    - `npm run check`: PASS (exit 0, 0 Errors)
    - `npx vitest run`: PASS (exit 0, 230 test files, 990 passed)
    - `npm run build`: PASS (exit 0)
    - `npm run harness`: PASS (exit 0, 26개 중 26개 게이트 통과)
  - partners-recruiting:
    - `npm run check`: PASS (exit 0, 0 Errors)
    - `npm run build`: PASS (exit 0)
    - `npx vitest run`: PASS (exit 0, 45 test files, 189 passed)
    - `npm test -- --run`: FAIL (`check:assets` 이미지 크기 초과, 선행 커밋 `b12f311` 기인)

---

## 2. 최신 Git 로그 (`git log --oneline -7`)

```text
5b8b628 chore(integrate): ARTIFACTS 동기화(C7, P3)
41fe44a P3: 헤더 브랜드 블록 클릭 시 홈 최상단으로 스크롤
721ab1a P3: 플랜·ARTIFACTS 등록
ed78a15 C7: 실사 뷰 16종 앵커 전량, 확대 화질(선래스터), 라인업 시트 잘림, 마우스 드래그 스와이프
7b19efa C7: 플랜·ARTIFACTS 등록
7f6b761 E1-FIX: 산출물 명세 absent→negative grep 정정, 게이트 우회 어댑터 삭제, verify 원복
a16fd88 E1: 환경변수 분류표(필수/선택/레거시) + check-env-doc 게이트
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
?? _prod_batches/INTEGRATE_20260907/REPORT9.md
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
?? _prod_batches/onnavy_wallet-front.png
?? _prod_batches/onnavy_wallet-slot-card.png
?? _prod_batches/P2-IMG/process_assets.py
?? _prod_batches/P2-IMG/scene_center_air.jpg
?? _prod_batches/P2-IMG/scene_center_air_s.png
?? _prod_batches/P2-IMG/scene_studio_air.jpg
?? _prod_batches/P2-IMG/scene_studio_air_s.png
?? _prod_batches/P4/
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

### 4.1 Git 로그 검증 (`git log --oneline -5 | grep -q "C7: 실사 뷰" && git log --oneline -5 | grep -q "P3: 헤더"`)
- **Exit Code**: `0`
- **검출 내용**:
  - `ed78a15 C7: 실사 뷰 16종 앵커 전량, 확대 화질(선래스터), 라인업 시트 잘림, 마우스 드래그 스와이프`
  - `41fe44a P3: 헤더 브랜드 블록 클릭 시 홈 최상단으로 스크롤`

### 4.2 customer-home: TypeScript 컴파일 (`npm run check`)
- **Exit Code**: `0`
- **출력 원문**:
```text
> rental-home-experience@1.0.0 check
> tsc --noEmit
```

### 4.3 customer-home: 단위 및 통합 테스트 (`npx vitest run`)
- **Exit Code**: `0`
- **출력 요약**:
```text
 Test Files  230 passed | 3 skipped (233)
      Tests  990 passed | 3 skipped (993)
   Start at  09:14:26
   Duration  62.49s (transform 18.31s, setup 2.65s, collect 569.06s, tests 41.37s, environment 29.82s, prepare 103.65s)
```

### 4.4 customer-home: 프로덕션 빌드 (`npm run build`)
- **Exit Code**: `0`
- **출력 요약**:
```text
✓ built in 8.93s

  dist\server\index.js  940.1kb

Done in 63ms
[copy-dist] Mirrored local dist/public to local dist
⚠️  [build-sitemap] SITE_URL / VERCEL_PROJECT_PRODUCTION_URL not set. Skipping sitemap generation.
```

### 4.5 customer-home: 검증 하네스 (`npm run harness`)
- **Exit Code**: `0`
- **출력 원문**:
```text
============================================================
🛡️  [COWAY PLATFORM] 검증 하네스 (Verification Harness)
============================================================

  ℹ️  줄었으면 baseline을 수동으로 낮추세요: client/src/components/home/1an/MobileProductModelSheet.tsx (153 -> 147), client/src/components/home/ConsultDialog.tsx (182 -> 156), server/db/catalog.ts (183 -> 180), server/db/catalogTypes.ts (205 -> 145), server/db/partnerAnalytics.ts (194 -> 191), server/seedProducts.ts (225 -> 32)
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
📊  검증 결과: 총 26개 게이트 중 26개 통과 / 0개 실패 (소요 시간: 77.27초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

---

## 5. 파트너스 추가 검증 출력 원문 (Step 4)

명령: `cd partners-recruiting && npm run check && npm test -- --run && npm run build`

### 5.1 `npm run check`
- **Exit Code**: `0`
- **출력 원문**:
```text
> partner-growth-studio@1.0.0 check
> tsc --noEmit
```

### 5.2 `npm test -- --run`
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
- **개별 단위/통합 테스트 (`npx vitest run`) 결과**:
```text
 Test Files  45 passed (45)
      Tests  189 passed (189)
   Start at  09:19:03
   Duration  16.50s (transform 4.34s, setup 0ms, collect 72.27s, tests 9.21s, environment 82.33s, prepare 18.01s)
```

### 5.3 `npm run build`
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
✓ 2494 modules transformed.
rendering chunks...
computing gzip size...
../dist/public/index.html                               5.60 kB │ gzip:   1.89 kB
../dist/public/assets/index-Bh8aBHh2.css              119.00 kB │ gzip:  20.97 kB
../dist/public/assets/attribution-DJotHCfA.js           0.63 kB │ gzip:   0.36 kB
../dist/public/assets/PageTransition-UySteNmI.js        0.66 kB │ gzip:   0.37 kB
../dist/public/assets/ExperienceState-eqO1Pieb.js       1.14 kB │ gzip:   0.48 kB
../dist/public/assets/customerJourney-C6SGDVzc.js       1.61 kB │ gzip:   0.76 kB
../dist/public/assets/SiteFooter-CCmSvvj0.js            1.67 kB │ gzip:   0.76 kB
../dist/public/assets/NotFound-TYlpYQ9N.js              1.86 kB │ gzip:   0.78 kB
../dist/public/assets/CampaignLanding-C0LMpB4a.js       3.90 kB │ gzip:   1.44 kB
../dist/public/assets/LeadSurvey-D17raGrg.js            5.31 kB │ gzip:   1.90 kB
../dist/public/assets/ApplyComplete-BhzxnQ3x.js         7.29 kB │ gzip:   2.20 kB
../dist/public/assets/vendor-primitives-C1EB3pQD.js     7.40 kB │ gzip:   2.97 kB
../dist/public/assets/Strength-dXMsFTRP.js              7.98 kB │ gzip:   3.06 kB
../dist/public/assets/vendor-icons-Bo8FDpQ6.js          8.03 kB │ gzip:   3.10 kB
../dist/public/assets/CustomerPortal-Cr2sRAHU.js        8.37 kB │ gzip:   2.12 kB
../dist/public/assets/PartnerTools-QExB58Kp.js         16.50 kB │ gzip:   4.83 kB
../dist/public/assets/index-iRAMeEEr.js                17.91 kB │ gzip:   5.72 kB
../dist/public/assets/Apply-DNaV5AmO.js                18.59 kB │ gzip:   5.91 kB
../dist/public/assets/Home-DLzA3iyE.js                 33.17 kB │ gzip:   8.94 kB
../dist/public/assets/vendor-data-CNWo8fN-.js          98.36 kB │ gzip:  27.17 kB
../dist/public/assets/HeroScrollSequence-DNLbK8Ri.js  173.11 kB │ gzip:  33.10 kB
../dist/public/assets/vendor-Cmx5BemF.js              401.84 kB │ gzip: 127.97 kB
✓ built in 7.92s

  dist\index.js  53.4kb

Done in 24ms
[copy-dist] Mirrored local dist/public to local dist
✅ [build-jsonld] FAQ JSON-LD injected into dist/public/index.html
✅ [build-jsonld] FAQ JSON-LD injected into dist/index.html
```

---

## 6. 계약 이행 요약

1. **수정한 파일 목록 (`owns` 범위 대조)**:
   - `_prod_batches/ARTIFACTS.json` (동기화 완료: C7, P3 병합 커밋 `5b8b628`)
   - `_prod_batches/INTEGRATE_20260907/REPORT9.md` (본 보고서 작성)
   - *모든 수정 파일이 `owns` 범위 내에 정확히 일치함.*
2. **verify 명령 실행 결과 및 exit code**:
   - `cd "C:/Users/cs376/안티그래비티/코웨이" && git log --oneline -5 | grep -q "C7: 실사 뷰" && git log --oneline -5 | grep -q "P3: 헤더" && cd customer-home && npm run check && npx vitest run && npm run build && npm run harness`
   - **Exit Code: `0` (모든 게이트 100% 통과)**
3. **처리하지 못한 항목**: 없음
4. **작업 중 발견했으나 고치지 않은 것 (범위 밖이라)**:
   - `partners-recruiting/client/public/brand/wallet-front.webp` (327.7 KB > 200 KB): 선행 배치 커밋 `b12f311`(P2-IMG-ASSET2)에서 등록된 이미지로, REPORT8.md(INTEGRATE 8차)에서도 문서화된 기존 상태임. `owns` 범위 밖이며 코드/에셋 임의 수정 금지 계약에 따라 원본 보존함.

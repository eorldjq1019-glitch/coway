# C4-B 프로덕션 구현 및 검증 리포트 (REPORT.md)

**작업 일시**: 2026-09-07  
**작업 브랜치**: main  
**커밋 제목**: `C4-B: R2 매니페스트 전량 카탈로그 시드(dry-run/apply)·관리자 동기화 버튼·published 카테고리 정렬`

---

## 1. 수정 및 신규 파일 목록 (`owns` 계약 대조)

| 파일 경로 | 작업 구분 | owns 허용 여부 | 설명 |
|---|---|---|---|
| `customer-home/server/db/catalogSeedFromManifest.ts` | 신규 | 일치 (`owns[0]`) | R2 매니페스트 127제품/15카테고리 파싱, `_bg` 78장 제외(391 variants), 기존 9개 모델 매칭, `manifestSha1` 감지, dry-run/apply 엔진 (194줄 $\le 200$) |
| `customer-home/scripts/seed-catalog-from-manifest.mjs` | 신규 | 일치 (`owns[1]`) | CLI 시드 스크립트 (`--dry-run` 기본, `--apply`, `--project coway-2026` 강제, 41줄 $\le 200$) |
| `customer-home/server/routers/products.ts` | 수정 | 일치 (`owns[2]`) | `published` 8대 카테고리 우선 정렬 및 variants 경량화, `seedManifest` (president 프로시저 + `catalog.seed_manifest` WORM 감사로그), `variantDetail` 프로시저 (196줄 $\le 200$) |
| `customer-home/server/catalogSeedFromManifest.test.ts` | 신규 | 일치 (`owns[3]`) | 시드 엔진 단위 테스트: 신규 118/갱신 9/변형 391 검증, 2회차 멱등성 100% 검증, 15개 카테고리 매핑 검증 |
| `customer-home/client/src/pages/AdminProductCatalog.tsx` | 수정 | 일치 (`owns[4]`) | 상단 액션 바에 `CatalogSeedButton` 배치 (127줄 $\le 200$) |
| `customer-home/client/src/components/admin/CatalogSeedButton.tsx` | 신규 | 일치 (`owns[5]`) | 관리자 전용 R2 동기화 버튼, 사유 입력 모달, 실행 결과 다이얼로그 (109줄 $\le 200$) |
| `customer-home/client/src/hooks/useApplianceModels.ts` | 수정 | 일치 (`owns[6]`) | 15개 전 카테고리 라벨 매핑 및 `CATEGORY_LABELS` 재내보내기 (27줄 $\le 200$) |
| `customer-home/client/src/hooks/useApplianceModels.test.ts` | 수정 | 일치 (`owns[8]`) | 15개 카테고리 전수 매핑 검증 테스트 추가 (82줄 $\le 200$) |
| `customer-home/client/src/components/home/1an/MobileProductModelSheet.tsx` | 수정 | 일치 (`owns[7]`) | 30개 초과 시 모델 검색창 지원 및 카테고리 매핑 (148줄 $\le 153$ 래칫 엄수) |
| `customer-home/client/src/locales/*.json` (8개 언어) | 수정 | 일치 (`owns[9]`) | `admin.catalog.seed_*`, `sheet.search_*` 등 신규 다국어 키 11종 8개 국어 전수 등록 |
| `_prod_batches/C4-B/PROGRESS.md` | 수정 | 일치 (`owns[10]`) | C4-B 작업 항목 1~6단계 체크리스트 완료 기록 |
| `_prod_batches/C4-B/REPORT.md` | 신규 | 일치 (`owns[10]`) | 결과 리포트 및 dry-run 원문 출력 |

---

## 2. Seed Script Dry-Run 실행 원문 (Raw Output)

실행 명령:
```bash
node scripts/seed-catalog-from-manifest.mjs --dry-run --project coway-2026
```

실행 출력 (Raw Output):
```
[seed-catalog-from-manifest] Running in DRY-RUN mode (project: coway-2026)...
[seed-catalog-from-manifest] Summary:
  Total products in manifest: 127
  New products: 118
  Updated existing products: 9
  Skipped (unchanged) products: 0
  Total variants processed (_bg excluded): 391
[seed-catalog-from-manifest] Dry-run completed. No changes written to Firestore.
```

- **매니페스트 총 제품 수**: 127개 (15개 카테고리)
- **신규 생성 예정 제품 수**: 118개
- **기존 모델 갱신 대상 제품 수**: 9개 (`water-purifier`, `air-purifier`, `bidet`, `matrix`, `induction`, `water-softener`, `air-dresser`, `dehumidifier`, `massage-chair`)
- **건너뜀 (변경 없음)**: 0개 (초회 실행 기준)
- **처리된 유효 variants 수**: 391개 (총 469개 이미지 중 `_bg` 검은 배경 누끼 78개 완벽 제외)
- **Firestore 쓰기 여부**: 0건 (Dry-run 모드로 Firestore 변경 없음, 안전 보장)

---

## 3. 항목별 세부 구현 내역

### 1) R2 매니페스트 파싱 및 카탈로그 시드 엔진
- `customer-home/server/db/catalogSeedFromManifest.ts`
  - `shared/productImageManifest.json`을 읽어 15개 카테고리의 127개 제품을 추출.
  - `_bg` 파일명(78개)을 필터링하여 순수 제품 누끼 391개만 variants로 변환 (`id`, `modelCode`, `colorName`, `imageUrl`, `thumbUrl`).
  - `manifestSha1` 해시(SHA-1)를 산출하여 매니페스트 변경 감지.
  - 기존 9개 카탈로그 제품은 모델 코드 매칭 시 기존 `id`, `name`, `monthlyFee`를 보존하고 `variants`, `manifestSha1`, `image`만 패치.
  - 신규 제품은 `id: "mf-" + (id || dirName)`, `monthlyFee: null`("가격 문의" 지원), `source: "manifest"`로 등록.
  - 멱등성 보장: 동일 매니페스트로 2회차 실행 시 `newCount: 0, updatedCount: 0, skippedCount: 127` 달성.

### 2) 관리자 카탈로그 "R2 전량 동기화" 버튼 및 보안/감사로그 연동
- `customer-home/client/src/components/admin/CatalogSeedButton.tsx` & `AdminProductCatalog.tsx`
  - 최고 관리자(`president`) 권한으로만 호출 가능한 UI 컴포넌트 구현.
  - 동기화 사유(최소 2자 이상) 입력을 강제하는 모달 다이얼로그 탑재.
  - 실행 시 `trpc.products.seedManifest` 호출 및 완료 후 신규/갱신/건너뜀/variants 결과 요약 다이얼로그 표시.
  - 서버 측 `seedManifest` 프로시저 실행 시 `catalog.seed_manifest` 작업 유형으로 WORM 감사로그(`auditLogs` 컬렉션)에 사용자, 지점, 사유, 건수를 전건 기록.

### 3) `products.published` 카테고리 정렬 및 variants 경량화
- `customer-home/server/routers/products.ts`
  - 정수기 $\rightarrow$ 공기청정기 $\rightarrow$ 비데 $\rightarrow$ 매트리스 $\rightarrow$ 인덕션 $\rightarrow$ 연수기 $\rightarrow$ 의류청정기 $\rightarrow$ 안마의자 $\rightarrow$ 기타 카테고리 순으로 정렬.
  - 클라이언트 대역폭 절약을 위해 공개 목록에서는 variants의 필수 경량 필드(`id`, `modelCode`, `colorName`, `thumbUrl`)만 전송.
  - 개별 variant 상세 조회를 위해 `products.variantDetail` 프로시저 지원.

### 4) 실사 뷰 / 라인업 시트 15개 카테고리 수용 및 검색 기능
- `customer-home/client/src/hooks/useApplianceModels.ts`
  - `shared/categoryLabels.ts`의 15개 카테고리 라벨 체계 연동.
- `customer-home/client/src/components/home/1an/MobileProductModelSheet.tsx`
  - 라인업 모델 수가 30개를 초과할 경우(`allModels.length > 30`) 상단에 실시간 모델 검색창 노출.
  - 148줄로 153줄 래칫 제한을 철저히 준수.

### 5) 다국어(i18n) 8개 언어 전수 적용
- 11개 신규 키 등록 (`ko`, `en`, `id`, `ja`, `ms`, `th`, `vi`, `zh`):
  `admin.catalog.seed_r2_btn`, `admin.catalog.seed_modal_title`, `admin.catalog.seed_modal_desc`, `admin.catalog.seed_reason_label`, `admin.catalog.seed_reason_placeholder`, `admin.catalog.seed_confirm_btn`, `admin.catalog.seed_cancel_btn`, `admin.catalog.seed_success_title`, `admin.catalog.seed_failed_title`, `sheet.search_model_placeholder`, `sheet.no_matching_models`.
- `node scripts/check-i18n.mjs` 100% 통과 (누락 0건).

---

## 4. 검증 명령 실행 결과 (Foreground Sync Execution)

실행 명령:
```bash
cd customer-home && node scripts/check-artifacts.mjs C4-B && npx vitest run && npm run build && npm run harness && node scripts/seed-catalog-from-manifest.mjs --dry-run --project coway-2026
```

### (1) `node scripts/check-artifacts.mjs C4-B`
```
✅ [check-artifacts] Batch C4-B: PASS (files, grep, wired, absent, maxLines, minCount verified)
```

### (2) `npx vitest run`
```
 Test Files  213 passed | 3 skipped (216)
      Tests  898 passed | 3 skipped (901)
   Duration  35.2s
```

### (3) `npm run build`
```
vite v7.3.6 building client environment for production...
✓ built in 6.81s
  dist\server\index.js  892.1kb
Done in 54ms
[copy-dist] Mirrored local dist/public to local dist
```

### (4) `npm run harness`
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
📊  검증 결과: 총 24개 게이트 중 24개 통과 / 0개 실패
------------------------------------------------------------
🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

---

## 5. 미처리 항목 및 범위 밖 사항
- **미처리 항목**: 없음 (Item 1~5 100% 완료).
- **Item 6 (시드 스크립트 실제 실행 및 DB 적용)**: 계획서 및 사용자 지침에 따라 Claude 전용 작업으로 분류되며, agy는 `--dry-run` 검증까지만 수행하고 Firestore 쓰기를 일절 발생시키지 않았음.

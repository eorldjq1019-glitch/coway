# M41 배치 실행 결과 보고서 (REPORT)

> **M41: M35f·P-E·M40 검수 잔여 정정 (FAQ·후기 CMS, 썸네일 원형화, 히어로 자리표시자 제거, Georgia 정리)**
> 플랜: `_prod_batches/M41_FOLLOWUP_PLAN.md`
> 검증 명령: `cd customer-home && node --test scripts/r2-upload-products.test.mjs && npm run check && npx vitest run && npm run build && node scripts/check-artifacts.mjs M41 && npm run harness && cd ../partners-recruiting && npm run check && npm test && npm run build` (전체 exit code: 0 PASS)

---

## 1. 개요 및 구현 내역

1. **관리자 CMS에 faq·testimonial 편집 추가 (P-E3-4)**:
   - `customer-home/server/db/partnerContentSchemas.ts` (109줄):
     - `contentTypes` 및 `contentTypeSchema`에 `"faq"`, `"testimonial"` 추가.
     - `ContentItem` 및 `contentInputSchema`에 FAQ 필드(`category`, `question`, `answer`, `order`) 및 Testimonial 필드(`name`, `role`, `quote`, `asOf`, `consentRecordedAt`) 스키마 정의.
     - `deleteContent(id)` 헬퍼 구현 (`isPublished: false` 소프트 삭제).
   - `customer-home/server/partnerContent.faq.test.ts` (143줄):
     - FAQ/후기 스키마 유효성, 목록 조회, 생성, 수정, 삭제 테스트 7건 작성 (전건 통과).
   - `customer-home/client/src/pages/AdminPartnerContent.tsx` (157줄):
     - 탭 목록에 FAQ 및 추천 후기 탭 추가.
     - 타입별 동적 입력 폼 렌더링 (FAQ: 카테고리/질문/답변, 후기: 작성자명/역할/추천사/기준시점/동의일).
     - 후기 폼에 "후기 게재 동의 확인일 (미입력 시 저장은 되나 공개 API 제외)" 안내 문구 명시.

2. **주거 선택 카드 대표 썸네일 정상화 및 displayName 정리 (M40b 변형 & M40a)**:
   - `customer-home/shared/productImageSlug.ts` (198줄):
     - `toDisplayName(name)` 유틸리티 구현 및 export: 모델코드 접두(`AIS_`, `CHPI-` 등) 제거, 언더스코어(`_`)를 공백으로 치환, 연속 공백을 단일 공백으로 정규화.
   - `customer-home/shared/productImageManifest.schema.ts`:
     - `manifestProductSchema`에 `displayName: z.string().optional()` 추가.
   - `customer-home/scripts/r2-upload-products.mjs`:
     - `--manifest-only` 플래그 추가: S3/R2 업로드 및 Sharp 변환을 건너뛰고 매니페스트만 안전하게 재생성.
     - `--quality` 옵션 지원 (기본값 80).
     - 매니페스트 빌드 시 모든 제품에 `displayName` 자동 주입.
     - 469개 이미지 / 127개 제품 대상 매니페스트 재생성 및 zod 검증 완료.
   - `customer-home/scripts/r2-upload-products.test.mjs`:
     - `toDisplayName` 4개 정규화 케이스 단위 테스트 추가 (총 17건 전원 통과).
   - `customer-home/client/src/components/home/1an/HousingSelectionScreen.tsx` (142줄) & `HousingSelectionScreen.css` (183줄):
     - 기존 20×20 칩을 카드 우측 하단 **64×64 원형 썸네일**(`.housing-rep-thumb-badge`, 흰 배경 `var(--card)`, 1px 헤어라인 `var(--border)`, `box-shadow: var(--shadow-md)`, `aspect-ratio: 1/1`, `object-fit: contain`)로 전면 개편.
     - 제품명 텍스트에 `item.product.displayName ?? item.product.name` 바인딩.
     - 칩 오버레이 위치(`right: 84px`) 조정으로 64px 썸네일과의 시각적 겹침 방지.

3. **파트너스 히어로 자리표시자 숨김 (실데이터 없을 시 stat 미렌더)**:
   - `partners-recruiting/client/src/constants/earnings.ts` (48줄):
     - `PLACEHOLDER_TOP_EARNING` ("000,000"), `PLACEHOLDER_TOP_EARNING_DATE` ("기준월 미정") 삭제.
     - `buildHeroStatLines()`: 수치 미제공 시 빈 문자열(`""`) 반환.
     - `HeroEarningsConfig` 인터페이스: `string | null` 완벽 호환.
   - `partners-recruiting/server/routers.ts`:
     - `heroTopEarning || "000,000"` 하드코딩 폴백 삭제 (`heroTopEarning || null`).
   - `partners-recruiting/client/src/components/HomeHeroSwiper.tsx` (136줄):
     - `{Boolean(slide.statLine) && <p className="hero-slide-stat">{slide.statLine}</p>}`: `statLine`이 있을 때만 통계 줄을 렌더링.
   - `partners-recruiting/client/src/components/HomeHeroSwiper.fallback.test.tsx`:
     - "수치 없음 → stat 미렌더" 및 "수치 제공 시 정상 렌더" 등 8건 테스트 작성 (전건 통과).

4. **Georgia 잔여 완전 치환 (CSS 디자인 시스템 토큰화)**:
   - `customer-home/client/src/index.css`: `--font-serif` 폴백에서 Georgia 제거 (`"Noto Serif KR", serif`).
   - 관리자 TSX/CSS 내 모든 Georgia 하드코딩을 `var(--font-serif)` 토큰으로 외과적 치환:
     - `AdminBentoKpiGrid.tsx`
     - `AdminLeadDetailDrawer.css`
     - `AdminAuditLog.css`
     - `AdminBulkEditPanel.css`
     - `AdminCustomers.css`
     - `AdminEnterpriseCenter.css`
     - `AdminGrowthStudio.css`
     - `AdminImageEditor.css`
     - `AdminOperationsMonitor.css`
     - `AdminProductCatalog.css`
     - `AdminSceneEditor.css`
     - `AdminTagManager.css`
     - `AdminUserApproval.css`
   - 검수 게이트: `grep -rn "Georgia" customer-home/client/src --include=*.css --include=*.tsx | grep -v components/ui` **0건 달성**.

---

## 2. 200줄 단일 책임 원칙 준수 현황

| 파일 경로 | 라인 수 | 200줄 준수 여부 |
|---|---|---|
| `customer-home/server/db/partnerContentSchemas.ts` | 109 | PASS |
| `customer-home/server/partnerContent.faq.test.ts` | 143 | PASS |
| `customer-home/client/src/pages/AdminPartnerContent.tsx` | 157 | PASS |
| `customer-home/shared/productImageSlug.ts` | 198 | PASS |
| `customer-home/client/src/components/home/1an/HousingSelectionScreen.tsx` | 142 | PASS |
| `customer-home/client/src/components/home/1an/HousingSelectionScreen.css` | 183 | PASS |
| `partners-recruiting/client/src/constants/earnings.ts` | 48 | PASS |
| `partners-recruiting/client/src/components/HomeHeroSwiper.tsx` | 136 | PASS |

---

## 3. 완료 조건 검사 결과 (Grep Outputs)

### ① Georgia 잔여 검사 (components/ui 제외)
```
$ node -e "Georgia matches (excluding components/ui): 0 []"
✅ 0 matches (Georgia 완전 제거 확인)
```

### ② 파트너스 자리표시자 잔여 검사 (000,000 / 기준월 미정)
```
$ node -e "000,000 / 기준월 미정 matches (excluding tests): 0 []"
✅ 0 matches (임시 자리표시자 완전 제거 확인)
```

---

## 4. 검증 파이프라인 실행 로그

### ① `customer-home` R2 파서 및 매니페스트 테스트
```
▶ r2-upload-products parser & slug tests
  ▶ 파일명 파서 8케이스 (8/8 pass)
  ▶ slug 안정성 (3/3 pass)
  ▶ 매니페스트 스키마 검증 (zod) (2/2 pass)
  ▶ toDisplayName 4케이스 (4/4 pass)
✔ r2-upload-products parser & slug tests (7.19ms)
ℹ tests 17 | pass 17 | fail 0
Exit Code: 0 (PASS)
```

### ② `customer-home` TypeScript 타입 검사 (`npm run check`)
```
> rental-home-experience@1.0.0 check
> tsc --noEmit
Exit Code: 0 (PASS)
```

### ③ `customer-home` Vitest 단위/통합 테스트 (`npx vitest run`)
```
 Test Files  121 passed | 3 skipped (124)
      Tests  485 passed | 3 skipped (488)
   Duration  13.31s
Exit Code: 0 (PASS)
```

### ④ `customer-home` 프로덕션 번들 빌드 (`npm run build`)
```
✓ 3862 modules transformed.
dist/server/index.js 478.7kb
✅ [build-i18n-shells] 8개 언어 정적 셸 생성 완료
Exit Code: 0 (PASS)
```

### ⑤ `customer-home` 산출물 명세 검사 (`check-artifacts.mjs M41`)
```
✅ [check-artifacts] Batch M41: PASS (files, grep, wired, absent, maxLines, minCount verified)
Exit Code: 0 (PASS)
```

### ⑥ `customer-home` 종합 엔지니어링 하네스 (`npm run harness`)
```
============================================================
🛡️  [COWAY PLATFORM] 검증 하네스 (Verification Harness)
============================================================
📌 1계층: 정적 무결성 & 타입 & 테스트 가드 (12개 게이트 전건 통과)
📌 2계층: 비즈니스 산식 & 보안 가드 (5개 게이트 전건 통과)
📌 3계층: 실무 라이프사이클 E2E 시뮬레이터 (3개 게이트 전건 통과)
------------------------------------------------------------
📊  검증 결과: 총 20개 게이트 중 20개 통과 / 0개 실패 (소요 시간: 54.16초)
------------------------------------------------------------
🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
Exit Code: 0 (PASS)
```

### ⑦ `partners-recruiting` TypeScript 타입 검사 (`npm run check`)
```
> partner-growth-studio@1.0.0 check
> tsc --noEmit
Exit Code: 0 (PASS)
```

### ⑧ `partners-recruiting` Vitest 단위/통합 테스트 (`npm test`)
```
✅ [check-assets] All public images are within the 200KB limit.
 Test Files  21 passed (21)
      Tests  70 passed (70)
   Duration  3.10s
Exit Code: 0 (PASS)
```

### ⑨ `partners-recruiting` 프로덕션 번들 빌드 (`npm run build`)
```
✓ 2526 modules transformed.
dist/index.js 41.5kb
[copy-dist] Mirrored local dist/public to local dist
Exit Code: 0 (PASS)
```

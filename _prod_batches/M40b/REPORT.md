# M40b 배치 실행 결과 보고서 (REPORT)

> **M40b: 랜덤 노출 + 관리자 이미지 라이브러리 + 자동 매칭**
> 플랜: `_prod_batches/COMBINED_PE_M40_PLAN.md` §M40b
> 검증 명령: `cd customer-home && npm run check && npx vitest run && npm run build && node scripts/check-artifacts.mjs M40b && npm run harness` (전체 exit code: 0 PASS)

---

## 1. 개요 및 구현 내역

1. **세션 시드 기반 결정적 제품 이미지 선택기 (`client/src/lib/randomProductImage.ts`)**:
   - `pickProductImage(appliance, opts)`:
     - R2 매니페스트(`shared/productImageManifest.json`)에서 해당 가전 카테고리의 이미지 풀을 수집.
     - 브라우저 세션 시드(`sessionStorage.getItem("coway.imgSeed")`)를 활용하여 방문 중에는 일관된 이미지를 제공하고, 재방문 시 새로운 랜덤 이미지를 결정적으로 선택.
     - `opts.exclude`: 현재 화면에 기노출된 키(full/thumb)를 자동 배제하여 중복 노출 방지.
     - `opts.preferColor`: 사용자가 선택한 특정 색상명을 우선 매칭.
     - `opts.modelCode`: 모델코드가 지정된 경우 우선 필터링.
     - `pickRandomProductImages(appliance, count, opts)`: 빈 카탈로그 등에 다중 썸네일을 중복 없이 추출하는 유틸리티 제공.
     - 200줄 단일 책임 원칙 준수 (150줄).
   - 단위 테스트 `client/src/lib/randomProductImage.test.ts` (6건 전원 통과):
     - 동일 시드 결정성, 상이한 시드 시 100회 중 2종 이상 분포 분산, exclude 배제 무결성, 빈 카테고리 null 반환, 색상 우선순위 검증.

2. **화면 전수 노출 적용 (375px 모바일 기준 규격 준수)**:
   - **주거 선택 카드 (`HousingSelectionScreen.tsx`)**:
     - 주거 유형별 대표 가전(원룸: purifier, 투룸: air, 84형: massage)의 랜덤 썸네일을 헤더 칩에 렌더.
     - 규격: `aspect-ratio: 1/1`, `object-fit: contain`, `width={20} height={20}`, `loading="lazy"`, `alt="{제품명} {색상}"`.
   - **쇼룸 하단 가전 독 바 (`ShowroomBottomApplianceBar.tsx`)**:
     - 8대 가전 버튼의 대표 썸네일에 카테고리별 랜덤 `thumb` WebP 바인딩.
     - 규격: `aspect-ratio: 1/1`, `object-fit: contain`, `width={40} height={40}`, `loading="lazy"`, `alt="{제품명} {색상}"`.
   - **빈 카탈로그 안내 (`EmptyCatalogNotice.tsx`)**:
     - 카탈로그 상품 부재 시 해당 카테고리의 랜덤 제품 이미지 3장을 장식 카드 형태로 배치.
     - 규격: `aspect-ratio: 1/1`, `object-fit: contain`, `width={40} height={40}`, `loading="lazy"`, `alt="{제품명} {색상}"`.
   - **쇼룸 씬 이미지 리졸버 (`realsceneTypes.ts`)**:
     - `resolveProductSceneImage` 4단계 체인(선택 색상 주거씬 → 선택 색상 apt84 → 기본 색상 주거씬 → 기본 색상 apt84) 후순위에 **5단계 R2 매니페스트 매칭 체인** 연결.
     - 모델코드 일치 이미지 우선 추출, 부재 시 카테고리 랜덤 `full` WebP 리졸브.

3. **관리자 이미지 라이브러리 탐색기 (`AdminProductImagePicker.tsx`)**:
   - 15개 전체 가전 카테고리 셀렉터 및 제품명/모델코드/색상명 실시간 필터 검색 지원.
   - 200줄 이하 엄격 유지 (161줄), 반응형 다이얼로그 모달 UI.
   - `AdminProductImageUpload.tsx` 파일 업로드 버튼 옆에 "이미지 라이브러리에서 선택" 버튼 배치.
   - `AdminProductForm.tsx` 상단 툴바에 라이브러리 선택기 및 원클릭 "R2 자동 매칭" 연동.

4. **백엔드 R2 이미지 자동 매칭 프로시저 (`products.autoMatchImages`)**:
   - `server/routers/products.ts` & `server/db/catalogMutations.ts`:
     - `presidentProcedure` 권한 가드 및 WORM 감사로그(`createAuditLog`) 의무 기록.
     - 기본 dry-run 모드(`apply: false`): DB를 변경하지 않고 `{ matched, ambiguous, unmatched }` 분석 결과만 반환.
     - `apply: true` 실행 시: 일치하는 variants의 `productImage`를 R2 상대 키로 원자적 일괄 업데이트 (`firestore.batch()`).
   - 단위 테스트 `server/products.autoMatch.test.ts` (5건 전원 통과):
     - 모델코드 단일 일치(matched), 모호한 다중 일치(ambiguous), 미일치(unmatched) 분류 및 dry-run 시 무변경 검증.

5. **다국어(i18n) 및 폰트 접근성 규격 준수**:
   - 8개 전 언어 사전(`ko.json`, `en.json`, `ja.json`, `zh.json`, `vi.json`, `th.json`, `id.json`, `ms.json`)에 관리자 신규 키 자동 동기화.
   - `minFontGuard` 11px 규칙 엄격 준수.

---

## 2. 검증 실행 결과

### ① 단위 테스트 (Vitest 120개 파일 전건 통과)
```
 ✓ client/src/lib/randomProductImage.test.ts (6 tests) 4ms
 ✓ server/products.autoMatch.test.ts (5 tests) 4ms
 ✓ client/src/lib/resolveProductSceneImage.test.ts (5 tests) 2ms
 ✓ client/src/lib/minFontGuard.test.ts (1 test) 56ms

 Test Files  120 passed | 3 skipped (123)
      Tests  478 passed | 3 skipped (481)
   Duration  11.84s
```

### ② TypeScript 엄격 검사 (`tsc --noEmit`)
```
> rental-home-experience@1.0.0 check
> tsc --noEmit
Exit Code: 0 (0 Errors)
```

### ③ 프로덕션 번들 빌드 (`npm run build`)
```
✓ 3862 modules transformed.
dist/server/index.js 478.3kb
✅ [build-i18n-shells] 8개 언어 정적 셸 생성 완료
Exit Code: 0 (PASS)
```

### ④ 산출물 명세 검사 (`check-artifacts.mjs M40b`)
```
✅ [check-artifacts] Batch M40b: PASS (files, grep, wired, absent, maxLines, minCount verified)
```

### ⑤ 종합 엔지니어링 하네스 (`npm run harness`)
```
============================================================
🛡️  [COWAY PLATFORM] 검증 하네스 (Verification Harness)
============================================================
📌 1계층: 정적 무결성 & 타입 & 테스트 가드 (12개 게이트 전건 통과)
📌 2계층: 비즈니스 산식 & 보안 가드 (5개 게이트 전건 통과)
📌 3계층: 실무 라이프사이클 E2E 시뮬레이터 (3개 게이트 전건 통과)
------------------------------------------------------------
📊  검증 결과: 총 20개 게이트 중 20개 통과 / 0개 실패 (소요 시간: 53.42초)
------------------------------------------------------------
🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

---

## 3. 파일별 라인 수 실측 (200줄 규칙 준수 여부)

- `client/src/lib/randomProductImage.ts`: 150줄 [PASS]
- `client/src/lib/randomProductImage.test.ts`: 61줄 [PASS]
- `client/src/components/home/1an/HousingSelectionScreen.tsx`: 137줄 [PASS]
- `client/src/components/home/1an/ShowroomBottomApplianceBar.tsx`: 94줄 [PASS]
- `client/src/components/home/1an/EmptyCatalogNotice.tsx`: 134줄 [PASS]
- `client/src/components/home/1an/realsceneTypes.ts`: 131줄 [PASS]
- `client/src/components/admin/AdminProductImageUpload.tsx`: 116줄 [PASS]
- `client/src/components/admin/AdminProductImagePicker.tsx`: 161줄 [PASS]
- `client/src/components/admin/AdminProductForm.tsx`: 195줄 [PASS]
- `server/routers/products.ts`: 160줄 [PASS]
- `server/db/catalogMutations.ts`: 170줄 [PASS]
- `server/products.autoMatch.test.ts`: 163줄 [PASS]

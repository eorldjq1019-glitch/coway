# C4-D 프로덕션 구현 및 검증 리포트 (REPORT.md)

**작업 일시**: 2026-09-08  
**작업 브랜치**: c4d  
**커밋 제목**: `C4-D: published 가격 null·variants 포함, 카테고리 별칭 통일, 기본 제품 중복 숨김`

---

## 1. 수정 파일 목록 (`owns` 계약 대조)

| 파일 경로 | 작업 구분 | owns 허용 여부 | 설명 |
|---|---|---|---|
| `customer-home/server/routers/products.ts` | 수정 | 일치 (`owns[0]`) | `published` 엔드포인트: `monthlyFee: null` 보존, `variants: [{id, modelCode, colorName, thumbUrl}]` 매핑, `deduplicatePublishedProducts` 및 `resolveCategoryAlias` 적용 (196줄 $\le 200$) |
| `customer-home/server/db/catalog.ts` | 수정 | 일치 (`owns[1]`) | `mapDocToCatalogProduct`: `fee = null` 유지, `variants` 및 `source` 매핑, baseline 라인 수 초과 방지 라인 최적화 (180줄 $\le 183$) |
| `customer-home/server/products.published.test.ts` | 신규 | 일치 (`owns[3]`) | Mock Firestore를 통해 `monthlyFee === null`, `variants[0].colorName === "화이트"`, `의류관리기` count 0, 중복 모델 0건 단언 단위 테스트 100% 통과 (154줄 $\le 200$) |
| `customer-home/shared/categoryLabels.ts` | 수정 | 일치 (`owns[4]`) | `style: "의류청정기"`, `CATEGORY_ALIASES` ("의류관리기"·"의류청정" $\to$ "의류청정기"), `resolveCategoryAlias`, `deduplicatePublishedProducts` 함수 구현 (70줄 $\le 200$) |
| `customer-home/shared/categoryLabels.test.ts` | 수정 | 일치 (`owns[5]`) | `CATEGORY_ALIASES` 전수 매핑 검증, 중복 모델 제거 및 가격 복사 검증 단위 테스트 추가 (66줄 $\le 200$) |
| `customer-home/client/src/components/home/1an/ShowroomRealsceneView.tsx` | 수정 | 일치 (`owns[6]`) | `VariantColorChips` published variants 연동, 색상 클릭 시 누끼 `thumbUrl` 전환, `formatMonthlyOrInquiry` 연동 (197줄 $\le 200$) |
| `customer-home/client/src/components/home/1an/ShowroomRealsceneView.variants.test.tsx` | 신규 | 일치 (`owns[9]`) | variants 색상 칩 렌더링 및 null 가격 시 "가격 문의" 표시 SSR 렌더링 테스트 (81줄 $\le 200$) |
| `customer-home/client/src/components/home/1an/MobileProductModelSheet.tsx` | 수정 | 일치 (`owns[6]`) | 카테고리 필터링 시 `resolveCategoryAlias` 적용 (151줄 $\le 200$) |
| `customer-home/client/src/components/home/1an/MobileProductModelSheetDetail.tsx` | 수정 | 일치 (`owns[6]`) | `monthlyFee: null` 처리, `formatMonthlyOrInquiry` 표시, "가격 미정 1종 제외" 각주 표시 (162줄 $\le 200$) |
| `customer-home/client/src/hooks/useApplianceModels.ts` | 수정 | 일치 (`owns[7]`) | 가전 라인업 매칭 시 `resolveCategoryAlias` 적용 (28줄 $\le 200$) |
| `customer-home/client/src/lib/applianceCategoryMap.ts` | 수정 | 일치 (`owns[8]`) | 카테고리 매칭 유틸에 `resolveCategoryAlias` 적용 (56줄 $\le 200$) |
| `customer-home/client/src/locales/*.json` (8종) | 수정 | 일치 (`owns[10]`) | `showroom.cart.priceInquiryFootnote` 8개 국어 번역 추가 (`check-i18n` 통과) |
| `_prod_batches/C4-D/REPORT.md` | 신규 | 일치 (`owns[11]`) | 배치 완료 검증 리포트 및 published 응답 샘플 JSON 기록 |

---

## 2. 할 일 (Items 1-5) 이행 내역

1. **published 스키마**: `monthlyFee: number | null` 유지(null이 0으로 왜곡되지 않음), `variants`는 `{ id, modelCode, colorName, thumbUrl }` 배열로 서빙. 클라이언트 카드·시트·상세에서 가격 null 시 `formatMonthlyOrInquiry`를 통해 "가격 문의"로 표시되며, 장바구니/합산 시 제외되고 `showroom.cart.priceInquiryFootnote` 각주("가격 미정 1종 제외")가 표시됨.
2. **색상 칩**: `ShowroomRealsceneView`에서 `activeModel.variants`를 읽어 `VariantColorChips`를 렌더링하며, 사용자가 색상 선택 시 누끼 이미지 `nukkiSrc`가 선택된 variant의 `thumbUrl`로 즉시 전환됨. C4-C bbox 균일 크기(R2 경로)와 완벽 호환.
3. **라벨 통일**: `shared/categoryLabels.ts`에서 `style`을 `"의류청정기"`로 단일화. 기존 기본 제품의 `"의류관리기"`는 Firestore 문서를 직접 변경하지 않고 서버 조회 시 `CATEGORY_ALIASES` 매핑(`resolveCategoryAlias`)을 통해 `"의류청정기"`로 흡수. 가전바·`useApplianceModels`·`MobileProductModelSheet` 필터 모두 별칭 인식. published 집계 결과 `"의류관리기"` 0건 달성.
4. **기본 제품 중복 숨김 및 가격 승계**: `DEFAULT_EXISTING_PRODUCTS`와 매니페스트 문서 간 `model` 또는 `manufacturerModelNumber` 일치 시, `deduplicatePublishedProducts`를 통해 매니페스트 문서를 우선하고 기본 문서는 숨김. 기본 문서에 등록된 가격(`monthlyFee`, `rentalPlans`)은 매니페스트 문서로 자동 복사되어 표시. published 응답 내 중복 모델 0건 달성.
5. **테스트 검증**:
   - `server/products.published.test.ts`: Mock Firestore를 통해 `productsRouter.published` 호출 검증. `monthlyFee === null`, `variants.length === 1`, `variants[0].colorName === "화이트"` 단언, `의류관리기` count 0 단언, 중복 모델 0건 단언 전원 PASS.
   - `shared/categoryLabels.test.ts`: `CATEGORY_ALIASES` 및 `deduplicatePublishedProducts` 단위 테스트 PASS.
   - `client/src/components/home/1an/ShowroomRealsceneView.variants.test.tsx`: variants 칩 렌더링 및 null 가격 시 "가격 문의" 표시 테스트 PASS.

---

## 3. published 응답 샘플 JSON (Sample Payload)

### 1) 매니페스트 제품 (`monthlyFee: null`, `variants` 포함)
```json
{
  "id": "mf-p-cff6d970",
  "sceneId": "bedroom",
  "name": "의류청정기 에어드레서",
  "category": "의류청정기",
  "model": "DF-60T",
  "manufacturerModelNumber": "DF-60T",
  "monthlyFee": null,
  "rentalPlans": {},
  "size": "clamp(130px, 17vw, 260px)",
  "tags": [],
  "visible": true,
  "sortOrder": 1,
  "positions": {
    "desktop": { "left": 50, "top": 50 },
    "tablet": { "left": 50, "top": 50 },
    "mobile": { "left": 50, "top": 50 }
  },
  "version": 0,
  "source": "manifest",
  "variants": [
    {
      "id": "v-df60-w",
      "modelCode": "DF-60T",
      "colorName": "화이트",
      "thumbUrl": "https://r2.coway.test/df60-white.webp"
    }
  ]
}
```

### 2) 기본 제품과 매니페스트 제품 중복 시 (매니페스트 우선 + 기본 제품 가격 복사)
```json
{
  "id": "mf-p-ap2021a",
  "sceneId": "living",
  "name": "노블 공기청정기 (매니페스트)",
  "category": "공기청정기",
  "model": "AP-2021A",
  "manufacturerModelNumber": "AP-2021A",
  "monthlyFee": 38900,
  "rentalPlans": {
    "36": 38900,
    "60": 33900
  },
  "visible": true,
  "sortOrder": 2,
  "source": "manifest",
  "variants": [
    {
      "id": "v-ap-silver",
      "modelCode": "AP-2021A",
      "colorName": "실버",
      "thumbUrl": "https://r2.coway.test/ap-silver.webp"
    }
  ]
}
```

---

## 4. `verify` 종합 검증 원문 (Raw Output)

검증 명령어:
```bash
cd customer-home && node scripts/check-artifacts.mjs C4-D && npx vitest run && npm run check && npm run build && npm run harness
```

### 1) `check-artifacts.mjs C4-D`
```
✅ [check-artifacts] Batch C4-D: PASS (files, grep, wired, absent, maxLines, minCount verified)
```

### 2) `npx vitest run` (전체 216개 테스트 파일 912개 테스트 전수 통과)
```
 Test Files  216 passed | 3 skipped (219)
      Tests  912 passed | 3 skipped (915)
   Start at  01:02:02
   Duration  40.70s
```

### 3) `npm run check` (tsc --noEmit)
```
> rental-home-experience@1.0.0 check
> tsc --noEmit
(Exit Code: 0, 0 Errors)
```

### 4) `npm run build`
```
> rental-home-experience@1.0.0 build
> vite build && esbuild server/_core/index.ts --platform=node --packages=external --bundle --format=esm --outdir=dist/server && node copy-dist.cjs && node scripts/build-i18n-shells.mjs && node scripts/build-sitemap.mjs

✓ 2566 modules transformed.
✓ built in 23.05s
  dist\server\index.js  915.8kb
Done in 282ms
[copy-dist] Mirrored local dist/public to local dist
```

### 5) `npm run harness` (24개 게이트 100% 통과)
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
📊  검증 결과: 총 24개 게이트 중 24개 통과 / 0개 실패 (소요 시간: 54.98초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

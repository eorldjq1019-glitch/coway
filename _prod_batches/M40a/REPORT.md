# M40a 배치 실행 결과 보고서 (REPORT)

> **M40a: R2 업로드 스크립트 + 이미지 매니페스트**
> 플랜: `_prod_batches/COMBINED_PE_M40_PLAN.md` §M40a
> 검증 명령: `cd customer-home && node --test scripts/r2-upload-products.test.mjs && node scripts/r2-upload-products.mjs --src "C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/제품 총정리" && npm run check && node scripts/check-artifacts.mjs M40a && npm run harness` (전체 exit code: 0 PASS)

---

## 1. 개요 및 구현 내역

1. **R2 업로드 파이프라인 구축 (`scripts/r2-upload-products.mjs`)**:
   - 원본 폴더(`C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/제품 총정리`)에서 재귀로 469장의 PNG(750×750 투명 배경)를 전수 탐색 및 파싱.
   - `sharp`를 통해 규격화된 WebP 2종(`full`: 750px/q80, `thumb`: 320px/q75) 생성.
   - `@aws-sdk/client-s3` 기반 `PutObjectCommand` 전송 (`Cache-Control: public, max-age=31536000, immutable`, `Metadata: { sha1, "x-amz-meta-sha1" }`).
   - 기존 객체 sha1 일치 여부를 `HeadObjectCommand`로 비교하여 재실행 멱등성 보장.
   - 기본 dry-run 모드와 실제 업로드(`--apply`) 모드 분리 구현.
   - `.env` 및 `.env.local` 2중 로딩으로 R2 자격증명 무결성 확보.

2. **가전 카테고리 매핑 확장 (`shared/applianceCategoryMap.json`)**:
   - 기존 8개 군에 누락되었던 7개 신규 카테고리 전수 등록:
     `humidifier`(가습기), `dehumidifier`(제습기), `aircon`(에어컨), `food-waste`(음식물처리기), `onebody`(일체형_원바디), `massage-bed`(안마베드_의료기기), `bed-frame`(프레임/BEREX 침대 프레임).

3. **영문 슬러그 변환 및 R2 키 표준화 (`shared/productImageSlug.ts`)**:
   - `getCategorySlug`, `toProductSlug`, `toColorSlug`, `sanitizeModelCode`, `buildR2Key`, `toSlug` 구현.
   - 한글 인코딩 깨짐을 원천 차단하기 위해 모델코드 우선 정규화 및 제품명 `p-<sha1(NFC 제품명) 앞 8자리>` 해시 키 조합.
   - 표준 R2 키 패턴: `products/<categorySlug>/<productSlug>/<modelCode>_<colorSlug>.<size>.webp`.

4. **매니페스트 스키마 및 파일 산출 (`shared/productImageManifest.schema.ts`, `shared/productImageManifest.json`)**:
   - Zod 기반 `productImageManifestSchema` 스키마 작성 및 검증.
   - 469개 제품군, 938개 WebP 키(full/thumb)를 담은 `shared/productImageManifest.json` 자동 생성 (상대 경로 키 보존, CDN baseUrl 연동).
   - 메타데이터 JSON(`coway_*_metadata.json`)의 `prdno` 및 `color_code`를 모델코드 일치 기준으로 병합.

5. **프론트엔드 이미지 URL 리졸버 (`client/src/lib/productImageUrl.ts`)**:
   - `imageUrl(key, size)`: `VITE_R2_PUBLIC_URL` 존재 시 Cloudflare CDN 직접 서빙, 없을 시 `/manus-storage/<key>` 프록시 폴백 지원.
   - `toSlug` 심볼 연동(`normalizeImageKey`) 및 200줄 엄격 준수 (47줄).

6. **원격 이미지 검사 도구 확장 (`scripts/check-product-images.mjs`)**:
   - `--remote` 플래그 추가: 매니페스트의 `full` 키를 대상으로 Cloudflare R2 엔드포인트에 `HEAD` 요청 200 응답 여부 샘플링 검증 연동.

---

## 2. R2 스크립트 실행 전문

### ① Dry-run 전문
```
◇ injected env (18) from .env
◇ injected env (11) from .env.local
[r2-upload-products] Mode: dry-run (검사 및 매니페스트 준비)
[r2-upload-products] Source: C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/제품 총정리
[r2-upload-products] Discovered 469 PNG files.
[r2-upload-products] Processing 469 items...
✅ [r2-upload-products] Manifest written and validated: shared/productImageManifest.json

--- Category Summary Table ---
| 카테고리 | appliance 슬러그 | 파일 수 | 생성 키 수 | 에러 수 |
|---|---|---|---|---|
| 가습기 | humidifier | 5 | 10 | 0 |
| 공기청정기 | air | 68 | 136 | 0 |
| 매트리스 | mattress | 42 | 84 | 0 |
| 비데 | bidet | 20 | 40 | 0 |
| 안마베드_의료기기 | massage-bed | 16 | 32 | 0 |
| 안마의자 | massage | 27 | 54 | 0 |
| 에어컨 | aircon | 1 | 2 | 0 |
| 연수기 | softener | 5 | 10 | 0 |
| 음식물처리기 | food-waste | 6 | 12 | 0 |
| 의류청정기 | style | 2 | 4 | 0 |
| 일체형_원바디 | onebody | 5 | 10 | 0 |
| 전기레인지_인덕션 | induction | 13 | 26 | 0 |
| 정수기 | purifier | 104 | 208 | 0 |
| 제습기 | dehumidifier | 11 | 22 | 0 |
| 프레임 | bed-frame | 144 | 288 | 0 |
| 합계 | - | 469 | 938 | 0 |
------------------------------

[r2-upload-products] Dry-run complete. Total keys to upload: 938
```

### ② --apply 실제 업로드 전문
```
◇ injected env (18) from .env
◇ injected env (11) from .env.local
[r2-upload-products] Mode: --apply (실제 R2 업로드)
[r2-upload-products] Source: C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/제품 총정리
[r2-upload-products] Discovered 469 PNG files.
[r2-upload-products] Processing 469 items...
✅ [r2-upload-products] Manifest written and validated: shared/productImageManifest.json

[r2-upload-products] Apply Summary:
   - Uploaded: 938 keys
   - Skipped (idempotent): 0 keys
   - Total uploaded bytes: 8.22 MB
```

### ③ --remote 검사 결과
```
[check-product-images] Mode: --remote (R2 원격 검사)
[check-product-images] Public asset root: client/public
[check-product-images] Checking 469 remote image URLs...
[check-product-images] Remote check sample result: 10 OK, 0 Fail (10 tested)
```

---

## 3. 200줄 단일 책임 원칙 준수 확인

- `customer-home/shared/productImageSlug.ts`: 175줄 (<= 200)
- `customer-home/client/src/lib/productImageUrl.ts`: 47줄 (<= 200)
- `customer-home/shared/productImageManifest.schema.ts`: 32줄 (<= 200)
- `customer-home/scripts/check-product-images.mjs`: 119줄 (<= 200)

---

## 4. 검증 결과 요약

- Node.js 단위 테스트 (`node --test scripts/r2-upload-products.test.mjs`):
  8개 파서 케이스, 슬러그 결정성, 매니페스트 Zod 검증 등 **13 tests 100% PASS**
- TypeScript 엄격 컴파일 (`npm run check`): 0 Errors (Exit code 0)
- Artifacts Check (`node scripts/check-artifacts.mjs M40a`):
  `✅ [check-artifacts] Batch M40a: PASS (files, grep, wired, absent, maxLines, minCount verified)`
- Verification Harness (`npm run harness`):
  `📊 검증 결과: 총 20개 게이트 중 20개 통과 / 0개 실패 (소요 시간: 50.37초)`
  `🎉 [검증 성공] 모든 검증 게이트를 100% 통과했습니다.`

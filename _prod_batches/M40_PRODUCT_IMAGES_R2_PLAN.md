# M40 — 제품 사진 R2 정리 + 랜덤 노출 (customer-home, 2026-09-04)

> 실행 순서: **M35f → P-E1~E4 → M40a → M40b**(같은 저장소, 동시 실행 금지). 이 파일 경로만 agy에게 전달. 재해석 금지, 배치별 독립 커밋, push 금지, ARTIFACTS.json 수정 금지, 미커밋 변경 원복 금지.
> 사장님 지시: "제품 사진은 종류별로 다 있으니 **랜덤으로** 나오게, 그리고 **R2에 넣어서 정리**".

## 원본 사진 (클로드 조사)
- 폴더: `C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/제품 총정리`
- PNG **469장**(750×750, 장당 60~120KB, 총 70MB) + 메타 JSON 6개. 카테고리 폴더 15개: 정수기 104·공기청정기 68·매트리스 42·안마의자 27·비데 20·안마베드_의료기기 16·전기레인지_인덕션 13·제습기 11·음식물처리기 6·가습기 5·연수기 5·일체형_원바디 5·의류청정기 2·에어컨 1·**프레임 144**(BEREX 침대 프레임, 18개 제품).
- 구조: `<카테고리>/<하위형(선택, 예: 정수기/스탠드형)>/<제품명>/<색상명>_<모델코드>.png`. 예: `정수기/스탠드형/아이스 스탠드 3.0/페블 그레이_CHPI-5820L_GR.png`.
- 메타: `coway_<군>_metadata.json`(`prdno, product_name, raw_category, big_category, folder_name, variants[{color_code, color_name, model_code, img_url}]`), 카테고리별 `classification_summary.json`(`name, code, folder, image_count, colors`). → **모델코드·색상명으로 우리 `Variant`(`colorName`, `productImage`)와 매칭 가능**.
- 현재 코드: 제품 이미지는 `Variant.productImage`(문자열 URL) 1장 + `sceneImages`(주거별 합성 이미지). 정적 서빙은 `/manus-storage/*` → 로컬 public 우선, 없으면 **forge presign 프록시**(`server/_core/storageProxy.ts:33-56`). R2 자격증명(`R2_ACCOUNT_ID/ACCESS_KEY_ID/SECRET_ACCESS_KEY/BUCKET_NAME/PUBLIC_URL`)은 env에 있고 `@aws-sdk/client-s3`·`sharp`가 이미 의존성에 있으나 **R2에 직접 쓰는 코드는 없다**. 카테고리 매핑은 `shared/applianceCategoryMap.json`(8개 appliance: purifier·air·bidet·softener·mattress·style·induction·massage).

---

## M40a — R2 업로드 스크립트 + 이미지 매니페스트
1. `scripts/r2-upload-products.mjs` (기본 **dry-run**, `--apply`로 실제 업로드):
   - 입력 폴더는 인자(`--src "<경로>"`), 위 폴더가 기본값. 재귀로 PNG를 읽어 폴더 구조에서 `category / subtype / product / colorName / modelCode`를 파싱(파일명 `색상명_모델코드.png`, 모델코드는 마지막 `_` 뒤 토큰이 색상 약어(`GR|WT|SL|BG|BK|…`)면 그 앞까지). 파싱 실패 파일은 `MANIFEST_ERRORS.txt`에 기록하고 건너뛴다(추측 금지).
   - `sharp`로 **webp 2종** 생성: `full`(750px, q80)·`thumb`(320px, q75). 배경 투명 유지.
   - R2 키: `products/<categorySlug>/<productSlug>/<modelCode>_<colorSlug>.<size>.webp`. slug는 한글 유지 금지 → `shared/productImageSlug.ts` `toSlug()`(NFC 정규화 후 한글은 그대로 두지 말고 **모델코드 우선**, 제품명은 로마자 변환 없이 `encodeURIComponent` 회피용으로 `p-<sha1(제품명) 앞 8자>` 사용). 카테고리 slug는 `applianceCategoryMap.json`의 appliance 키를 쓰고, 맵에 없는 카테고리(가습기·제습기·에어컨·음식물처리기·일체형_원바디·안마베드_의료기기·프레임)는 **맵에 추가**(`humidifier, dehumidifier, aircon, food-waste, onebody, massage-bed, bed-frame`).
   - 업로드는 `@aws-sdk/client-s3` `PutObject`(endpoint `https://<R2_ACCOUNT_ID>.r2.cloudflarestorage.com`), `Cache-Control: public, max-age=31536000, immutable`, `ContentType: image/webp`. 이미 같은 키에 같은 sha1 메타(`x-amz-meta-sha1`)가 있으면 스킵(재실행 멱등).
   - 산출: `shared/productImageManifest.json` = `{ generatedAt, baseUrl: "<R2_PUBLIC_URL>", categories: { <appliance>: { products: [{ name, subtype, modelCodes: [..], images: [{ modelCode, colorName, colorCode?, full, thumb }] }] } } }`. URL은 baseUrl 기준 상대 키만 저장(도메인 바뀌어도 매니페스트 유지).
   - 메타 JSON(`coway_*_metadata.json`)이 있으면 `prdno`·`color_code`를 매니페스트에 병합(모델코드 일치 기준). 불일치는 `MANIFEST_ERRORS.txt`.
   - dry-run 출력: 카테고리별 파일 수·업로드 예정 키 수·에러 수 표. **REPORT에 dry-run 전문 + `--apply` 전문**(업로드 건수, 스킵 건수, 총 바이트).
2. 서빙: `R2_PUBLIC_URL`이 있으면 `products/*` 키는 **프록시 없이 공개 URL 직접 사용**. `client/src/lib/productImageUrl.ts` `imageUrl(key, size)` = `${VITE_R2_PUBLIC_URL}/${key}`(클라이언트 env `VITE_R2_PUBLIC_URL` 추가, `.env.example`). 공개 URL이 없으면 `/manus-storage/<key>`로 폴백(기존 프록시).
3. 테스트: `scripts/r2-upload-products.test.mjs`(node:test) — 파일명 파서 8케이스(색상 약어 유무·공백·괄호·`_V2/WT` 같은 슬래시), slug 안정성(같은 입력 → 같은 키), 매니페스트 스키마 검증(zod `shared/productImageManifest.schema.ts`).
4. `scripts/check-product-images.mjs`(기존)를 확장: 매니페스트의 모든 `full` 키에 대해 `HEAD` 요청 200 확인(`--remote` 옵션, 네트워크 불가 시 SKIP 표시). 하네스 게이트로 넣지 않는다(외부 네트워크 의존).
**owns**: `customer-home/scripts/r2-upload-products.mjs`, `customer-home/scripts/r2-upload-products.test.mjs`, `customer-home/scripts/check-product-images.mjs`, `customer-home/shared/{productImageSlug,productImageManifest.schema}.ts`, `customer-home/shared/productImageManifest.json`, `customer-home/shared/applianceCategoryMap.json`, `customer-home/client/src/lib/productImageUrl.ts`, `customer-home/.env.example`, `_prod_batches/M40a/**`
**verify**: `cd customer-home && node --test scripts/r2-upload-products.test.mjs && node scripts/r2-upload-products.mjs --src "C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/제품 총정리" && npm run check && node scripts/check-artifacts.mjs M40a && npm run harness`
**env 로딩 주의(2026-09-04 확인)**: R2 키 5개는 `customer-home/.env`가 아니라 **`customer-home/.env.local`**에 있다. 서버는 `dotenv/config`(`server/_core/index.ts:10`)라 `.env`만 읽고, Vite만 `.env.local`을 읽는다. 따라서 스크립트는 `dotenv.config({ path: ".env" })` 뒤에 `dotenv.config({ path: ".env.local", override: true })`를 **둘 다** 호출한다(키를 옮기거나 복사하지 않는다). 새 변수 `VITE_R2_PUBLIC_URL`은 `.env.local`에 사장님이 추가(값 = `R2_PUBLIC_URL`과 동일).
(`--apply`는 verify가 아니라 **할 일**이다. `.env`+`.env.local` 로딩 후에도 R2 키 4개가 없으면 `--apply`는 변수명을 찍고 exit 1 — 그 경우 REPORT에 "R2 자격증명 없음, dry-run만 완료"라고 적고 멈춘다. 추측으로 채우지 않는다.)

## M40b — 랜덤 노출 + 관리자 이미지 라이브러리 + 자동 매칭
1. `client/src/lib/randomProductImage.ts`: `pickProductImage(appliance, opts)` — 매니페스트에서 해당 카테고리 이미지 풀을 만들고 **세션 시드**(sessionStorage `coway.imgSeed`, 없으면 생성)로 결정적 선택. 같은 방문 중에는 같은 그림, 다음 방문엔 다른 그림. `opts.exclude`(이미 화면에 있는 키) 지원, `opts.preferColor`(선택한 색상명이 있으면 그 색 우선). 풀이 비면 `null`.
2. 적용 위치(전수, 이 외는 건드리지 않음):
   - 주거 선택 카드·쇼룸 하단 가전 바·카테고리 칩의 **대표 썸네일**: 카테고리 랜덤(`thumb`).
   - 제품 카드/상세에서 `Variant.productImage`가 비었거나 404 폴백 필요할 때: 그 제품의 모델코드로 매니페스트 매칭 → 있으면 해당 색상, 없으면 카테고리 랜덤(`full`). 기존 4단계 대체 체인(`resolveProductSceneImage`)의 **마지막 단계**로 붙인다(앞 단계 우선순위 변경 금지).
   - 빈 카탈로그 안내(`EmptyCatalogNotice`)의 장식 이미지: 카테고리 랜덤 3장.
   - `<img>`에는 `width/height`·`loading="lazy"`·`alt="{제품명} {색상}"`.
3. 관리자 제품 폼(`AdminProductImageUpload.tsx` 옆): **"이미지 라이브러리에서 선택"** 버튼 → 매니페스트를 카테고리·제품·색상으로 탐색해 `productImage`에 키를 넣는 피커(`AdminProductImagePicker.tsx`, 200줄 이하). 업로드 중복을 줄이는 목적.
4. `products.autoMatchImages`(presidentProcedure, 감사로그): 모든 상품의 variants를 순회해 `productImage`가 비었고 매니페스트에 모델코드(또는 제품명+색상명) 일치가 있으면 채운다. **dry-run 기본**, `{ matched, ambiguous, unmatched }` 리스트 반환, `apply: true`일 때만 저장. 관리자 화면 버튼 + 결과 표.
5. 테스트: `client/src/lib/randomProductImage.test.ts`(같은 시드 → 같은 결과, 다른 시드 → 분포가 1개 값에 고정되지 않음(100회 중 ≥2종), exclude 존중, 빈 풀 null), `server/products.autoMatch.test.ts`(모델코드 일치·모호(2개)·불일치 분류, dry-run이 저장 안 함).
**owns**: `customer-home/client/src/lib/{randomProductImage,randomProductImage.test}.ts`, `customer-home/client/src/components/home/1an/{HousingSelectionScreen,ShowroomBottomApplianceBar,EmptyCatalogNotice,realsceneTypes}.tsx`(realsceneTypes는 .ts), `customer-home/client/src/components/admin/{AdminProductImageUpload,AdminProductImagePicker,AdminProductForm}.tsx`, `customer-home/server/routers/products.ts`, `customer-home/server/db/catalogMutations.ts`, `customer-home/server/products.autoMatch.test.ts`, `customer-home/client/src/locales/*.json`, `_prod_batches/M40b/**`
**verify**: `cd customer-home && npm run check && npx vitest run && npm run build && node scripts/check-artifacts.mjs M40b && npm run harness`

## 완료 후
`PROGRESS_ADMIN_2.md` 2줄, REPORT 2개, push 금지. 클로드 검수: R2 콘솔 객체 수 = 매니페스트 이미지 수 × 2(full·thumb), 375px 스크린샷에서 새로고침 2회 간 썸네일이 바뀌는지(세션 시드는 탭 닫고 열어야 바뀜), 관리자 자동 매칭 dry-run 결과의 `ambiguous` 목록 확인.

## 모바일 기준 (사장님 확인 2026-09-04: 모바일로 본다)
- 모든 노출 위치는 **375px 폭 기준**으로 만든다. 카테고리 썸네일은 `thumb`(320px)만 쓰고 `full`(750px)은 제품 상세·확대에서만. 화면에 동시에 뜨는 이미지가 8장을 넘으면 뒤쪽은 `loading="lazy"`.
- 랜덤 썸네일이 바뀌어도 카드 높이가 흔들리지 않게 `aspect-ratio: 1/1` + `object-fit: contain` 고정(사진이 전부 750×750 정방형이라 잘림 없음).
- 검수는 클로드가 375px 스크린샷으로 한다: 주거 선택·하단 가전 바·빈 카탈로그·제품 상세 4화면, 새 탭에서 다시 열었을 때 썸네일이 바뀌는지.

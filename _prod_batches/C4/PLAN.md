---
intent: 사장님 지시(2026-09-07 밤) — (1) 실사 뷰가 초록 단색 위에 누끼만 띄우는데, 뒤에 실제 방 배경이 있어야 한다. (2) R2에 올려 둔 제품 사진(매니페스트 15카테고리·127제품·469장, 모델명·색상명 포함)을 전부 카탈로그에 넣어라 — 현재 공개 카탈로그는 카테고리당 1개, 9개뿐이고 variants·sceneImages가 비어 있다
risk: high
owns:
  - (배치별 owns 참조)
verify: (배치별 verify 참조)
attempt: 1
prior_failure:
  - 20-B가 실사 뷰를 "누끼 60vh 규격"으로 바꾸며 방 배경 경로(resolveSceneImage → /assets/scene_*)를 버리고 제품 image(누끼)만 남겼다. 배경과 누끼를 분리해 합성하는 구조로 간다
open:
  - none
---

# C4 — 실사 뷰 방 배경 + R2 제품 전량 카탈로그 (2026-09-07)

## 사실(클로드 확인)
- 프로덕션 `products.published` = **9개**(카테고리당 1), `variants: []`, `sceneImages: null`, `image` = R2 누끼 thumb. 라인업 시트가 "정수기 라인업 (0)"으로 비는 이유.
- R2 매니페스트 `customer-home/shared/productImageManifest.json`: baseUrl `https://pub-fa95750d40da48a88dbc112bd28afeed.r2.dev`, 15카테고리·127제품·469장. 각 이미지에 `modelCode`·`colorName`·`full`·`thumb`·`sha1`. `_bg`가 붙은 78장은 방 사진이 아니라 **검은 배경 위 누끼**(750×750 RGBA) — 배경으로 못 씀. 제품명 예: 노블 공기청정기2 (133㎡), 아이스 스탠드 3.8, W 인덕션 프로.
- 방 배경은 로컬 `client/public/assets/scene_{center|studio|tworoom|real}_{purifier|air|bidet|induction|mattress|softener|style|massage|dehumidifier|purifier_stand}.jpg/webp`(768×1376, 주거형×카테고리별 AI 렌더, **제품이 이미 그려져 있음**). 빈 방 이미지는 없다(IMG_EMPTY_BG 실패 기록).
- `ShowroomRealsceneView.tsx:59-63`: `resolveProductSceneImage(activeModel…)`가 sceneImages 없으면 product.image(누끼)로 떨어져 단색 배경. `realsceneTypes.ts:69-83` `resolveSceneImage(housing, appliance, model)`은 방 배경을 돌려주지만 지금 호출 안 됨(인덕션 예외만).
- 관리자 카탈로그에 매니페스트 자동 매칭(`server/db/catalogMutations.ts:83 computeAutoMatchCandidates`)이 있어 variants(modelCode·colorName) ↔ 매니페스트 이미지를 잇는다. 제품 문서 필드: `id,name,category,model,manufacturerModelNumber,image,monthlyFee,rentalPlans,visible,sortOrder,positions,variants,sceneImages…`.

## 사장님 결정(플랜 상단 고정)
- **가격 없는 제품도 전부 공개**하되 `monthlyFee` 없으면 "가격 문의"로 표시(이미 담기 카드가 "가격 문의"를 지원). 관리자가 나중에 단가를 채운다. 비공개로 넣는 대안은 채택하지 않는다(사장님: "전부 다 넣어줘").
- **빈 방 배경은 이미 있다**(사장님 제작, `OneDrive/바탕 화면/…/코웨이/제품/<원룸|투룸|다가구>/<NN_카테고리>/배경.jpg`, 768×1376, 고유 30장). 클로드가 `customer-home/client/public/assets/rooms/<studio|tworoom|apt84>-<slug>.webp`(768w)·`-1x.webp`(384w) + `rooms.manifest.json`(46키)으로 변환·커밋했다. **블러 A안은 폐기, 빈 방 + 누끼 + 바닥 그림자(B안)로 바로 간다.**

---
## C4-A: 실사 뷰 방 배경 합성 (customer-home, 20-B 이후)
1. `ShowroomRealsceneView`: 배경 레이어 `<img class="realscene-room-bg">` = `/assets/rooms/<housing>-<slug>.webp`. `realsceneTypes.ts`에 `resolveRoomBackground(housingTypeId, applianceId)`: housing은 `studio|tworoom|apt84`(84a·apt84 → apt84), slug는 `rooms.manifest.json`의 키(purifier·air·bidet·softener·mattress·style·induction·massage·dehumidifier·aircon·food-waste·humidifier·bed-frame·massage-bed·onebody, 투룸 정수기 스탠드형은 `tworoom-purifier-stand`). 키 없으면 같은 슬러그의 apt84 → 그것도 없으면 `apt84-purifier`. srcSet 1x/2x. 스타일: `object-fit: cover; object-position: center bottom`, **블러 없음**, 상단만 `linear-gradient(180deg, rgba(4,21,15,.45), transparent 35%)`(헤더·힌트 가독성). 그 위 기존 누끼 레이어(20-B 규격·핀치 줌 그대로)를 **바닥선에 맞춰** 배치 — 누끼 하단 y = 무대 높이 × `floorLine`(카테고리 테이블, 기본 0.78; induction 0.62·bidet 0.70·softener 0.66·humidifier 0.60·food-waste 0.62·aircon 0.35) — + 누끼 아래 타원 바닥 그림자(`radial-gradient`, 폭 누끼의 70%, 높이 6%, opacity .45; aircon은 그림자 없음).
2. `resolveProductSceneImage`는 sceneImages(관리자 등록 합성 컷)가 있을 때만 "완성 컷 모드"(배경 없이 그 이미지 전체) — 있으면 그걸 쓰고 누끼·배경 레이어를 숨긴다. 없으면 1번 합성 모드. 인덕션 특례(`CUP-30KS`) 삭제(C3에서 이름 필터로 해결됨).
3. 배경 전환: 가전 이동 시 배경도 `AnimatePresence`로 크로스페이드(220ms). `prefers-reduced-motion`이면 즉시.
4. 테스트: 합성 모드에서 `.realscene-room-bg` src가 주거형·카테고리에 맞는 scene_* 경로, 완성 컷 모드에서 배경 레이어 없음, 인덕션 특례 grep 0.
5. 게이트 `check_realscene_bg.py`(vite preview + Playwright chrome, 375·683·1280): 3주거형 × 정수기·공기청정기·인덕션·비데에서 `.realscene-room-bg` src가 `/assets/rooms/`로 시작하고 naturalWidth>0, computed filter에 blur 없음, 누끼 img rect ⊂ 무대, 누끼 하단 y가 floorLine ±3% 안, 스크린샷 12장.
**owns**: `customer-home/client/src/components/home/1an/{ShowroomRealsceneView,ShowroomRealsceneView.css,realsceneTypes}.ts*`, `customer-home/client/src/components/home/1an/*.test.tsx`, `customer-home/client/src/lib/resolveProductSceneImage.test.ts`, `customer-home/client/src/locales/*.json`, `_prod_batches/C4-A/**`
**verify**: `cd customer-home && node scripts/check-artifacts.mjs C4-A && npx vitest run && npm run build && npm run harness && python ../_prod_batches/C4-A/check_realscene_bg.py`
커밋 `C4-A: 실사 뷰 방 배경 합성(블러 배경+누끼+바닥 그림자), 완성 컷 모드 분리`.

## C4-B: R2 매니페스트 → 카탈로그 전량 시드 (customer-home 서버·관리자, C4-A와 파일 겹침 없음 → 병렬 가능)
1. `server/db/catalogSeedFromManifest.ts` + `scripts/seed-catalog-from-manifest.mjs`(`--dry-run` 기본, `--apply`로 쓰기, `--project coway-2026` 명시 필수): 매니페스트 127제품을 `products`로 upsert — `id: "mf-"+p.id(또는 slug)`, `name: displayName`, `category: getCategoryLabel(slug)`(shared/categoryLabels), `model: modelCodes[0]`, `image: baseUrl/첫 cutout thumb`(`_bg` 제외), `variants: images.map(→ {id: modelCode+"-"+colorSlug, modelCode, colorName, imageUrl: full, thumbUrl: thumb})`, `monthlyFee: null`(→"가격 문의"), `visible: true`, `sortOrder`: 카테고리 내 매니페스트 순서, `source: "manifest"`, `manifestSha1`(변경 감지). 기존 9개 제품은 **model 일치 시 variants만 채우고**(이름·가격 유지) 새 문서를 만들지 않는다. 멱등: 두 번 돌려도 변경 0.
2. 관리자 카탈로그 화면에 "R2 전량 동기화" 버튼(president 이상, 사유 입력, 감사로그 `catalog.seed_manifest`, 결과 요약: 신규/갱신/건너뜀 수). 서버 프로시저는 같은 함수를 호출.
3. `products.published`: 카테고리별 정렬(정수기·공기청정기·비데·매트리스·인덕션·연수기·의류청정기·안마의자 순, 20-A 핀 순서와 동일), 응답 크기 억제를 위해 variants는 `id,modelCode,colorName,thumbUrl`만(상세는 `products.variantDetail`).
4. 실사 뷰·라인업 시트: `useApplianceModels`가 카테고리 라벨 매핑으로 127개 중 해당 카테고리 전부를 돌려주는지(예: 정수기 29, 공기청정기 23). 라인업 시트 목록이 30개 넘으면 가상 스크롤 없이 카테고리 내 검색 입력 1개.
5. 테스트: dry-run 결과 신규 118·갱신 9·`_bg` 제외 391 variants(숫자 단언), 멱등 2회, 카테고리 라벨 매핑 15종 전부 매핑됨(미매핑 0).
6. **실행은 클로드가 `--dry-run` 출력을 검수한 뒤 `--apply`**(agy는 dry-run까지만, Firestore 쓰기 금지).
**owns**: `customer-home/server/db/catalogSeedFromManifest.ts`, `customer-home/scripts/seed-catalog-from-manifest.mjs`, `customer-home/server/routers/products.ts`, `customer-home/server/**/*.test.ts`, `customer-home/client/src/pages/AdminProductCatalog.tsx`, `customer-home/client/src/components/admin/CatalogSeedButton.tsx`, `customer-home/client/src/hooks/useApplianceModels.ts`, `customer-home/client/src/components/home/1an/MobileProductModelSheet.tsx`, `customer-home/client/src/**/*.test.ts*`, `customer-home/client/src/locales/*.json`, `_prod_batches/C4-B/**`
**verify**: `cd customer-home && node scripts/check-artifacts.mjs C4-B && npx vitest run && npm run build && npm run harness && node scripts/seed-catalog-from-manifest.mjs --dry-run --project coway-2026`
커밋 `C4-B: R2 매니페스트 전량 카탈로그 시드(dry-run/apply)·관리자 동기화 버튼·published 카테고리 정렬`.

## C. (폐기) 빈 방 생성 프롬프트 — 사장님이 이미 45장(고유 30장) 만들어 둔 것을 발견해 불필요. 아래는 기록용.
공통: `Empty room photo, no appliances, no people, no text. Natural daylight, Korean apartment interior, photorealistic, portrait 9:16, camera at 120cm height, floor visible in the lower third for product placement.`
- studio-living / studio-kitchen / studio-bath, tworoom-living / tworoom-kitchen / tworoom-bath, apt84-living / apt84-kitchen / apt84-bath. 각 줄에 방 묘사 한 문장 추가(예: `small studio: bed on the right, window on the left, light oak floor`). 받으면 `asset-pipe.py --photo-ratio 9:16`로 webp 처리 후 C4-A의 배경 테이블을 이 파일로 교체(블러 제거, 누끼 바닥 그림자 유지).

## 공통 규칙
재해석 금지. push 금지. 세컨드브레인 접근 금지. 대화형 명령 금지. 테스트 삭제·약화 금지. Firestore 쓰기 금지(dry-run만). 이미지 생성·다운로드 금지(R2 URL 참조만). 검증 포그라운드. PROGRESS.md 체크. REPORT 원문.

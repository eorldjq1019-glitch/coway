# 실사진으로 제품 9개 DB 시딩 (관리자 페이지에서 위치 편집 가능하게)

## 배경
현재 `products` Firestore 컬렉션이 비어있어서(`products.published` API가 `[]`
반환), 사이트는 `client/src/components/home/types.ts`의 하드코딩
`defaultProducts` 폴백으로만 동작한다. 관리자 페이지(`AdminProductCatalog.tsx`,
`AdminProductFormPlacement.tsx`)에서 `mobileLeft`/`mobileTop` 등 위치를 조정하는
UI는 이미 있지만, DB가 비어있어서 실제 효과가 없다.

사용자가 실제 제품 사진 9장을 로컬에 준비해뒀다:
`C:\Users\cs376\OneDrive\바탕 화면\사업\코빌 사업자\코딩 웹앱\코웨이 특판앱\`
안에 `코웨이 메트릭스.png`, `코웨이 비데.png`, `코웨이 스타일러.png`,
`코웨이 안마의자.png`, `코웨이 연수기.png`, `코웨이 인덕션.png`,
`코웨이 정수기.png`, `코웨이 제습기.png`, `코웨이 청정기.png` — 기존
`defaultProducts`의 9개 카테고리(공기청정기/안마의자/제습기/정수기/인덕션/
비데/연수기/매트리스/의류관리기)와 정확히 1:1 대응.

**중요**: DB에 제품이 생기면 사이트가 DB 데이터를 우선 사용하게 되므로,
오늘 밤 수정한 거실 위치값(공기청정기 mobileLeft 35%, 제습기 mobileLeft/Top
85%/64%)을 시딩 데이터에도 정확히 반영해야 한다 — 안 그러면 폴백에서는
고쳐졌는데 DB 우선순위로 바뀌면서 다시 예전 버그가 재현된다.

## 작업

### 1. 사진 9장을 정적 자산 폴더로 복사
`C:\Users\cs376\OneDrive\바탕 화면\사업\코빌 사업자\코딩 웹앱\코웨이 특판앱\`의
9개 PNG 파일을 `client/public/manus-storage/`로 복사하되, 기존 파일과
안 겹치는 새 이름으로 저장할 것(예: `product-air-purifier-real.png`,
`product-massage-chair-real.png`, `product-dehumidifier-real.png`,
`product-water-purifier-real.png`, `product-induction-real.png`,
`product-bidet-real.png`, `product-water-softener-real.png`,
`product-mattress-real.png`, `product-style-care-real.png`) — 한글 파일명은
URL-safe하지 않으니 영문으로 바꿔서 복사할 것. 원본 한글 파일명 → 신규 영문
파일명 매핑:
- 코웨이 청정기.png → product-air-purifier-real.png (공기청정기)
- 코웨이 안마의자.png → product-massage-chair-real.png (안마의자)
- 코웨이 제습기.png → product-dehumidifier-real.png (제습기)
- 코웨이 정수기.png → product-water-purifier-real.png (정수기)
- 코웨이 인덕션.png → product-induction-real.png (인덕션)
- 코웨이 비데.png → product-bidet-real.png (비데)
- 코웨이 연수기.png → product-water-softener-real.png (연수기)
- 코웨이 메트릭스.png → product-mattress-real.png (매트리스)
- 코웨이 스타일러.png → product-style-care-real.png (의류관리기)

### 2. 일회성 시딩 스크립트 작성 및 실행
`customer-home/` 안에 임시 스크립트 `seedProducts.mjs` 작성(실행 후 삭제할 것,
커밋하지 말 것):
- `dotenv/config`로 `.env.local`의 `FIREBASE_SERVICE_ACCOUNT_JSON` 로드,
  `firebase-admin`으로 초기화(기존 `server/_core/firestore.ts` 패턴 참고).
- 아래 9개 제품 각각에 대해 `products` 컬렉션에
  `.doc(id).set({...}, {merge:true})`로 직접 쓸 것(스크립트가 독립 실행이라
  서버 함수 재사용 어려우면 Firestore 문서 구조를 직접 맞춰 쓸 것 — `server/db/catalog.ts`의
  `mapDocToCatalogProduct`가 읽는 필드명과 정확히 일치시킬 것: `id`, `sceneId`,
  `name`, `category`, `model`, `image`, `specsJson`(배열), `monthlyFee`, `size`,
  `visible`(true), `sortOrder`, `createdAt`, `updatedAt`):

  | id | sceneId | name | category | model | image | specsJson | monthlyFee | size |
  |---|---|---|---|---|---|---|---|---|
  | air-purifier | living | 노블 공기청정기 | 공기청정기 | Coway Air Care · 화이트 | /manus-storage/product-air-purifier-real.png | ["360° 순환 관리","거실용 케어"] | 18900 | clamp(130px, 17vw, 260px) |
  | massage-chair | living | 리클라이닝 안마의자 | 안마의자 | Coway Relax · 그레이 | /manus-storage/product-massage-chair-real.png | ["전신 릴랙싱","무중력 리클라이닝"] | 59900 | clamp(170px, 23vw, 345px) |
  | dehumidifier | living | 프리미엄 제습기 | 제습기 | Coway Dry Care · 화이트 | /manus-storage/product-dehumidifier-real.png | ["사계절 습도 케어","컴팩트 바디"] | 14900 | clamp(105px, 13vw, 205px) |
  | water-purifier | kitchen | 아이콘 정수기 | 정수기 | Coway Icon · 화이트 | /manus-storage/product-water-purifier-real.png | ["냉·온·정수","슬림 스탠드형"] | 24900 | clamp(125px, 15vw, 235px) |
  | induction | kitchen | 프라임 인덕션 | 인덕션 | Coway Prime · 블랙 | /manus-storage/product-induction-real.png | ["빌트인 조리","간결한 터치 제어"] | 16900 | clamp(170px, 26vw, 385px) |
  | bidet | bathroom | 스마트 비데 | 비데 | Coway Care Seat · 화이트 | /manus-storage/product-bidet-real.png | ["세정·건조 케어","리모컨 조작"] | 12900 | clamp(170px, 25vw, 360px) |
  | water-softener | bathroom | 프리미엄 연수기 | 연수기 | Coway Soft Care · 화이트 | /manus-storage/product-water-softener-real.png | ["생활수 연수 관리","슬림 설치"] | 19900 | clamp(115px, 14vw, 215px) |
  | mattress | bedroom | BEREX 매트리스 | 매트리스 | Coway BEREX · 베이지 | /manus-storage/product-mattress-real.png | ["분리형 매트리스","안정적인 지지감"] | 39900 | clamp(205px, 31vw, 480px) |
  | style-care | bedroom | 의류관리기 | 의류관리기 | Coway Style Care · 실버 | /manus-storage/product-style-care-real.png | ["의류 컨디션 케어","슬림 수납형"] | 29900 | clamp(110px, 13vw, 205px) |

  `sortOrder`는 위 표 순서대로 0~8.

- 각 제품마다 `productPositions` 컬렉션에도 desktop/tablet/mobile breakpoint별
  문서를 만들 것(`server/db/catalog.ts`의 `buildCatalogMaps`가 읽는 구조:
  `{ productId, breakpoint: "desktop"|"tablet"|"mobile", leftPercent, topPercent }`,
  각 제품당 3개 문서). 값은 `client/src/components/home/types.ts`의
  `defaultProducts`(이미 오늘 밤 수정된 최신 값 기준)에서 가져올 것 — 각
  제품의 `position.left`/`position.top`(%기호 떼고 숫자만)을 desktop과 tablet에
  동일하게 쓰고, `position.mobileLeft`/`position.mobileTop`이 있으면 그 값을,
  없으면 `position.left`/`position.top`과 같은 값을 mobile에 쓸 것. (예:
  공기청정기는 desktop/tablet=36.5/59, mobile=35/63. 안마의자처럼 mobileLeft가
  없는 제품은 desktop=tablet=mobile 전부 46/58 동일값.)
- 각 제품마다 `productRentalPlans` 컬렉션에도 약정별 문서 생성: `3년`, `5년`,
  `7년`, `9년` 전부 동일하게 해당 제품의 `monthlyFee` 값으로(단순 기본값 —
  나중에 관리자가 약정별로 다르게 조정 가능).
- 스크립트 실행 후 콘솔에 처리한 제품 수와 성공 여부 출력.

### 3. 실행 및 정리
- `node seedProducts.mjs` 실행.
- 실행 후 `products.published` 격이 실제로 9개 반환하는지(스크립트 자체에서
  또는 별도로) 확인.
- **스크립트 파일(`seedProducts.mjs`) 삭제** — 일회성 시딩 도구이지 앱의 일부가
  아님. 새 이미지 파일 9개(`client/public/manus-storage/product-*-real.png`)는
  삭제하지 말고 커밋 대상에 포함시킬 것.

## 검증
- 스크립트 실행 로그에서 9개 제품 전부 성공적으로 쓰였는지 확인.
- `npx tsc --noEmit`, `npm run build` 통과(이미지 파일 추가만으로는 영향 없어야
  하지만 확인).
- `git status`로 새 이미지 9개만 추가됐고 스크립트는 삭제됐는지 확인.
- Git 상태 확인 후 커밋(푸시는 하지 말 것)

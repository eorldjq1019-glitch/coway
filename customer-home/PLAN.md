# 관리자 제품 등록/수정 화면 신규 구현

## 배경
백엔드에 이미 `products.upsert`(생성/수정), `products.delete`(삭제), `products.adminList`(전체 조회)
tRPC 프로시저가 완결된 상태로 존재하는데(`server/routers.ts:20,45~85`), 이걸 호출하는
관리자 화면이 어디에도 없다. "장면·제품 편집"(`/admin/scenes`, `AdminSceneEditor.tsx`)은
이름과 달리 씬 내 제품 "순서 재배치"와 게시 예약만 하지, 제품 자체의 이름/가격/이미지/스펙
같은 마스터 데이터를 만들거나 고치는 화면이 아니다. 이 화면을 새로 만든다.

## 재사용할 기존 것 (새로 만들지 말 것)
- `trpc.products.adminList` — 전체 제품 목록 조회 (이미 있음)
- `trpc.products.upsert` — 생성/수정 (이미 있음, 아래 입력 스키마 그대로 폼 필드로 매핑)
- `trpc.products.delete` — 삭제 (이미 있음)
- `trpc.adminAssets.upload` — 이미지 업로드 (base64 인코딩해서 전달, S3 저장 후 URL 반환,
  AI 배경제거 옵션도 있음) — 새 이미지 업로드 UI에 그대로 사용
- `AdminShell.tsx`의 기존 `admin-section` CSS 클래스/톤, `AdminSettings.tsx`나
  `AdminTagManager.tsx`의 폼 레이아웃 패턴을 그대로 따라갈 것 (새 디자인 시스템 만들지 말 것)

## `products.upsert` 입력 스키마 (그대로 폼 필드로 매핑, `server/routers.ts:22-44` 참고)
- `id` (string, 신규 생성 시 직접 입력 — 예: "air-purifier-2"), `sceneId` (아래 6개 중 선택:
  exterior/entry/living/bedroom/bathroom/kitchen), `name`, `category`, `model`,
  `manufacturerModelNumber`(선택), `powerConsumption`(선택), `powerValue`(숫자, 선택),
  `powerUnit`(W/kWh월/kWh년 선택, 선택), `installationConditions`(선택),
  `badge`(추천/베스트/없음 선택), `image`(문자열 경로 — 업로드 성공 시 자동 채움),
  `specs`(문자열 2개 고정 튜플), `description`(선택), `monthlyFee`(숫자, 필수),
  `rentalPlans`(약정기간→월요금 맵, 3년/5년/7년/9년 정도 키를 기본 제공하는 간단한 입력 UI —
  전부 선택 입력이라 비워도 됨), `placementLabel`(선택), `size`(기본값
  `clamp(130px, 17vw, 260px)` 그대로 두고 필요 시만 수정), `tags`(콤마 구분 문자열 입력 →
  배열로 변환), `visible`(토글), `sortOrder`(숫자, 기본 0),
  `positions`(desktop/tablet/mobile 각각 left/top 퍼센트 숫자 — 시각적 드래그 배치 UI는
  이번 스코프 아님, 숫자 입력만으로 충분. 과설계 금지)

## 신규 파일
- `client/src/pages/AdminProductCatalog.tsx` (+ 필요하면 `.css`)
  - 상단: 제품 목록 (adminList) 테이블/카드 — 이름, 카테고리, 씬, 월요금, 노출여부, 수정/삭제 버튼
  - 목록 위 또는 별도 패널에 "새 제품 추가" 폼 (수정 시 같은 폼에 기존 값 채워서 재사용)
  - 이미지 필드: 파일 선택 input → base64 인코딩 → `adminAssets.upload` 호출 →
    반환된 url을 `image` 필드에 자동 채움. 업로드 전에는 기존 `image` 값(문자열) 직접
    입력도 허용 (완전히 업로드에 의존하지 않게)
  - 저장 버튼 → `products.upsert.mutate(...)`, 성공 시 `utils.products.adminList.invalidate()`
    + toast
  - 삭제 버튼 → 확인 다이얼로그(간단한 `window.confirm`으로 충분, 새 컴포넌트 만들지 말 것)
    후 `products.delete.mutate(...)`

## 네비게이션 연결
- `client/src/pages/AdminShell.tsx`의 `items` 배열(12번째 줄 근처)에
  `{ href: "/admin/products", label: "제품 관리", icon: Package }` 추가 (lucide-react
  `Package` 아이콘 import 추가)
- 라우팅 설정 파일(App.tsx 또는 라우터 설정하는 곳을 찾아서) `/admin/products` 경로에
  `AdminProductCatalog` 연결 — 기존 다른 `/admin/*` 라우트 등록 방식 그대로 따라할 것

## 검증
- `npx tsc --noEmit` / `npm run build` 0 에러
- 로컬에서 실제로 관리자 로그인 없이도(또는 개발 우회로) 페이지가 렌더링되는지 최소 확인
- 기존 `products.published`/`getPublishedProducts` 등 공개 페이지 조회 로직을 건드리지
  않았는지 diff로 재확인 (이번 작업은 어디까지나 "쓰기" 화면 추가일 뿐)

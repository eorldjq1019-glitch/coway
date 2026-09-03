# AdminSceneEditor(장면·마커 드래그 편집기)를 실제 DB에 연동

## 배경 (확인된 문제)
`client/src/pages/AdminSceneEditor.tsx`(관리자 → 장면·제품 편집, `/admin/scenes`)는
마커를 드래그해서 위치를 정하는 캔버스 UI가 이미 잘 만들어져 있지만, "초안 저장"/
"게시" 버튼을 눌러도 실제로는:
- `saveStoredCatalog()`(`client/src/lib/adminCatalog.ts` 99번째 줄)가 **그 브라우저의
  `window.localStorage`에만** 제품 데이터(이름/가격/이미지/마커 위치 등)를 저장한다.
  Firestore(DB)엔 전혀 안 간다.
- `trpc.adminOps.saveSceneOrder`만 실제 DB에 쓰는데, 이건 그 장면 안 제품들의
  **노출 순서(sortOrder)**만 저장하고 제품 내용 자체는 저장 안 한다.
- 결정적으로 `client/src/hooks/useHomeProducts.ts`(14~51번째 줄)는 Firestore
  `products.published`에 데이터가 하나라도 있으면 **그것만 쓰고 localStorage
  카탈로그는 아예 무시한다.** 지금 서비스는 이미 DB에 제품이 있으므로, 이 편집기에서
  아무리 드래그해서 "게시"까지 눌러도 **고객 화면엔 아무 변화가 없다** (순서만 바뀔 뿐).

실제로 고객 화면에 반영되는 유일한 경로는 `client/src/components/admin/AdminProductForm.tsx`
(`products.upsert` tRPC 호출, Firestore 직접 반영)인데, 이쪽은 마커 위치를
숫자(Left%/Top%)로만 입력하는 방식이라 시각적 편집이 불가능하다(별도로 이미
지적됨).

## 목표
`AdminSceneEditor`의 드래그 캔버스 UX를 그대로 살리되, 저장 대상을
localStorage(`adminCatalog.ts`)에서 **진짜 Firestore(`products.upsert`/`products.adminList`/
`products.delete`)로 교체**한다. 이렇게 하면 이 도구 하나로 "정밀 설정도 가능하고 실제
DB에도 반영되는" 관리자 화면이 된다.

## 작업

### 1. 데이터 로드를 DB 기준으로 전환 (`client/src/pages/AdminSceneEditor.tsx`)
- `useState<AdminCatalog>(() => cloneCatalog(getStoredCatalog() ?? initialCatalog))`
  (31번째 줄)를 제거하고, `trpc.products.adminList.useQuery()`로 실제 DB의 전체
  제품 목록을 불러올 것. 장면 목록(`scenes`)은 DB에 없으므로 `adminCatalog.ts`의
  `sceneSeed`(41~48번째 줄, 배경 이미지·라벨 정의)는 그대로 상수로 남겨서 계속 쓸 것
  — 씬 메타데이터 자체는 편집 대상이 아니었으므로 이 부분은 안 건드림.
- `listAllAdminProducts()`가 반환하는 DB 로우 형태(`server/db/catalogTypes.ts` 190번째
  줄 근처 `DbCatalogProduct`, `positions: {desktop,tablet,mobile}` 포함)를
  `AdminSceneEditor`가 쓰는 `CatalogProduct`(`client/src/lib/adminCatalog.ts` 10~32번째
  줄) 형태로 매핑하는 작은 변환 함수를 추가할 것 (`AdminProductForm.tsx`의 62~117번째
  줄에 있는 필드 매핑을 참고해서 필드명 대응 확인 — 거의 1:1로 이름이 같음, 다른 부분만
  변환).
- 로컬 `catalog` state(`useState<AdminCatalog>`)는 "화면에 그리는 중인 편집본"으로
  계속 쓰되, 초기값과 재로드 시점만 DB 쿼리 결과로 채울 것 (매 렌더마다 덮어쓰면
  드래그 중 값이 날아가니, `trpc` 쿼리 `onSuccess`/`useEffect`로 최초 1회 또는
  쿼리 데이터가 실제로 바뀔 때만 반영).

### 2. 저장을 DB로 전환
- `saveDraft()`(115번째 줄), `publishCatalog()`(126번째 줄) 안의
  `saveStoredCatalog(...)` 호출을 제거.
- 대신 현재 씬(`products` — 47~48번째 줄에서 필터링된, 이 씬에 속한 제품들)을
  순회하며 각 제품마다 `trpc.products.upsert.useMutation()`을 호출해서 실제로
  변경된 제품만(또는 간단히 전부) 저장할 것. `products.upsert`는 `firebaseAdminProcedure`
  단건 mutation이라 벌크 엔드포인트가 없으므로, `Promise.all(products.map(p =>
  upsertMutation.mutateAsync(mapCatalogProductToUpsertInput(p))))` 식으로 순회 호출.
- `addProduct`/`duplicateProduct`/`removeProduct`도 마찬가지로 로컬 state만 바꾸는 게
  아니라 실제로 `products.upsert`(추가/복제) 또는 `products.delete`(삭제, 이미
  `server/routers/products.ts` 78~91번째 줄에 존재)를 호출하도록 연결. 다만 즉시
  저장이 아니라 "초안 저장"을 눌렀을 때 한 번에 반영해도 되는지, 아니면 각 액션
  즉시 반영해야 하는지는 기존 UX(추가/삭제 시 즉시 로컬 반영 후 "초안 저장"에서
  일괄 확정)를 유지하는 쪽으로 — 즉 로컬 state 조작은 그대로 두고, "초안
  저장"/"게시" 버튼을 누르는 시점에만 DB에 실제로 write.
- "롤백"(`rollbackCatalog`, 136번째 줄)은 `publishedCatalogRef`(마지막으로 게시한
  스냅샷)로 로컬 state를 되돌리는 기존 방식은 유지하되, 되돌린 후에도 "게시"를
  다시 눌러야 DB에 반영되는 흐름이면 충분함(과설계 금지 — 별도 DB 스냅샷 테이블
  새로 만들지 말 것).
- `getStoredCatalog`/`saveStoredCatalog`/`clearStoredCatalog`(`adminCatalog.ts`
  87~107번째 줄)는 더 이상 `AdminSceneEditor`에서 쓰지 않게 되지만, `useHomeProducts.ts`가
  DB가 비어있을 때의 폴백으로 여전히 참조하므로(50번째 줄) **삭제하지 말고 그대로
  둘 것** — DB가 비어있는 신규 배포 환경 안전망 역할은 남겨둠.

### 3. `useHomeProducts.ts` 정리
DB에 항상 데이터가 있어서 localStorage 폴백(50~51번째 줄)이 사실상 죽은
분기였던 것은 맞지만, 이번 작업 범위는 "쓰기 경로를 실제로 만드는 것"이지
폴백 제거가 아니므로 **이 파일은 건드리지 말 것** — DB가 비어있는 초기 배포
시나리오의 안전망으로 의도된 것으로 보이며, 지금 손대면 범위를 벗어남.

## 검증
- `npx tsc --noEmit`, `npx vitest run`, `npm run build` 통과
- 로컬 dev 서버로 실제 확인: (1) `/admin/scenes`에서 마커를 드래그하고 "초안 저장"
  또는 "게시"를 누른 뒤, (2) 실제 고객 화면(`/`)을 새로고침해서 그 위치에 마커가
  옮겨져 있는지, (3) 제품 추가/복제/삭제도 저장 후 고객 화면에 반영되는지 확인
- Git 상태 확인 후 커밋, **커밋 후 `git push origin main`까지 실행할 것**

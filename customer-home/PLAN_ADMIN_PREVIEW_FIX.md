# "사용자 화면 미리보기" 버튼이 실제로 초안을 보여주도록 수정

## 배경 (근본 원인)
`client/src/pages/AdminSceneEditor.tsx`의 "사용자 화면 미리보기" 버튼
(`openPreview`, `client/src/components/admin/useAdminSceneEditorState.ts`
177~180번째 줄)은 `saveStoredCatalog(catalog)`로 현재 로컬 편집 상태(아직 DB에
저장 안 한 초안 포함)를 `localStorage`에 쓰고 `/?scene=...&adminPreview=1`을
새 탭으로 연다.

문제: 고객 화면이 쓰는 `client/src/hooks/useHomeProducts.ts`(14~51번째 줄)는
`trpc.products.published`(Firestore)에 데이터가 하나라도 있으면 **무조건 그것만
쓰고 `getStoredCatalog()`(localStorage)는 아예 확인조차 안 한다** (51번째 줄
`if (!stored) return defaultProducts` 이전에 이미 15번째 줄 `if
(dbProductsQuery.data && dbProductsQuery.data.length > 0)` 분기에서 return
해버림). 서비스는 이미 DB에 제품이 있으므로, 미리보기 버튼을 눌러도 새 탭엔
**저장 안 된 로컬 편집 내용이 아니라 이미 게시된 DB 데이터**가 그대로 뜬다 —
즉 "미리보기"가 실질적으로 아무 미리보기 역할을 못 한다. (이번 세션에서 새로
생긴 문제가 아니라 원래부터 있던 버그.)

## 목표
`?adminPreview=1` 쿼리 파라미터로 열린 탭에서는 DB보다 **로컬 초안
(localStorage 카탈로그)을 우선** 사용하도록 만든다. 일반 고객이 보는 화면
(`adminPreview` 파라미터 없음)의 동작은 절대 바꾸지 않는다 — DB 우선 로직은
그대로 유지.

## 작업

### 1. `client/src/hooks/useHomeProducts.ts` 수정
`useHomeProducts` 함수가 `isAdminPreview: boolean` 인자를 받도록 시그니처를
바꾸고, 우선순위 분기를 아래처럼 재구성:
```ts
export function useHomeProducts(isAdminPreview: boolean = false) {
  const publishedOrders = trpc.adminOps.sceneOrders.useQuery({}, { staleTime: 30_000, retry: false });
  const dbProductsQuery = trpc.products.published.useQuery(undefined, { staleTime: 30_000, retry: false });
  const publishedRank = useMemo(/* 기존 그대로 */);

  const products = useMemo<Product[]>(() => {
    const storedCatalog = isAdminPreview ? getStoredCatalog() : null;

    if (storedCatalog) {
      // 기존 "stored" 분기(60~86번째 줄)의 매핑 로직을 그대로 이 자리로 옮길 것
      const ordered = storedCatalog.products
        .filter((product) => product.visible)
        .sort((a, b) => (publishedRank.get(`${a.sceneId}:${a.id}`) ?? Number.MAX_SAFE_INTEGER) - (publishedRank.get(`${b.sceneId}:${b.id}`) ?? Number.MAX_SAFE_INTEGER));
      return ordered.map((product) => (/* 기존 매핑 그대로 */));
    }

    if (dbProductsQuery.data && dbProductsQuery.data.length > 0) {
      // 기존 DB 분기(15~48번째 줄) 그대로 유지
    }

    const stored = getStoredCatalog();
    if (!stored) return defaultProducts;
    // 기존 fallback 매핑(52~86번째 줄) 그대로 유지 — DB가 비어있고
    // 미리보기 모드도 아닌 일반 배포 초기 상태를 위한 안전망이므로 손대지 말 것
    ...
  }, [dbProductsQuery.data, publishedRank, isAdminPreview]);

  return { products, publishedRank };
}
```
(중요: 매핑 로직 자체를 새로 작성하지 말고 기존 두 분기에 이미 있는 필드별
매핑 코드를 그대로 재사용/복사할 것 — 필드 목록이 정확히 일치해야 함. 세 분기가
매핑 코드를 중복해서 갖게 되는 게 마음에 걸리면 작은 공용 매퍼 함수로 뽑아도
되지만, 과설계 금지 — 굳이 새 파일 만들지 말고 같은 파일 안에 지역 함수로만
추출.)

### 2. `client/src/pages/Home.tsx` 수정
21번째 줄에서 이미 계산하는 `isAdminPreview`를 `useHomeProducts()` 호출에
전달:
```ts
const { products } = useHomeProducts(isAdminPreview);
```
(현재 23번째 줄 `const { products } = useHomeProducts();`를 이렇게 바꿀 것 —
`isAdminPreview`는 21번째 줄에서 이미 정의되어 있으므로 순서상 문제 없음.)

### 3. 일반 사용자 경로 영향 없음 확인
`adminPreview` 쿼리 파라미터가 없는 일반 고객 URL(`/`)에서는 `isAdminPreview`가
`false`이므로 첫 분기(`storedCatalog`)가 항상 스킵되고, 기존 DB 우선 → 빈 DB일
때만 localStorage 폴백 → 그마저 없으면 `defaultProducts` 순서가 **완전히
그대로** 유지되어야 한다. 이 부분이 실수로 바뀌지 않았는지 diff로 다시 확인할 것.

## 검증
- `npx tsc --noEmit`, `npx vitest run`, `npm run build` 통과
- 로컬 dev 서버에서 실제로: (1) `/admin/scenes`에서 마커를 드래그만 하고
  **저장 없이** "사용자 화면 미리보기" 클릭 → 새 탭에 방금 드래그한 위치가
  반영되는지, (2) 저장 없이 새로고침한 일반 고객 탭(`/`, adminPreview 파라미터
  없음)에는 그 미저장 변경이 전혀 안 보이는지(=DB의 기존 값 그대로) 두 가지
  다 확인
- Git 상태 확인 후 커밋, **커밋 후 `git push origin main`까지 실행할 것**

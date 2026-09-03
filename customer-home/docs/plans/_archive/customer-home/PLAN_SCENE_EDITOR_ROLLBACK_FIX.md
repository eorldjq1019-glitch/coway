# AdminSceneEditor 롤백 시 deletedProductIds 잔존 버그 수정

## 배경 (재현 시나리오)
`client/src/components/admin/useAdminSceneEditorState.ts`의 `removeProduct`
(109~115번째 줄)는 로컬 `catalog.products`에서 제품을 지우면서 그 id를
`deletedProductIds` state에 追加한다. 실제 DB 삭제는 `saveDraft`/`publishCatalog`
호출 시점에 `deletedProductIds`를 순회하며 `deleteProduct.mutateAsync({id})`를
실행하고 나서야 일어난다(122~168번째 줄).

문제: `rollbackCatalog`(170~175번째 줄)은 `publishedCatalogRef.current`(마지막
게시 스냅샷)로 `catalog` state만 되돌리고 **`deletedProductIds`는 그대로 둔다.**

재현: (1) 제품 A 삭제 → 로컬에서 사라지고 `deletedProductIds`에 A 추가됨 →
(2) "롤백" 클릭 → 로컬 catalog는 게시 스냅샷으로 복원되어 A가 다시 보임, 하지만
`deletedProductIds`엔 여전히 A가 남아있음 → (3) "초안 저장"/"게시" 클릭 →
`saveDraft`가 `deletedProductIds`의 A를 실제로 DB에서 **삭제**한 뒤, 곧이어
`catalog.products`(A가 포함된 복원본) 전체를 upsert하면서 A를 다시 **생성**함.
최종 데이터는 우연히 맞아떨어지지만(delete 후 upsert로 재생성) 불필요한 Firestore
쓰기 2회 + 감사 로그(`createAuditLog`)에 `product.delete`와 `product.upsert`가 둘 다
같은 A에 대해 남아 실제 변경 이력을 오염시킨다. 만약 두 mutation 중 하나라도
실패(네트워크 순간 오류 등)하면 A가 삭제된 채로 남는 실제 데이터 유실 가능성도
있다.

## 작업 (`client/src/components/admin/useAdminSceneEditorState.ts`)
`rollbackCatalog` 함수(170~175번째 줄)를 아래처럼 수정:
```ts
const rollbackCatalog = () => {
  if (!publishedCatalogRef.current) return;
  const restored = cloneCatalog(publishedCatalogRef.current);
  setCatalog(restored);
  setDeletedProductIds((prev) => prev.filter((id) => !restored.products.some((p) => p.id === id)));
  recordWorkflow("rollback", publishedCatalogRef.current.version);
  setSaved(false);
};
```
(스냅샷에 없는 id — 즉 게시 스냅샷 시점에도 이미 없었던 진짜 삭제 대상 — 는
`deletedProductIds`에 그대로 남겨서 다음 저장 때 정상적으로 DB에서 지워지도록
유지할 것. 복원된 스냅샷에 다시 나타난 id만 제거하는 것이 핵심.)

## 검증
- `npx tsc --noEmit`, `npx vitest run`, `npm run build` 통과
- 로컬 dev 서버에서 실제로 재현 시나리오(제품 삭제 → 롤백 → 초안 저장)를
  실행해서, 저장 후 네트워크 탭 또는 콘솔 로그로 해당 제품에 대해
  `products.delete` 호출이 발생하지 않는지 확인(더 이상 `deletedProductIds`에
  없어야 하므로)
- Git 상태 확인 후 커밋, **커밋 후 `git push origin main`까지 실행할 것**

# 찜(위시리스트) 기능 추가 — "플랜에 추가"와 분리된 가벼운 저장

## 배경
지금은 "플랜에 추가하기"만 있어서, 아직 결정은 안 했지만 나중에 다시
보고 싶은 제품을 가볍게 표시해둘 방법이 없다. 플랜과 완전히 분리된
localStorage 기반 찜 목록을 추가한다. 오늘 이미 만든
`AllProductsDialog`(전체 제품 보기)를 재사용해서 "찜만 보기" 필터로
확인할 수 있게 한다 — 새 다이얼로그를 따로 만들지 않는다.

## 작업

### 1. 새 훅 `client/src/hooks/useWishlist.ts` 생성
```ts
import { useCallback, useEffect, useState } from "react";

const STORAGE_KEY = "rental-home-wishlist";

export function useWishlist() {
  const [wishlistIds, setWishlistIds] = useState<string[]>(() => {
    try {
      const parsed = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "[]");
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(wishlistIds)); } catch { /* ignore */ }
  }, [wishlistIds]);

  const toggleWishlist = useCallback((id: string) => {
    setWishlistIds((ids) => (ids.includes(id) ? ids.filter((i) => i !== id) : [...ids, id]));
  }, []);

  return { wishlistIds, toggleWishlist };
}
```

### 2. `client/src/pages/Home.tsx` 수정
- `import { useWishlist } from "@/hooks/useWishlist";` 추가.
- `const { products } = useHomeProducts(...)` 근처에
  `const { wishlistIds, toggleWishlist } = useWishlist();` 추가.
- `<ProductDetailPanel ... />` 호출부에 props 추가:
  ```tsx
  isWishlisted={focusedProduct ? wishlistIds.includes(focusedProduct.id) : false}
  onToggleWishlist={() => focusedProduct && toggleWishlist(focusedProduct.id)}
  ```
- `<AllProductsDialog ... />` 호출부에 props 추가:
  ```tsx
  wishlistIds={wishlistIds}
  onToggleWishlist={toggleWishlist}
  ```

### 3. `client/src/components/home/ProductDetailPanel.tsx` 수정
`ProductDetailPanelProps` 인터페이스에 추가:
```ts
isWishlisted: boolean;
onToggleWishlist: () => void;
```
구조분해 목록에도 추가. `lucide-react` import 목록에 `Heart` 추가.
`.panel-head-actions` 안, 기존 `Minimize2`/`Maximize2`/`RotateCcw`/`X`
버튼들 중 `RotateCcw`(초기화) 버튼 바로 앞에 추가:
```tsx
<button type="button" onClick={(event) => { event.stopPropagation(); onToggleWishlist(); }} aria-label={isWishlisted ? "찜 해제" : "찜하기"}>
  <Heart size={15} fill={isWishlisted ? "currentColor" : "none"} />
</button>
```

### 4. `client/src/components/home/AllProductsDialog.tsx` 수정
`AllProductsDialogProps`에 추가:
```ts
wishlistIds: string[];
onToggleWishlist: (id: string) => void;
```
구조분해 목록에도 추가. `lucide-react` import에 `Heart`, `useState`를
`react`에서 import 추가.
컴포넌트 안에 필터 상태 추가: `const [wishlistOnly, setWishlistOnly] = useState(false);`
`rooms.map(...)` 바로 전에 필터 토글 버튼 추가:
```tsx
<button type="button" className={`all-products-wishlist-filter ${wishlistOnly ? "is-active" : ""}`} onClick={() => setWishlistOnly((v) => !v)}>
  <Heart size={14} fill={wishlistOnly ? "currentColor" : "none"} /> 찜만 보기
</button>
```
`products.filter((p) => p.room === room)` 부분을 `products.filter((p) =>
p.room === room && (!wishlistOnly || wishlistIds.includes(p.id)))`로
수정. 각 `.all-products-card` 버튼 안, 이미지 위에 찜 토글 버튼 추가
(카드 자체 클릭은 여전히 `onSelectProduct`로 이동, 찜 버튼은 별도
`stopPropagation`으로 분리):
```tsx
<button type="button" key={product.id} className="all-products-card" onClick={() => onSelectProduct(product)}>
  <div className="all-products-card-media">
    <img src={product.image} alt="" loading="lazy" />
    <span className="all-products-wishlist-toggle" onClick={(event) => { event.stopPropagation(); onToggleWishlist(product.id); }} role="button" aria-label={wishlistIds.includes(product.id) ? "찜 해제" : "찜하기"}>
      <Heart size={13} fill={wishlistIds.includes(product.id) ? "currentColor" : "none"} />
    </span>
  </div>
  <span>
    <small>{product.category}</small>
    <strong>{product.name}</strong>
    <em>{product.price}</em>
  </span>
</button>
```
(기존엔 `<img>`가 바로 있었는데, 찜 버튼을 겹쳐 올리기 위해
`.all-products-card-media` wrapper로 감쌌음 — `<img>` 태그는 그 안으로
옮길 것.)

### 5. CSS 추가 (`client/src/index.css`)
`.model-badge` 규칙 근처 또는 `.all-products-card` 관련 규칙 다음에 추가:
```css
.all-products-wishlist-filter { display: inline-flex; align-items: center; gap: 5px; margin-bottom: 10px; border: 1px solid rgba(133,101,79,.25); padding: 6px 10px; background: transparent; color: #896e5a; font-size: 10px; }
.all-products-wishlist-filter.is-active { border-color: #d46f3a; background: #fdece0; color: #a25a31; }
.all-products-card-media { position: relative; }
.all-products-wishlist-toggle { position: absolute; top: 4px; right: 4px; display: grid; place-items: center; width: 22px; height: 22px; border-radius: 50%; background: rgba(255,255,255,.85); color: #a25a31; cursor: pointer; }
.all-products-wishlist-toggle:hover { background: #fff; }
```

## 검증
- `npx tsc --noEmit`, `npx vitest run`, `npm run build` 통과
- 로컬 dev 서버에서: (1) 상세 패널에서 하트 버튼을 눌러 찜 토글이 되는지,
  새로고침해도 유지되는지(localStorage), (2) 전체 제품 보기에서 "찜만
  보기"를 켜면 찜한 것만 보이는지, (3) 카드 위 하트 버튼으로 찜 토글해도
  카드 클릭(제품으로 이동)은 안 일어나는지(이벤트 버블링 분리 확인), (4)
  "플랜에 추가하기"와 완전히 독립적으로 동작하는지(찜해도 플랜 개수는
  안 바뀌는지)
- Git 상태 확인 후 커밋, **커밋 후 `git push origin main`까지 실행할 것**

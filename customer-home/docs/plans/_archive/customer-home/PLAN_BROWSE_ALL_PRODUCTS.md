# 전체 상품 한눈에 보기 다이얼로그 추가

## 배경
지금은 방을 하나씩 투어해야만 제품을 발견할 수 있다. 특정 제품만 빨리
확인하고 싶은 고객을 위해, 전체 제품을 방별로 묶어서 한 화면에 보여주는
다이얼로그를 추가한다. 새 라우트/페이지를 만들지 않고 기존 다이얼로그
패턴(Radix Dialog, `.consult-dialog` 계열)을 재사용한다.

## 작업

### 1. 새 컴포넌트 `client/src/components/home/AllProductsDialog.tsx` 생성
```tsx
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Product, summaryRoomLabels } from "./types";

interface AllProductsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  products: Product[];
  onSelectProduct: (product: Product) => void;
}

export function AllProductsDialog({ open, onOpenChange, products, onSelectProduct }: AllProductsDialogProps) {
  const rooms = Array.from(new Set(products.map((p) => p.room)));
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="consult-dialog all-products-dialog">
        <DialogHeader className="consult-title">
          <p>ALL PRODUCTS</p>
          <DialogTitle>전체 제품 한눈에 보기</DialogTitle>
          <DialogDescription>원하는 제품을 선택하면 그 공간으로 바로 이동합니다.</DialogDescription>
        </DialogHeader>
        <div className="all-products-list">
          {rooms.map((room) => (
            <section key={room} className="all-products-room-group">
              <h3>{summaryRoomLabels[room] ?? room}</h3>
              <div className="all-products-grid">
                {products.filter((p) => p.room === room).map((product) => (
                  <button type="button" key={product.id} className="all-products-card" onClick={() => onSelectProduct(product)}>
                    <img src={product.image} alt="" />
                    <span>
                      <small>{product.category}</small>
                      <strong>{product.name}</strong>
                      <em>{product.price}</em>
                    </span>
                  </button>
                ))}
              </div>
            </section>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
```
(`summaryRoomLabels`가 `Product["room"]` 전체 키를 커버하는지
`./types`에서 확인 — 이미 `all/living/kitchen/bathroom/bedroom` 커버하는
것으로 보이나, `exterior`/`entry`처럼 제품이 없는 room은 애초에
`products.map(p=>p.room)`에 안 잡히므로 문제 없음.)

### 2. `client/src/pages/Home.tsx` 수정
- `import { AllProductsDialog } from "@/components/home/AllProductsDialog";` 추가.
- `useState`로 `const [allProductsOpen, setAllProductsOpen] = useState(false);` 추가.
- `.header-actions` 안, `<TextSizeControl />` 다음에 트리거 버튼 추가:
  ```tsx
  <button type="button" className="all-products-trigger" onClick={() => setAllProductsOpen(true)} aria-label="전체 제품 보기">
    <LayoutGrid size={15} />
  </button>
  ```
  (`lucide-react` import 목록에 `LayoutGrid` 추가.)
- `</HomeMinimap>` 근처 등 다이얼로그들이 렌더링되는 곳에 추가:
  ```tsx
  <AllProductsDialog
    open={allProductsOpen}
    onOpenChange={setAllProductsOpen}
    products={products}
    onSelectProduct={(product) => {
      setAllProductsOpen(false);
      const sceneIdx = scenes.findIndex((s) => s.id === product.room);
      if (sceneIdx >= 0) nav.changeScene(sceneIdx, "fade", sceneIdx >= nav.sceneIndex ? "down" : "up");
      setFocusProductId(product.id);
    }}
  />
  ```

### 3. CSS 추가 (`client/src/index.css`, `.minimap-trigger` 규칙 근처)
```css
.all-products-trigger { display: grid; place-items: center; width: 30px; height: 30px; border: 1px solid rgba(255,255,255,.28); border-radius: 50%; background: rgba(28,27,21,.16); color: #fff; backdrop-filter: blur(10px); }
.all-products-trigger:hover { background: rgba(255,255,255,.18); }
.all-products-dialog { max-width: 620px !important; }
.all-products-list { display: grid; gap: 18px; max-height: 60vh; overflow-y: auto; }
.all-products-room-group h3 { margin: 0 0 8px; font-family: "Noto Serif KR", serif; font-size: 14px; color: #493a31; }
.all-products-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 8px; }
.all-products-card { display: grid; gap: 4px; padding: 8px; border: 1px solid rgba(133,101,79,.18); background: rgba(255,250,244,.62); text-align: left; }
.all-products-card:hover { border-color: #d46f3a; background: #fffaf4; }
.all-products-card img { width: 100%; height: 84px; object-fit: contain; background: #eee7dc; }
.all-products-card small { font-size: 9px; color: #9c897b; }
.all-products-card strong { font-size: 11px; }
.all-products-card em { font-size: 10px; color: #a25a31; font-style: normal; font-weight: 700; }
@media (max-width: 700px) { .all-products-dialog { max-width: calc(100% - 24px) !important; } .all-products-grid { grid-template-columns: repeat(auto-fill, minmax(110px, 1fr)); } }
```

## 검증
- `npx tsc --noEmit`, `npx vitest run`, `npm run build` 통과
- 로컬 dev 서버에서: (1) 헤더의 전체보기 버튼을 누르면 방별로 묶인 전체
  제품 목록이 뜨는지, (2) 제품을 클릭하면 다이얼로그가 닫히고 그 방으로
  이동해서 해당 제품의 상세 패널이 열리는지, (3) 모바일 폭에서도 그리드가
  안 깨지는지
- Git 상태 확인 후 커밋, **커밋 후 `git push origin main`까지 실행할 것**

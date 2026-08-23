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
                    <img src={product.image} alt="" loading="lazy" />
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

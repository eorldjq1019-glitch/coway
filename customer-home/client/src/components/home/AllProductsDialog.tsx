import { useState } from "react";
import { Heart } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useI18n } from "@/lib/i18n/useI18n";
import { CATEGORY_KEY } from "@/lib/i18n/categoryMapping";
import { Product, summaryRoomLabels } from "./types";

interface AllProductsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  products: Product[];
  wishlistIds: string[];
  onToggleWishlist: (id: string) => void;
  onSelectProduct: (product: Product) => void;
}

export function AllProductsDialog({
  open,
  onOpenChange,
  products,
  wishlistIds,
  onToggleWishlist,
  onSelectProduct,
}: AllProductsDialogProps) {
  const { t } = useI18n();
  const [wishlistOnly, setWishlistOnly] = useState(false);
  const rooms = Array.from(new Set(products.map((p) => p.room)));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="consult-dialog all-products-dialog">
        <DialogHeader className="consult-title">
          <p>ALL PRODUCTS</p>
          <DialogTitle>{t("dialog.allProducts.title")}</DialogTitle>
          <DialogDescription>{t("dialog.allProducts.desc")}</DialogDescription>
        </DialogHeader>
        <div className="all-products-list">
          <button
            type="button"
            className={`all-products-wishlist-filter ${wishlistOnly ? "is-active" : ""}`}
            onClick={() => setWishlistOnly((v) => !v)}
          >
            <Heart size={14} fill={wishlistOnly ? "currentColor" : "none"} /> {t("dialog.allProducts.wishlistOnly")}
          </button>
          {rooms.map((room) => {
            const roomProducts = products.filter((p) => p.room === room && (!wishlistOnly || wishlistIds.includes(p.id)));
            if (roomProducts.length === 0) return null;
            return (
              <section key={room} className="all-products-room-group">
                <h3>{summaryRoomLabels[room] ?? room}</h3>
                <div className="all-products-grid">
                  {roomProducts.map((product) => (
                    <button type="button" key={product.id} className="all-products-card" onClick={() => onSelectProduct(product)}>
                      <div className="all-products-card-media">
                        <img src={product.image} alt="" loading="lazy" />
                        <span
                          className="all-products-wishlist-toggle"
                          onClick={(event) => {
                            event.stopPropagation();
                            onToggleWishlist(product.id);
                          }}
                          role="button"
                          aria-label={wishlistIds.includes(product.id) ? t("a11y.wishlist.remove") : t("a11y.wishlist.add")}
                        >
                          <Heart size={13} fill={wishlistIds.includes(product.id) ? "currentColor" : "none"} />
                        </span>
                      </div>
                      <span>
                        <small>{t(`product.category.${CATEGORY_KEY[product.category] ?? product.category}`, { defaultValue: product.category })}</small>
                        <strong>{product.name}</strong>
                        <em>{product.price}</em>
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
}

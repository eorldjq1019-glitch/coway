import React from "react";
import { ShoppingBag } from "lucide-react";
import { useI18n } from "@/lib/i18n/useI18n";
import { pickProductImage } from "@/lib/randomProductImage";
import { imageUrl } from "@/lib/productImageUrl";
import "./ShowroomBottomApplianceBar.css";

export interface ApplianceItem {
  id: string;
  name: string;
  category: string;
  icon: string;
  room: "kitchen" | "living" | "bathroom" | "bedroom";
}

export const APPLIANCE_LINEUP: ApplianceItem[] = [
  { id: "purifier", name: "정수기", category: "정수기", icon: "/products/coway_purifier.png", room: "kitchen" },
  { id: "air", name: "공기청정기", category: "공기청정기", icon: "/products/coway_air.png", room: "living" },
  { id: "bidet", name: "비데", category: "비데", icon: "/products/coway_bidet.png", room: "bathroom" },
  { id: "softener", name: "연수기", category: "연수기", icon: "/products/coway_softener.png", room: "bathroom" },
  { id: "mattress", name: "매트리스", category: "매트리스", icon: "/products/coway_mattress.png", room: "bedroom" },
  { id: "style", name: "의류청정", category: "의류관리기", icon: "/products/coway_style.png", room: "bedroom" },
  { id: "induction", name: "인덕션", category: "전기레인지", icon: "/products/coway_induction.png", room: "kitchen" },
  { id: "massage", name: "안마의자", category: "안마의자", icon: "/products/coway_massage.png", room: "living" },
];

interface ShowroomBottomApplianceBarProps {
  selectedApplianceId: string;
  onSelectAppliance: (item: ApplianceItem) => void;
  selectedCount?: number;
  onOpenCart?: () => void;
}

export function ShowroomBottomApplianceBar({
  selectedApplianceId,
  onSelectAppliance,
  selectedCount = 0,
  onOpenCart,
}: ShowroomBottomApplianceBarProps) {
  const { t } = useI18n();
  return (
    <nav className="showroom-bottom-dock-nav" aria-label={t("a11y.showroom.dockNav")}>
      {/* 1. 고정 장바구니 뱃지 버튼 */}
      {onOpenCart && (
        <button
          type="button"
          className="dock-cart-lead-btn"
          onClick={onOpenCart}
          aria-label={t("a11y.showroom.openCart")}
        >
          <div className="dock-cart-icon-wrap">
            <ShoppingBag size={18} />
            {selectedCount > 0 && <span className="dock-cart-badge">{selectedCount}</span>}
          </div>
          <span className="dock-cart-label">{t("showroom.dock.cart")}</span>
        </button>
      )}

      {/* 2. 8대 가전 가로 스크롤 아이템 바 */}
      <div className="dock-appliances-track">
        {APPLIANCE_LINEUP.map((item) => {
          const isActive = item.id === selectedApplianceId;
          const itemName = t(`showroom.dock.${item.id}`);
          const randomImg = pickProductImage(item.id, { size: "thumb" });
          const thumbSrc = randomImg ? imageUrl(randomImg.thumb) : item.icon;
          const altText = randomImg ? `${randomImg.productName} ${randomImg.colorName}` : itemName;

          return (
            <button
              key={item.id}
              type="button"
              className={`dock-item-btn ${isActive ? "active" : ""}`}
              onClick={() => onSelectAppliance(item)}
              aria-label={t("a11y.showroom.viewItem", { name: itemName })}
            >
              <div className="dock-item-thumb">
                <img
                  src={thumbSrc}
                  alt={altText}
                  width={40}
                  height={40}
                  loading="lazy"
                  style={{ aspectRatio: "1/1", objectFit: "contain" }}
                />
              </div>
              <span className="dock-item-name">{itemName}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}

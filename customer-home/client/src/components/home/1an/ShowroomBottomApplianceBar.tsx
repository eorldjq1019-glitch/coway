import React from "react";
import { ShoppingBag } from "lucide-react";
import { useI18n } from "@/lib/i18n/useI18n";
import { pickProductImage } from "@/lib/randomProductImage";
import { imageUrl } from "@/lib/productImageUrl";
import type { ApplianceItem } from "@shared/floorplanPins";
import {
  APPLIANCE_LINEUP,
  getPinIndexMap,
} from "@shared/floorplanPins";
import { getUniformScale } from "@shared/productImageBBox";
import "./ShowroomBottomApplianceBar.css";

export { APPLIANCE_LINEUP };
export type { ApplianceItem };

interface ShowroomBottomApplianceBarProps {
  selectedApplianceId: string;
  onSelectAppliance: (item: ApplianceItem) => void;
  selectedCount?: number;
  onOpenCart?: () => void;
  housingTypeId?: string;
  linkedApplianceId?: string | null;
  onScrollToFooter?: () => void;
}

export function ShowroomBottomApplianceBar({
  selectedApplianceId,
  onSelectAppliance,
  selectedCount = 0,
  onOpenCart,
  housingTypeId = "apt84",
  linkedApplianceId,
  onScrollToFooter,
}: ShowroomBottomApplianceBarProps) {
  const { t } = useI18n();
  const pinIndexMap = getPinIndexMap(housingTypeId);
  const sortedLineup = React.useMemo(() => {
    return [...APPLIANCE_LINEUP].sort((a, b) => {
      const pinA = pinIndexMap.get(a.id);
      const pinB = pinIndexMap.get(b.id);
      if (pinA !== undefined && pinB !== undefined) return pinA - pinB;
      if (pinA !== undefined) return -1;
      if (pinB !== undefined) return 1;
      return 0;
    });
  }, [pinIndexMap]);

  return (
    <div className="showroom-bottom-dock-wrapper">
      <div className="showroom-footer-handle">
        <button
          type="button"
          className="showroom-footer-handle-btn"
          onClick={onScrollToFooter}
          aria-label={t("showroom.footerHandle")}
        >
          {t("showroom.footerHandle")}
        </button>
      </div>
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
        {sortedLineup.map((item: ApplianceItem) => {
          const isActive = item.id === selectedApplianceId;
          const isLinked = item.id === linkedApplianceId;
          const pinNumber = pinIndexMap.get(item.id);
          const itemName = t(`showroom.dock.${item.id}`);
          const randomImg = pickProductImage(item.id, { size: "thumb" });
          const thumbSrc = randomImg ? imageUrl(randomImg.thumb) : item.icon;
          const altText = randomImg ? `${randomImg.productName} ${randomImg.colorName}` : itemName;
          const uniform = getUniformScale(randomImg?.thumb || thumbSrc, 32, item.id);

          return (
            <button
              key={item.id}
              type="button"
              className={`dock-item-btn ${isActive ? "active" : ""} ${isLinked ? "is-linked" : ""}`}
              onClick={() => onSelectAppliance(item)}
              aria-label={t("a11y.showroom.viewItem", { name: itemName })}
            >
              {pinNumber !== undefined && (
                <span className="dock-item-badge" aria-hidden="true">
                  {pinNumber}
                </span>
              )}
              <div className="dock-item-thumb">
                <img
                  src={thumbSrc}
                  alt={altText}
                  loading="lazy"
                  style={uniform.style}
                />
              </div>
              <span className="dock-item-name">{itemName}</span>
            </button>
          );
        })}
      </div>
    </nav>
    </div>
  );
}

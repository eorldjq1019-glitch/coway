import React from "react";
import { SizeCompareOverlay } from "./SizeCompareOverlay";

interface KitchenSpaceScaleWidgetProps {
  product?: any;
  productName?: string;
  widthCm?: number;
}

export function KitchenSpaceScaleWidget({
  product,
  productName,
  widthCm = 18,
}: KitchenSpaceScaleWidgetProps) {
  const targetProduct = product || {
    id: "p-icon",
    name: productName || "아이콘 정수기",
    image: "/products/coway_purifier.png",
    dimensions: {
      widthMm: (widthCm || 18) * 10,
      depthMm: 340,
      heightMm: 385,
    },
  };

  return <SizeCompareOverlay product={targetProduct} />;
}
export default KitchenSpaceScaleWidget;

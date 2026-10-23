import React, { useState } from "react";
import { galleryImages } from "../storePageLogic";
import { STORE_TEXT } from "../storeTexts";

interface ProductGalleryProps {
  product: any;
  selectedVariantId?: string;
}

export function ProductGallery({ product, selectedVariantId }: ProductGalleryProps) {
  const images = galleryImages(product);
  const [activeIdx, setActiveIdx] = useState(0);

  const mainImage = images[activeIdx] || images[0] || "";

  return (
    <div className="flex flex-col gap-3">
      <div className="relative aspect-square w-full rounded-xl overflow-hidden border border-border bg-muted/20 flex items-center justify-center">
        {mainImage ? (
          <img
            src={mainImage}
            alt={product.name}
            className="w-full h-full object-cover"
          />
        ) : (
          <span className="text-sm text-muted-foreground">{STORE_TEXT.brandName}</span>
        )}
      </div>

      {images.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">
          {images.map((img, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setActiveIdx(idx)}
              className={`w-16 h-16 rounded-lg overflow-hidden border-2 transition-all shrink-0 ${
                idx === activeIdx ? "border-primary" : "border-border/60 opacity-70 hover:opacity-100"
              }`}
              aria-label={STORE_TEXT.thumbnailAriaLabel(idx + 1)}
            >
              <img src={img} alt="" className="w-full h-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default ProductGallery;

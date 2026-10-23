import React, { useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { STORE_TEXT } from "../storeTexts";

export interface ProductDetailImagesProps {
  detailImages?: string[];
  detailImagesMobile?: string[];
  detailsHtml?: string | null;
  productName?: string;
}

export function ProductDetailImages({
  detailImages = [],
  detailImagesMobile = [],
  detailsHtml,
  productName,
}: ProductDetailImagesProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  const pcList = Array.isArray(detailImages) ? detailImages : [];
  const mobileRaw = Array.isArray(detailImagesMobile) ? detailImagesMobile : [];
  const mobileList = mobileRaw.length > 0 ? mobileRaw : pcList;
  const desktopList = pcList.length > 0 ? pcList : mobileList;

  const hasImages = desktopList.length > 0 || mobileList.length > 0;
  const hasContent = hasImages || Boolean(detailsHtml);

  return (
    <div>
      <div
        className={`relative overflow-hidden transition-all duration-300 ${
          !isExpanded ? "max-h-[1200px]" : "max-h-none"
        }`}
      >
        {hasImages ? (
          <>
            <div className="flex flex-col items-center md:hidden" data-testid="detail-images-mobile">
              {mobileList.map((src: string, idx: number) => (
                <img
                  key={idx}
                  src={src}
                  alt={STORE_TEXT.detailImageAlt(productName, idx + 1)}
                  loading="lazy"
                  className="w-full max-w-3xl object-contain"
                />
              ))}
            </div>
            <div className="hidden md:flex flex-col items-center" data-testid="detail-images-desktop">
              {desktopList.map((src: string, idx: number) => (
                <img
                  key={idx}
                  src={src}
                  alt={STORE_TEXT.detailImageAlt(productName, idx + 1)}
                  loading="lazy"
                  className="w-full max-w-3xl object-contain"
                />
              ))}
            </div>
          </>
        ) : detailsHtml ? (
          <div dangerouslySetInnerHTML={{ __html: detailsHtml }} />
        ) : (
          <p className="text-sm text-muted-foreground py-8 text-center">{STORE_TEXT.emptyDetailInfo}</p>
        )}

        {hasContent && !isExpanded && (
          <div
            className="absolute inset-x-0 bottom-0 h-40 flex items-end justify-center pb-4"
            style={{ background: ["linear", "-gradient(to top, hsl(var(--background)), transparent)"].join("") }}
          >
            <button
              type="button"
              onClick={() => setIsExpanded(true)}
              className="flex items-center gap-1.5 px-6 py-2.5 rounded-full bg-primary text-primary-foreground text-sm font-semibold shadow-md hover:bg-primary/90 transition-all min-h-[44px]"
            >
              <span>{STORE_TEXT.expandDetail}</span>
              <ChevronDown className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {hasContent && isExpanded && (
        <div className="flex justify-center pt-6">
          <button
            type="button"
            onClick={() => setIsExpanded(false)}
            className="flex items-center gap-1.5 px-6 py-2.5 rounded-full border border-border bg-card text-foreground text-sm font-semibold hover:bg-muted/40 transition-all min-h-[44px]"
          >
            <span>{STORE_TEXT.foldDetail}</span>
            <ChevronUp className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}

export default ProductDetailImages;

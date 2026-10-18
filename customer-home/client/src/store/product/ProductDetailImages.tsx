import React, { useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { STORE_TEXT } from "../storeTexts";

export interface ProductDetailImagesProps {
  detailImages?: string[];
  detailImagesMobile?: string[];
  detailsHtml?: string | null;
}

export function ProductDetailImages({
  detailImages = [],
  detailImagesMobile = [],
  detailsHtml,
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
                <img key={idx} src={src} alt="" loading="lazy" className="w-full max-w-3xl object-contain" />
              ))}
            </div>
            <div className="hidden md:flex flex-col items-center" data-testid="detail-images-desktop">
              {desktopList.map((src: string, idx: number) => (
                <img key={idx} src={src} alt="" loading="lazy" className="w-full max-w-3xl object-contain" />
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
              className="flex items-center gap-1 px-6 py-2.5 rounded-full bg-background border border-border shadow-md text-xs font-semibold text-foreground hover:border-primary min-h-[44px]"
            >
              <span>{STORE_TEXT.expandDetail}</span>
              <ChevronDown className="w-4 h-4" />
            </button>
          </div>
        )}

      </div>

      {hasContent && isExpanded && (
        <div className="flex justify-center mt-6">
          <button
            type="button"
            onClick={() => setIsExpanded(false)}
            className="flex items-center gap-1 px-6 py-2.5 rounded-full bg-background border border-border shadow-sm text-xs font-semibold text-foreground hover:border-primary min-h-[44px]"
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

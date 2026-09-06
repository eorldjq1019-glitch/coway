import React, { useCallback } from "react";
import { getProductImageFallbackUrl } from "@shared/productImageFallback";

export function useProductImageFallback() {
  const getProductImageOnError = useCallback(
    (categoryOrId?: string, fallbackUrl?: string) => {
      return (e: React.SyntheticEvent<HTMLImageElement, Event>) => {
        const img = e.currentTarget;
        if (img.getAttribute("data-fallback-applied")) return;
        img.setAttribute("data-fallback-applied", "true");
        const fallback =
          getProductImageFallbackUrl(categoryOrId) ||
          fallbackUrl ||
          "/products/coway_purifier.png";
        img.src = fallback;
      };
    },
    []
  );

  return {
    getProductImageOnError,
    onError: getProductImageOnError,
  };
}

export default useProductImageFallback;

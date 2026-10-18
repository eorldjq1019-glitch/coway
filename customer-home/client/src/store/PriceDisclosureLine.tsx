import React from "react";
import {
  type PriceDisclosure,
  getPriceDisclosure,
  formatDisclosure,
} from "@shared/priceDisclosure";

export interface PriceDisclosureLineProps {
  disclosure?: PriceDisclosure | null;
  priceTable?: any | null;
  fallbackAsOf?: string | number | Date | null;
  compact?: boolean;
  className?: string;
  as?: "p" | "span" | "div";
}

export function PriceDisclosureLine({
  disclosure,
  priceTable,
  fallbackAsOf,
  compact = false,
  className,
  as = "p",
}: PriceDisclosureLineProps) {
  const resolved =
    disclosure ??
    (priceTable ? getPriceDisclosure(priceTable, { fallbackAsOf }) : null);

  if (!resolved || typeof resolved.monthlyFee !== "number" || resolved.monthlyFee <= 0) {
    return null;
  }

  const text = formatDisclosure(resolved, { compact });
  const Component = as;

  return (
    <Component
      className={className ?? "text-[11px] text-muted-foreground font-medium truncate"}
    >
      {text}
    </Component>
  );
}

export default PriceDisclosureLine;

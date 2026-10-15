import React from "react";
import { FileText } from "lucide-react";
import { STORE_TEXT } from "../storeTexts";

export interface ProductManualItem {
  title?: string | null;
  url: string;
}

interface ProductManualsProps {
  manuals?: ProductManualItem[] | null;
}

export function ProductManuals({ manuals }: ProductManualsProps) {
  if (!manuals || manuals.length === 0) return null;

  const validList = manuals.filter((m) => m && typeof m.url === "string" && m.url.startsWith("https://"));
  if (validList.length === 0) return null;

  return (
    <section className="py-6 border-t border-border" aria-label={STORE_TEXT.manualsTitle}>
      <h3 className="text-base font-bold text-foreground mb-3">{STORE_TEXT.manualsTitle}</h3>
      <div className="flex flex-col gap-2">
        {validList.map((m, idx) => {
          const displayTitle = m.title && m.title.trim().length > 0 ? m.title.trim() : STORE_TEXT.manualDefault;
          return (
            <a
              key={`${m.url}-${idx}`}
              href={m.url}
              target="_blank"
              rel="noopener nofollow"
              className="flex items-center gap-2.5 p-3 rounded-lg border border-border bg-card hover:bg-muted/40 transition-colors text-xs font-medium text-foreground group min-h-[44px]"
            >
              <FileText className="w-4 h-4 text-muted-foreground group-hover:text-primary shrink-0" />
              <span className="truncate">{displayTitle}</span>
            </a>
          );
        })}
      </div>
    </section>
  );
}

export default ProductManuals;

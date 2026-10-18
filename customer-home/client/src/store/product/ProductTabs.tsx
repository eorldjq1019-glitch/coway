import React, { useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { productTabs, specRows } from "../storePageLogic";
import { STORE_TEXT } from "../storeTexts";
import { formatFee } from "../storePrice";
import { formatAsOfDate } from "@shared/priceDisclosure";
import type { GlobalPricingRules } from "@shared/pricing";
import { CardDiscountTable } from "./CardDiscountTable";

interface ProductTabsProps {
  product: any;
  rules?: GlobalPricingRules | null;
}

export function ProductTabs({ product, rules }: ProductTabsProps) {
  const tabs = productTabs(product, rules);
  const [activeTab, setActiveTab] = useState<string>(tabs[0]?.id || "detail");
  const [isExpanded, setIsExpanded] = useState(false);

  if (tabs.length === 0) return null;

  const detailImages = product?.detailImages || [];
  const specs = specRows(product);
  const priceCells = product?.priceTable?.cells || {};
  const cards = rules?.cards || [];

  return (
    <div className="mt-12 pt-8 border-t border-border">
      {/* 탭 네비게이션 */}
      <div className="flex border-b border-border mb-8 overflow-x-auto scrollbar-none sticky top-16 bg-background z-20">
        {tabs.map((tab) => (
          <a
            key={tab.id}
            href={`#${tab.id}`}
            onClick={(e) => {
              e.preventDefault();
              setActiveTab(tab.id);
              const el = document.getElementById(tab.id);
              if (el) el.scrollIntoView({ behavior: "smooth" });
            }}
            className={`px-6 py-3 text-sm font-semibold border-b-2 whitespace-nowrap transition-colors min-h-[44px] flex items-center justify-center ${
              activeTab === tab.id
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            {tab.label}
          </a>
        ))}
      </div>

      {/* 탭 본문 섹션들 */}
      <div className="space-y-16">
        {/* 상세 설명 */}
        {tabs.some((t) => t.id === "detail") && (
          <section id="detail" className="scroll-mt-32">
            <h3 className="text-lg font-bold text-foreground mb-4">{STORE_TEXT.tabDetail}</h3>
            <div
              className={`relative overflow-hidden transition-all duration-300 ${
                !isExpanded ? "max-h-[1200px]" : "max-h-none"
              }`}
            >
              {detailImages.length > 0 ? (
                <div className="flex flex-col items-center">
                  {detailImages.map((src: string, idx: number) => (
                    <img key={idx} src={src} alt="" loading="lazy" className="w-full max-w-3xl object-contain" />
                  ))}
                </div>
              ) : product?.detailsHtml ? (
                <div dangerouslySetInnerHTML={{ __html: product.detailsHtml }} />
              ) : (
                <p className="text-sm text-muted-foreground py-8 text-center">{STORE_TEXT.emptyDetailInfo}</p>
              )}

              {!isExpanded && (
                <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-background to-transparent flex items-end justify-center pb-4">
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

            {isExpanded && (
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
          </section>
        )}

        {/* 제품 사양 */}
        {tabs.some((t) => t.id === "spec") && (
          <section id="spec" className="scroll-mt-32">
            <h3 className="text-lg font-bold text-foreground mb-4">{STORE_TEXT.tabSpec}</h3>
            {specs.length > 0 ? (
              <div className="border border-border rounded-lg overflow-hidden">
                <table className="w-full text-xs text-left border-collapse">
                  <tbody>
                    {specs.map((row, idx) => (
                      <tr key={`${row.label}-${idx}`} className={idx % 2 === 0 ? "bg-muted/20" : "bg-card"}>
                        <th className="py-2.5 px-4 font-semibold text-muted-foreground w-1/3 border-b border-border/40">
                          {row.label}
                        </th>
                        <td className="py-2.5 px-4 text-foreground border-b border-border/40">
                          {row.value}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground py-8 text-center">{STORE_TEXT.emptySpecInfo}</p>
            )}
          </section>
        )}

        {/* 가격표 */}
        {tabs.some((t) => t.id === "price") && (() => {
          const priceAsOf = formatAsOfDate(product?.priceTable?.updatedAt ?? product?.updatedAt);
          return (
            <section id="price" className="scroll-mt-32">
              <h3 className="text-lg font-bold text-foreground mb-4">{STORE_TEXT.tabPrice}</h3>
              <div className="border border-border rounded-lg overflow-x-auto">
                <table className="w-full text-xs text-center border-collapse min-w-[320px]">
                  <thead>
                    <tr className="bg-muted/40 border-b border-border text-muted-foreground">
                      <th className="py-2.5 px-3 font-semibold">{STORE_TEXT.selectTerm}</th>
                      <th className="py-2.5 px-3 font-semibold">{STORE_TEXT.selectCare}</th>
                      <th className="py-2.5 px-3 font-semibold">{STORE_TEXT.perMonth}</th>
                      <th className="py-2.5 px-3 font-semibold">{STORE_TEXT.dutyTotalLabel}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.entries(priceCells).map(([key, cell]: [string, any], idx) => {
                      const parts = key.split(":");
                      const termMonths = Number(parts[1]) || 0;
                      const termStr = parts[1] ? STORE_TEXT.termMonths(termMonths) : "";
                      const careStr = parts[2] === "visit" ? STORE_TEXT.careTypeVisit : STORE_TEXT.careTypeSelf;
                      const fee = formatFee(cell?.monthlyFee);
                      let total = cell?.monthlyFee && termMonths > 0 ? cell.monthlyFee * termMonths : 0;
                      if (cell?.promoFee && cell?.promoMonths && cell.promoMonths > 0) {
                        const pm = Math.min(cell.promoMonths, termMonths);
                        total = cell.promoFee * pm + cell.monthlyFee * (termMonths - pm);
                      }
                      const totalFormatted = formatFee(total);
                      return (
                        <tr key={key} className={idx % 2 === 0 ? "bg-card" : "bg-muted/10"}>
                          <td className="py-2.5 px-3 border-b border-border/40">{termStr}</td>
                          <td className="py-2.5 px-3 border-b border-border/40">{careStr}</td>
                          <td className="py-2.5 px-3 border-b border-border/40 font-bold text-foreground">{fee ? `${fee}${STORE_TEXT.won}` : "-"}</td>
                          <td className="py-2.5 px-3 border-b border-border/40 font-medium text-muted-foreground">{totalFormatted ? `${totalFormatted}${STORE_TEXT.won}` : "-"}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {priceAsOf && (
                <p className="text-[11px] text-muted-foreground mt-2 text-right">
                  가격 기준 {priceAsOf}
                </p>
              )}
            </section>
          );
        })()}

        {/* 제휴카드 혜택 */}
        {tabs.some((t) => t.id === "card") && (
          <section id="card" className="scroll-mt-32">
            <h3 className="text-lg font-bold text-foreground mb-4">{STORE_TEXT.cardTableTitle}</h3>
            <CardDiscountTable cards={cards} collapsible={true} defaultExpanded={false} />
          </section>
        )}
      </div>
    </div>
  );
}

export default ProductTabs;

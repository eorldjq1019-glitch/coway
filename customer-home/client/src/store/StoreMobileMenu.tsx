import React, { useState } from "react";
import { Link } from "wouter";
import { X, ChevronDown, ChevronRight, Phone } from "lucide-react";
import { useStoreUi } from "./StoreUiContext";
import { STORE_TEXT } from "./storeTexts";
import { trpc } from "@/lib/trpc";
import brandAssets from "@shared/brandAssets.json";

export function StoreMobileMenu() {
  const { isMobileMenuOpen, closeMobileMenu, openConsult } = useStoreUi();
  const [expandedCat, setExpandedCat] = useState<string | null>(null);

  const configsQuery = trpc.systemConfigs.public.useQuery(undefined, { staleTime: 300000 });
  const configs = configsQuery.data || [];
  const contact = (configs.find((c: any) => c.key === "contact")?.valueJson || {}) as any;
  const businessInfo = (configs.find((c: any) => c.key === "business_info")?.valueJson || {}) as any;
  const phone = contact?.phone || businessInfo?.csPhone || "";

  const categoriesQuery = trpc.store.categories.useQuery(undefined, { staleTime: 60000 });
  const categories = categoriesQuery.data || [];

  if (!isMobileMenuOpen) return null;

  const toggleCategory = (slug: string) => {
    setExpandedCat((prev) => (prev === slug ? null : slug));
  };

  return (
    <div className="fixed inset-0 z-50 flex md:hidden" role="dialog" aria-modal="true">
      {/* 백드롭 */}
      <div
        className="fixed inset-0 bg-black/50 transition-opacity"
        onClick={closeMobileMenu}
        aria-hidden="true"
      />

      {/* 서랍 본체 */}
      <div className="relative w-[min(320px,86vw)] h-full bg-background border-r border-border flex flex-col z-10 shadow-[0_4px_16px_rgba(0,0,0,0.12)]">
        {/* 헤더 */}
        <div className="h-14 px-4 flex items-center justify-between border-b border-border">
          <div className="flex items-center gap-2">
            <img
              src={brandAssets.cowayLogoCircle48 || brandAssets.cowayLogoCircle}
              alt={STORE_TEXT.brandName}
              className="w-6 h-6 object-contain"
            />
            <span className="font-bold text-base text-foreground">{STORE_TEXT.brandName}</span>
          </div>
          <button
            type="button"
            onClick={closeMobileMenu}
            className="w-11 h-11 flex items-center justify-center text-foreground"
            aria-label={STORE_TEXT.close}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 메인 메뉴 (카테고리 아코디언) */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-2">
          <div className="text-xs font-semibold text-muted-foreground px-2 pb-1">
            {STORE_TEXT.categoryProduct}
          </div>
          {categories.map((cat: any) => {
            const isExpanded = expandedCat === cat.slug;
            const hasChildren = cat.children && cat.children.length > 0;

            return (
              <div key={cat.id || cat.slug} className="border-b border-border/40 pb-1">
                <div className="flex items-center justify-between">
                  <Link
                    href={`/c/${cat.slug}`}
                    onClick={closeMobileMenu}
                    className="flex-1 py-2 px-2 text-sm font-medium text-foreground hover:text-[#c2410c]"
                  >
                    {cat.name}
                  </Link>
                  {hasChildren && (
                    <button
                      type="button"
                      onClick={() => toggleCategory(cat.slug)}
                      className="w-11 h-11 flex items-center justify-center text-muted-foreground"
                      aria-expanded={isExpanded}
                    >
                      {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                    </button>
                  )}
                </div>

                {hasChildren && isExpanded && (
                  <div className="pl-4 pr-2 py-1 space-y-1 bg-muted/30 rounded-md my-1">
                    <Link
                      href={`/c/${cat.slug}`}
                      onClick={closeMobileMenu}
                      className="block py-2 text-xs font-semibold text-foreground"
                    >
                      {STORE_TEXT.viewAll}
                    </Link>
                    {cat.children.map((sub: any) => (
                      <Link
                        key={sub.id || sub.slug}
                        href={`/c/${sub.slug}`}
                        onClick={closeMobileMenu}
                        className="block py-2 text-xs text-muted-foreground hover:text-foreground"
                      >
                        {sub.name}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            );
          })}

          <div className="pt-4 space-y-2">
            <Link
              href="/benefits"
              onClick={closeMobileMenu}
              className="block py-2.5 px-2 text-sm font-medium text-foreground hover:bg-accent rounded-lg"
            >
              {STORE_TEXT.navBenefits}
            </Link>
            <Link
              href="/reviews"
              onClick={closeMobileMenu}
              className="block py-2.5 px-2 text-sm font-medium text-foreground hover:bg-accent rounded-lg"
            >
              {STORE_TEXT.navReviews}
            </Link>
          </div>
        </div>

        {/* 서랍 하단 전화 / 상담 신청 버튼 */}
        <div className="p-4 border-t border-border mt-auto">
          {phone ? (
            <a
              href={`tel:${phone.replace(/[^0-9]/g, "")}`}
              className="w-full h-11 rounded-lg bg-[#c2410c] text-white text-sm font-semibold flex items-center justify-center gap-2"
            >
              <Phone className="w-4 h-4" />
              <span>{phone}</span>
            </a>
          ) : (
            <button
              type="button"
              onClick={() => {
                closeMobileMenu();
                openConsult({ intent: "consult" });
              }}
              className="w-full h-11 rounded-lg bg-primary text-primary-foreground text-sm font-semibold flex items-center justify-center"
            >
              {STORE_TEXT.consultApply}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

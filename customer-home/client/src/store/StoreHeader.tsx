import React, { useState } from "react";
import { Link, useLocation } from "wouter";
import { Menu, Search, ShoppingBag, Phone, ChevronDown } from "lucide-react";
import { useStoreUi } from "./StoreUiContext";
import { STORE_TEXT } from "./storeTexts";
import { trpc } from "@/lib/trpc";
import brandAssets from "@shared/brandAssets.json";

export function StoreHeader() {
  const [, setLocation] = useLocation();
  const { openCart, cartCount, openMobileMenu } = useStoreUi();
  const [searchQuery, setSearchQuery] = useState("");
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [activeDropdown, setActiveDropdown] = useState<string | null>(null);

  const configsQuery = trpc.systemConfigs.public.useQuery(undefined, { staleTime: 300000 });
  const configs = configsQuery.data || [];
  const contact = (configs.find((c: any) => c.key === "contact")?.valueJson || {}) as any;
  const businessInfo = (configs.find((c: any) => c.key === "business_info")?.valueJson || {}) as any;
  const phone = contact?.phone || businessInfo?.csPhone || "";

  const categoriesQuery = trpc.store.categories.useQuery(undefined, { staleTime: 60000 });
  const publishedProducts = trpc.products.published.useQuery(undefined, {
    enabled: categoriesQuery.isError,
    staleTime: 60000,
  });

  const categories = categoriesQuery.data || [];
  const fallbackCategories = publishedProducts.data
    ? Array.from(new Set(publishedProducts.data.map((p: any) => p.category).filter(Boolean))).map((cat) => ({ id: String(cat), name: String(cat), slug: String(cat), children: [] }))
    : [];

  const mainCategories = categories.length > 0 ? categories : fallbackCategories;

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (q.length >= 2) {
      setLocation(`/search?q=${encodeURIComponent(q)}`);
      setMobileSearchOpen(false);
    }
  };

  return (
    <header className="sticky top-0 z-40 w-full bg-background border-b border-border">
      {/* 1단 헤더 */}
      <div className="max-w-[1200px] mx-auto px-4 h-14 md:h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={openMobileMenu}
            className="md:hidden w-11 h-11 flex items-center justify-center text-foreground"
            aria-label={STORE_TEXT.openMenu}
          >
            <Menu className="w-6 h-6" />
          </button>
          <Link href="/" className="flex items-center gap-2">
            <img
              src={brandAssets.cowayLogoCircle48 || brandAssets.cowayLogoCircle}
              alt={STORE_TEXT.brandName}
              className="w-7 h-7 object-contain"
            />
            <span className="font-bold text-lg text-foreground tracking-tight">{STORE_TEXT.brandName}</span>
          </Link>
        </div>

        {/* PC 검색창 */}
        <form onSubmit={handleSearchSubmit} className="hidden md:flex flex-1 max-w-md mx-6">
          <div className="flex items-center w-full h-10 rounded-lg border border-border bg-background focus-within:ring-2 focus-within:ring-[#d46f3a]">
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={STORE_TEXT.searchPlaceholder}
              className="flex-1 h-full pl-4 bg-transparent text-sm text-foreground focus:outline-none"
            />
            <button
              type="submit"
              className="h-10 w-10 shrink-0 flex items-center justify-center text-muted-foreground hover:text-foreground"
              aria-label={STORE_TEXT.search}
            >
              <Search className="w-4 h-4" />
            </button>
          </div>
        </form>

        {/* 우측 전화 및 장바구니 */}
        <div className="flex items-center gap-1 md:gap-3">
          {phone && (
            <a
              href={`tel:${phone.replace(/[^0-9]/g, "")}`}
              className="hidden md:flex items-center gap-1.5 px-3 py-2 text-sm font-semibold text-foreground hover:text-[#c2410c]"
              aria-label={STORE_TEXT.callConsult}
            >
              <Phone className="w-4 h-4 text-[#c2410c]" />
              <span>{phone}</span>
            </a>
          )}
          <button
            type="button"
            onClick={() => setMobileSearchOpen(!mobileSearchOpen)}
            className="md:hidden w-11 h-11 flex items-center justify-center text-foreground"
            aria-label={STORE_TEXT.search}
          >
            <Search className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={openCart}
            className="w-11 h-11 flex items-center justify-center text-foreground relative"
            aria-label={STORE_TEXT.cart}
          >
            <ShoppingBag className="w-5 h-5" />
            {cartCount > 0 && (
              <span className="absolute top-2 right-2 min-w-[18px] h-[18px] px-1 bg-[#c2410c] text-white text-[11px] font-bold rounded-full flex items-center justify-center">
                {cartCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* 모바일 검색창 토글 */}
      {mobileSearchOpen && (
        <div className="md:hidden px-4 pb-3">
          <form onSubmit={handleSearchSubmit}>
            <div className="flex items-center w-full h-11 rounded-lg border border-border bg-background focus-within:ring-2 focus-within:ring-[#d46f3a]">
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={STORE_TEXT.searchPlaceholder}
                autoFocus
                className="flex-1 h-full pl-4 bg-transparent text-sm text-foreground focus:outline-none"
              />
              <button
                type="submit"
                className="h-11 w-11 shrink-0 flex items-center justify-center text-muted-foreground"
                aria-label={STORE_TEXT.search}
              >
                <Search className="w-4 h-4" />
              </button>
            </div>
          </form>
        </div>
      )}

      {/* 2단 카테고리 메뉴 (PC 전용) */}
      <nav className="hidden md:block border-t border-border/60 bg-background text-sm font-medium">
        <div className="max-w-[1200px] mx-auto px-4 h-12 flex items-center gap-8 relative">
          {mainCategories.map((cat: any) => (
            <div
              key={cat.id || cat.slug}
              className="relative py-3 group"
              onMouseEnter={() => setActiveDropdown(cat.slug)}
              onMouseLeave={() => setActiveDropdown(null)}
            >
              <Link
                href={`/c/${cat.slug}`}
                className="flex items-center gap-1 text-foreground hover:text-[#c2410c] py-1"
              >
                <span>{cat.name}</span>
                {cat.children && cat.children.length > 0 && <ChevronDown className="w-3.5 h-3.5 opacity-60" />}
              </Link>
              {cat.children && cat.children.length > 0 && activeDropdown === cat.slug && (
                <div className="absolute top-full left-0 min-w-[160px] bg-background border border-border rounded-lg py-2 z-50 shadow-[0_4px_16px_rgba(0,0,0,0.12)]">
                  <Link
                    href={`/c/${cat.slug}`}
                    className="block px-4 py-2 text-xs font-semibold text-foreground hover:bg-accent"
                  >
                    {STORE_TEXT.viewAll}
                  </Link>
                  {cat.children.map((sub: any) => (
                    <Link
                      key={sub.id || sub.slug}
                      href={`/c/${sub.slug}`}
                      className="block px-4 py-2 text-xs text-muted-foreground hover:text-foreground hover:bg-accent"
                    >
                      {sub.name}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          ))}
          <div className="ml-auto flex items-center gap-6">
            <Link href="/benefits" className="text-muted-foreground hover:text-foreground">
              {STORE_TEXT.navBenefits}
            </Link>
            <Link href="/reviews" className="text-muted-foreground hover:text-foreground">
              {STORE_TEXT.navReviews}
            </Link>
          </div>
        </div>
      </nav>
    </header>
  );
}

import React from "react";
import { Link } from "wouter";
import { Menu, Search, Home, MessageSquare, ShoppingCart } from "lucide-react";
import { useStoreUi } from "./StoreUiContext";
import { STORE_TEXT } from "./storeTexts";

export function StoreBottomBar() {
  const { openMobileMenu, openConsult, openCart, cartCount } = useStoreUi();

  return (
    <nav
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-background border-t border-border pb-[env(safe-area-inset-bottom)]"
      aria-label={STORE_TEXT.menu}
    >
      <div className="h-16 flex items-center justify-around px-2 relative">
        {/* 1. 메뉴 */}
        <button
          type="button"
          onClick={openMobileMenu}
          className="flex flex-col items-center justify-center min-w-[44px] min-h-[44px] text-xs text-foreground gap-1"
        >
          <Menu className="w-5 h-5" />
          <span>{STORE_TEXT.menu}</span>
        </button>

        {/* 2. 검색 */}
        <Link
          href="/search"
          className="flex flex-col items-center justify-center min-w-[44px] min-h-[44px] text-xs text-foreground gap-1"
        >
          <Search className="w-5 h-5" />
          <span>{STORE_TEXT.search}</span>
        </Link>

        {/* 3. 홈 (가운데 원형 강조) */}
        <div className="flex items-center justify-center">
          <Link
            href="/"
            className="w-14 h-14 -mt-5 rounded-full bg-[#c2410c] text-white flex flex-col items-center justify-center shadow-[0_4px_16px_rgba(0,0,0,0.12)] border-2 border-background gap-0.5"
            aria-label={STORE_TEXT.home}
          >
            <Home className="w-5 h-5" />
            <span className="text-[11px] font-medium leading-none">{STORE_TEXT.home}</span>
          </Link>
        </div>

        {/* 4. 상담 신청 */}
        <button
          type="button"
          onClick={() => openConsult({ intent: "consult" })}
          className="flex flex-col items-center justify-center min-w-[44px] min-h-[44px] text-xs text-[var(--accent-orange-strong)] font-semibold gap-1"
        >
          <MessageSquare className="w-5 h-5" />
          <span>{STORE_TEXT.consultApply}</span>
        </button>

        {/* 5. 장바구니 */}
        <button
          type="button"
          onClick={openCart}
          className="flex flex-col items-center justify-center min-w-[44px] min-h-[44px] text-xs text-foreground gap-1 relative"
        >
          <div className="relative">
            <ShoppingCart className="w-5 h-5" />
            {cartCount > 0 && (
              <span className="absolute -top-1.5 -right-2 min-w-[16px] h-4 px-1 rounded-full bg-[var(--accent-orange-strong)] text-white text-[11px] font-bold flex items-center justify-center leading-none">
                {cartCount > 99 ? "99+" : cartCount}
              </span>
            )}
          </div>
          <span>{STORE_TEXT.cart}</span>
        </button>
      </div>
    </nav>
  );
}

export default StoreBottomBar;

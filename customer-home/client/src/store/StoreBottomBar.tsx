import React from "react";
import { Link } from "wouter";
import { Home, Menu, Phone, PhoneCall, MessageSquare } from "lucide-react";
import { useStoreUi } from "./StoreUiContext";
import { STORE_TEXT } from "./storeTexts";
import { trpc } from "@/lib/trpc";

export function StoreBottomBar() {
  const { openMobileMenu, openConsult } = useStoreUi();

  const configsQuery = trpc.systemConfigs.public.useQuery(undefined, { staleTime: 300000 });
  const configs = configsQuery.data || [];
  const contact = (configs.find((c: any) => c.key === "contact")?.valueJson || {}) as any;
  const businessInfo = (configs.find((c: any) => c.key === "business_info")?.valueJson || {}) as any;
  const phone = contact?.phone || businessInfo?.csPhone || "";

  return (
    <nav
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-background border-t border-border pb-[env(safe-area-inset-bottom)]"
      aria-label={STORE_TEXT.menu}
    >
      <div className="h-16 flex items-center justify-around px-2 relative">
        {/* 홈 */}
        <Link
          href="/"
          className="flex flex-col items-center justify-center min-w-[44px] min-h-[44px] text-xs text-foreground gap-1"
        >
          <Home className="w-5 h-5" />
          <span>{STORE_TEXT.home}</span>
        </Link>

        {/* 메뉴 */}
        <button
          type="button"
          onClick={openMobileMenu}
          className="flex flex-col items-center justify-center min-w-[44px] min-h-[44px] text-xs text-foreground gap-1"
        >
          <Menu className="w-5 h-5" />
          <span>{STORE_TEXT.menu}</span>
        </button>

        {/* 가운데 볼록 원형 버튼 */}
        <div className="flex items-center justify-center">
          {phone ? (
            <a
              href={`tel:${phone.replace(/[^0-9]/g, "")}`}
              className="w-14 h-14 -mt-5 rounded-full bg-[#c2410c] text-white flex items-center justify-center shadow-[0_4px_16px_rgba(0,0,0,0.12)] border-2 border-background"
              aria-label={STORE_TEXT.callConsult}
            >
              <Phone className="w-6 h-6" />
            </a>
          ) : (
            <button
              type="button"
              onClick={() => openConsult({ intent: "consult" })}
              className="w-14 h-14 -mt-5 rounded-full bg-[#c2410c] text-white flex items-center justify-center shadow-[0_4px_16px_rgba(0,0,0,0.12)] border-2 border-background"
              aria-label={STORE_TEXT.consultApply}
            >
              <PhoneCall className="w-6 h-6" />
            </button>
          )}
        </div>

        {/* 상담 신청 */}
        <button
          type="button"
          onClick={() => openConsult({ intent: "consult" })}
          className="flex flex-col items-center justify-center min-w-[44px] min-h-[44px] text-xs text-[var(--accent-orange-strong)] font-semibold gap-1"
        >
          <MessageSquare className="w-5 h-5" />
          <span>{STORE_TEXT.consultApply}</span>
        </button>
      </div>
    </nav>
  );
}

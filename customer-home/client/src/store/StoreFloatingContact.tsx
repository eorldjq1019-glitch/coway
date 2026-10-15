import React from "react";
import { Phone, MessageSquare, ArrowUp } from "lucide-react";
import { useStoreUi } from "./StoreUiContext";
import { STORE_TEXT } from "./storeTexts";
import { trpc } from "@/lib/trpc";

export function StoreFloatingContact() {
  const { openConsult } = useStoreUi();

  const configsQuery = trpc.systemConfigs.public.useQuery(undefined, { staleTime: 300000 });
  const configs = configsQuery.data || [];
  const contact = (configs.find((c: any) => c.key === "contact")?.valueJson || {}) as any;
  const businessInfo = (configs.find((c: any) => c.key === "business_info")?.valueJson || {}) as any;
  const phone = contact?.phone || businessInfo?.csPhone || "";

  const handleScrollTop = () => {
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  return (
    <>
      {/* 768px ~ 1439px: 오른쪽 아래 동그란 버튼 2개 (전화 없으면 1개, 맨 위로 없음) */}
      <aside
        className="hidden md:flex min-[1440px]:hidden fixed bottom-6 right-6 z-40 flex-col gap-3"
        aria-label={STORE_TEXT.consultApply}
      >
        {phone && (
          <a
            href={`tel:${phone.replace(/[^0-9]/g, "")}`}
            className="w-12 h-12 rounded-full bg-[#c2410c] text-white flex items-center justify-center shadow-[0_4px_16px_rgba(0,0,0,0.12)]"
            aria-label={STORE_TEXT.callConsult}
          >
            <Phone className="w-5 h-5" />
          </a>
        )}
        <button
          type="button"
          onClick={() => openConsult({ intent: "consult" })}
          className="w-12 h-12 rounded-full bg-primary text-primary-foreground flex items-center justify-center shadow-[0_4px_16px_rgba(0,0,0,0.12)]"
          aria-label={STORE_TEXT.consultApply}
        >
          <MessageSquare className="w-5 h-5" />
        </button>
      </aside>

      {/* 1440px 이상: 오른쪽 가운데 세로 칸 (전화(있을 때) · 상담 신청 · 맨 위로) */}
      <aside
        className="hidden min-[1440px]:flex fixed right-6 top-1/2 -translate-y-1/2 z-40 bg-background border border-border rounded-lg p-3 shadow-[0_4px_16px_rgba(0,0,0,0.12)] flex-col items-center gap-3 w-28 text-center"
        aria-label={STORE_TEXT.consultApply}
      >
        {phone && (
          <a
            href={`tel:${phone.replace(/[^0-9]/g, "")}`}
            className="w-full py-2 px-1 text-xs font-semibold text-foreground hover:text-[#c2410c] flex flex-col items-center gap-1 border-b border-border/60 pb-3"
          >
            <Phone className="w-4 h-4 text-[#c2410c]" />
            <span className="text-[11px] leading-tight">{phone}</span>
          </a>
        )}
        <button
          type="button"
          onClick={() => openConsult({ intent: "consult" })}
          className="w-full py-2 px-2 text-xs font-semibold text-primary-foreground bg-primary hover:bg-primary/90 rounded-md flex flex-col items-center gap-1"
        >
          <MessageSquare className="w-4 h-4" />
          <span>{STORE_TEXT.consultApply}</span>
        </button>
        <button
          type="button"
          onClick={handleScrollTop}
          className="w-full py-2 px-1 text-xs text-muted-foreground hover:text-foreground flex flex-col items-center gap-1 pt-1"
          aria-label={STORE_TEXT.scrollTop}
        >
          <ArrowUp className="w-4 h-4" />
          <span className="text-[11px]">{STORE_TEXT.scrollTop}</span>
        </button>
      </aside>
    </>
  );
}

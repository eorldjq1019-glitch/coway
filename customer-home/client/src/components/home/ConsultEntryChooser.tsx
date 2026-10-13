import React from "react";
import { PhoneCall, MessageSquare, FileSpreadsheet, ShieldCheck } from "lucide-react";
import { track } from "@/lib/track";
import { useI18n } from "@/lib/i18n/useI18n";
import { Button } from "@/components/ui/button";
import { useFlag } from "@/contexts/FlagContext";

interface ConsultEntryChooserProps {
  onSelectCall: () => void;
  onSelectNoCall: () => void;
  onSelectSelfQuote: () => void;
  className?: string;
}

export function ConsultEntryChooser({
  onSelectCall,
  onSelectNoCall,
  onSelectSelfQuote,
  className = "",
}: ConsultEntryChooserProps) {
  const { t } = useI18n();
  const quoteOn = useFlag("online_quote");

  const handleChoice = (mode: "call" | "no-call" | "self") => {
    track("cta_click", "entry_choice", { mode });
    if (mode === "call") onSelectCall();
    else if (mode === "no-call") onSelectNoCall();
    else onSelectSelfQuote();
  };

  return (
    <div className={`space-y-3 ${className}`}>
      {/* 3가지 상담 방식 선택 카드 */}
      <div className={`grid grid-cols-1 ${quoteOn ? "sm:grid-cols-3" : "sm:grid-cols-2"} gap-2.5`}>
        {/* 1. 전화 상담 받기 */}
        <button
          type="button"
          onClick={() => handleChoice("call")}
          className="flex flex-col items-start p-3.5 rounded-xl border border-border/80 bg-card hover:border-primary hover:bg-primary/5 transition-all text-left group"
        >
          <div className="flex items-center gap-2 mb-1.5 text-primary">
            <PhoneCall size={16} className="group-hover:scale-110 transition-transform" />
            <span className="text-xs font-bold">{t("entry.callTitle")}</span>
          </div>
          <p className="text-[11px] text-muted-foreground leading-snug">
            {t("entry.callDesc")}
          </p>
        </button>

        {/* 2. 전화 없이 문자/포털로만 */}
        <button
          type="button"
          onClick={() => handleChoice("no-call")}
          className="flex flex-col items-start p-3.5 rounded-xl border border-border bg-muted/30 hover:border-foreground hover:bg-muted transition-all text-left group"
        >
          <div className="flex items-center gap-2 mb-1.5 text-foreground">
            <MessageSquare size={16} className="group-hover:scale-110 transition-transform" />
            <span className="text-xs font-bold">{t("entry.noCallTitle")}</span>
          </div>
          <p className="text-[11px] text-muted-foreground leading-snug">
            {t("entry.noCallDesc")}
          </p>
        </button>

        {/* 3. 연락 없이 견적만 받기 */}
        {quoteOn && (
        <button
          type="button"
          onClick={() => handleChoice("self")}
          className="flex flex-col items-start p-3.5 rounded-xl border border-amber-500/30 bg-amber-500/5 hover:border-amber-500 hover:bg-amber-500/10 transition-all text-left group"
        >
          <div className="flex items-center gap-2 mb-1.5 text-amber-600 dark:text-amber-400">
            <FileSpreadsheet size={16} className="group-hover:scale-110 transition-transform" />
            <span className="text-xs font-bold">{t("entry.selfQuoteTitle")}</span>
          </div>
          <p className="text-[11px] text-muted-foreground leading-snug">
            {t("entry.selfQuoteDesc")}
          </p>
        </button>
        )}
      </div>

      {/* 안심 약속 고지 문구 */}
      <div className="flex items-center justify-center gap-1.5 text-[11px] text-muted-foreground/90 py-1 bg-muted/40 rounded-lg">
        <ShieldCheck size={13} className="text-primary flex-shrink-0" />
        <span>{t("entry.promise")}</span>
      </div>
    </div>
  );
}

export default ConsultEntryChooser;

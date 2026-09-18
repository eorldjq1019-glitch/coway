import React, { useState } from "react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Download, Copy, Check, Clock, ShieldCheck, QrCode } from "lucide-react";
import { toast } from "sonner";
import { track } from "@/lib/track";
import { useI18n } from "@/lib/i18n/useI18n";
import { openEstimatePdfWindow } from "@/lib/pdfEstimateUtils";
import { trpc } from "@/lib/trpc";

interface SelfQuoteSheetProps {
  isOpen: boolean;
  onClose: () => void;
  items: Array<{ productId: string; name?: string; monthlyFee?: number }>;
  monthlyTotal: number;
}

export function SelfQuoteSheet({
  isOpen,
  onClose,
  items,
  monthlyTotal,
}: SelfQuoteSheetProps) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);
  const [shareUrl, setShareUrl] = useState<string>("");

  const shareMutation = trpc.sharePlan.create.useMutation({
    onSuccess: (data) => {
      const url = `${window.location.origin}/plan/${data.token}`;
      setShareUrl(url);
      track("step", "self_quote", { count: items.length, monthly: monthlyTotal });
    },
    onError: () => {
      const fallback = `${window.location.origin}/#self-quote`;
      setShareUrl(fallback);
      track("step", "self_quote", { count: items.length, monthly: monthlyTotal });
    },
  });

  const handleOpenDownload = () => {
    track("step", "self_quote_pdf", { count: items.length, monthly: monthlyTotal });
    openEstimatePdfWindow({
      selectedProducts: items.map((i) => ({
        id: i.productId,
        name: i.name || "코웨이 프리미엄 제품",
        monthlyFee: i.monthlyFee || 0,
      })) as any,
      term: "5",
      totalMonthlyFee: monthlyTotal,
      formattedTotalMonthlyFee: `${monthlyTotal.toLocaleString()}원`,
      customerName: "자가 진단 고객",
    });
  };

  const handleGenerateLink = () => {
    if (!shareUrl) {
      shareMutation.mutate({
        productIds: items.map((i) => i.productId),
        monthlyTotal,
        term: "5년",
        budget: `${monthlyTotal.toLocaleString()}원`,
        brandMessage: "자가 진단 견적서",
      });
    }
  };

  const handleCopy = () => {
    if (!shareUrl) return;
    navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    toast.success(t("selfQuote.copySuccess"));
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Sheet open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <SheetContent side="bottom" className="max-w-lg mx-auto rounded-t-2xl p-5 space-y-4">
        <SheetHeader className="text-left">
          <SheetTitle className="text-base font-bold flex items-center gap-2">
            <span>📄</span> {t("selfQuote.title")}
          </SheetTitle>
          <p className="text-xs text-muted-foreground">{t("selfQuote.desc")}</p>
        </SheetHeader>

        {/* 선택 요약 카드 */}
        <div className="bg-muted/40 p-3.5 rounded-xl border border-border/60 space-y-2">
          <div className="flex justify-between items-center text-xs">
            <span className="text-muted-foreground">{t("selfQuote.selectedCount")}:</span>
            <span className="font-bold">{items.length}개 제품</span>
          </div>
          <div className="flex justify-between items-center text-xs">
            <span className="text-muted-foreground">{t("selfQuote.monthlyTotal")}:</span>
            <span className="font-extrabold text-primary text-sm">
              월 {monthlyTotal.toLocaleString()}원
            </span>
          </div>
        </div>

        {/* 1. PDF 견적서 즉시 다운로드 */}
        <Button
          onClick={handleOpenDownload}
          className="w-full h-11 text-xs font-bold gap-2"
        >
          <Download size={15} />
          {t("selfQuote.downloadPdf")}
        </Button>

        {/* 2. 나중에 이어보기 링크 (30일 유효) */}
        <div className="border border-dashed border-border p-3.5 rounded-xl space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold flex items-center gap-1.5">
              <Clock size={13} className="text-amber-500" />
              {t("selfQuote.saveLinkTitle")}
            </span>
            <span className="text-[11px] text-muted-foreground">{t("selfQuote.valid30Days")}</span>
          </div>

          {!shareUrl ? (
            <Button
              variant="outline"
              size="sm"
              onClick={handleGenerateLink}
              disabled={shareMutation.isPending}
              className="w-full text-xs h-9"
            >
              {shareMutation.isPending ? t("selfQuote.generating") : t("selfQuote.generateLink")}
            </Button>
          ) : (
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={shareUrl}
                aria-label={t("selfQuote.copy") || "공유 링크"}
                className="flex-1 text-[11px] bg-background border border-input rounded-lg px-2.5 py-1.5 font-mono text-ellipsis overflow-hidden"
              />
              <Button size="sm" onClick={handleCopy} className="h-8 px-3 text-xs gap-1">
                {copied ? <Check size={13} /> : <Copy size={13} />}
                {copied ? t("selfQuote.copied") : t("selfQuote.copy")}
              </Button>
            </div>
          )}
        </div>

        {/* 개인정보 비수집 안심 고지 */}
        <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground/90 justify-center">
          <ShieldCheck size={13} className="text-muted-foreground" />
          <span>{t("selfQuote.noPersonalData")}</span>
        </div>
      </SheetContent>
    </Sheet>
  );
}

export default SelfQuoteSheet;

import React from "react";
import { ArrowRight, Check, CircleCheck, Clock3, FileText, RotateCcw, Share2, Sparkles, X } from "lucide-react";
import { useI18n } from "@/lib/i18n/useI18n";
import { CATEGORY_KEY } from "@/lib/i18n/categoryMapping";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Product, SummaryRoom, summaryRoomLabels, planRecommendations } from "./types";
import { DiscountBenefitBanner } from "./DiscountBenefitBanner";
import { EstimateReceiptWidget } from "./EstimateReceiptWidget";
import { PenaltySimulationWidget } from "./PenaltySimulationWidget";
import { openEstimatePdfWindow } from "@/lib/pdfEstimateUtils";
import { RentalTerm, parseLegacyTerm, termToYears } from "@/lib/rentalTerm";
import { FamilyVotes } from "./FamilyVotes";

interface PlanSummaryDialogProps {
  shareToken?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  summaryTabs: SummaryRoom[];
  summaryRoom: SummaryRoom;
  onSelectSummaryRoom: (room: SummaryRoom) => void;
  summaryProducts: Product[];
  selectedProducts: Product[];
  selectedIds: string[];
  term: RentalTerm | string;
  budget: string;
  formattedTotalMonthlyFee: string;
  budgetFit: { label: string; state: string };
  products: Product[];
  onRemoveProduct: (id: string) => void;
  onApplyRecommendation: (rec: (typeof planRecommendations)[0]) => void;
  onOpenShareDialog: () => void;
  onClearPlan: () => void;
  onProceedToBooking: () => void;
}

export function PlanSummaryDialog({
  open,
  onOpenChange,
  summaryTabs,
  summaryRoom,
  onSelectSummaryRoom,
  summaryProducts,
  selectedProducts,
  selectedIds,
  term,
  budget,
  formattedTotalMonthlyFee,
  budgetFit,
  products,
  onRemoveProduct,
  onApplyRecommendation,
  onOpenShareDialog,
  onClearPlan,
  onProceedToBooking,
  shareToken,
}: PlanSummaryDialogProps) {
  const { t } = useI18n();
  const numericMonthlyFee = Number(formattedTotalMonthlyFee.replace(/,/g, "")) || 0;
  const termMonths = typeof term === "number" ? term : parseLegacyTerm(term);
  const activeToken = shareToken || (typeof window !== "undefined" ? localStorage.getItem("coway_last_share_token") || "" : "");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="consult-dialog summary-dialog" style={{ maxHeight: "88vh", overflowY: "auto" }}>
        <DialogHeader className="consult-title">
          <p>{t("dialog.summary.eyebrow")}</p>
          <DialogTitle>{t("dialog.summary.titleLine1")}<br />{t("dialog.summary.titleLine2")}</DialogTitle>
          <DialogDescription>{t("dialog.summary.subDesc")}</DialogDescription>
        </DialogHeader>

        <div className="summary-tabs" role="tablist" aria-label={t("a11y.summary.roomTabs")}>
          {summaryTabs.map((room) => (
            <button
              key={room}
              role="tab"
              aria-selected={summaryRoom === room}
              className={summaryRoom === room ? "active" : ""}
              onClick={() => onSelectSummaryRoom(room)}
            >
              {summaryRoomLabels[room]}{" "}
              <b>{room === "all" ? selectedProducts.length : selectedProducts.filter((p) => p.room === room).length}</b>
            </button>
          ))}
        </div>

        <div className="summary-product-list">
          {summaryProducts.map((product) => (
            <div key={product.id} className="summary-product">
              <img src={product.image} alt="" />
              <span>
                <small>{summaryRoomLabels[product.room]} · {t(`product.category.${CATEGORY_KEY[product.category] ?? product.category}`, { defaultValue: product.category })}</small>
                <b>{product.name}</b>
                <em>{product.price}</em>
              </span>
              <button onClick={() => onRemoveProduct(product.id)} aria-label={t("a11y.summary.cancelSelection", { name: product.name })}>
                <X size={14} /><small>{t("dialog.summary.cancelSelection")}</small>
              </button>
            </div>
          ))}
        </div>

        {/* 4단 투명 렌탈 영수증 (한국 특화 PAD 프레이밍 & 하루 체감가) */}
        <EstimateReceiptWidget
          totalMonthlyFee={numericMonthlyFee}
          selectedCount={selectedProducts.length}
          term={typeof term === "number" ? `${termToYears(term)}년 약정` : term}
        />

        {/* 약정 기간별 위약금 소멸 시뮬레이터 (공정위 기준 투명 공정성) */}
        <PenaltySimulationWidget
          totalMonthlyFee={numericMonthlyFee}
          termMonths={termMonths}
        />

        <DiscountBenefitBanner
          selectedProductCount={selectedProducts.length}
          totalMonthlyFee={numericMonthlyFee}
        />

        <div className="summary-assurance">
          <span><CircleCheck size={13} /><b>{t("dialog.summary.autoSaveTitle")}</b><small>{t("dialog.summary.autoSaveDesc")}</small></span>
          <span><Clock3 size={13} /><b>{t("dialog.summary.changeableTitle")}</b><small>{t("dialog.summary.changeableDesc")}</small></span>
        </div>

        <p className={`budget-fit ${budgetFit.state}`}>
          <span>{budgetFit.state === "good" ? <Check size={13} /> : <Sparkles size={13} />}</span>
          {budgetFit.label}
        </p>

        <section className="summary-recommendations">
          <div><span>{t("dialog.summary.otherRecsTitle")}</span><small>{t("dialog.summary.otherRecsDesc")}</small></div>
          <div>
            {planRecommendations
              .filter((rec) => !rec.productIds.every((id) => selectedIds.includes(id)))
              .map((rec) => (
                <button key={rec.id} onClick={() => onApplyRecommendation(rec)}>
                  <b>{rec.title}</b>
                  <span>{rec.productIds.map((id) => { const p = products.find((prod) => prod.id === id); return p ? t(`product.category.${CATEGORY_KEY[p.category] ?? p.category}`, { defaultValue: p.category }) : ""; }).filter(Boolean).join(" · ")}</span>
                  <ArrowRight size={13} />
                </button>
              ))}
          </div>
        </section>

        {activeToken && <FamilyVotes token={activeToken} />}

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
          <button
            type="button"
            className="plan-share-launch"
            onClick={() =>
              openEstimatePdfWindow({
                selectedProducts,
                term: typeof term === "number" ? `${termToYears(term)}년 약정` : term,
                totalMonthlyFee: numericMonthlyFee,
                formattedTotalMonthlyFee,
              })
            }
            style={{ margin: 0 }}
          >
            <FileText size={16} /> {t("dialog.summary.printPdf")}
          </button>
          <button className="plan-share-launch" onClick={onOpenShareDialog} style={{ margin: 0 }}>
            <Share2 size={16} /> {t("dialog.summary.shareLink")}
          </button>
        </div>
        <button className="summary-reset" onClick={onClearPlan}>
          <RotateCcw size={14} /> {t("dialog.summary.clearPlan")}
        </button>
        <button className="dialog-primary" onClick={onProceedToBooking}>
          {t("dialog.summary.selectCallTime")} <ArrowRight size={17} />
        </button>
      </DialogContent>
    </Dialog>
  );
}

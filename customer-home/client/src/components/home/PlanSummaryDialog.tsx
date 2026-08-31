import React from "react";
import { ArrowRight, Check, CircleCheck, Clock3, FileText, RotateCcw, Share2, Sparkles, X } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Product, SummaryRoom, summaryRoomLabels, planRecommendations } from "./types";
import { DiscountBenefitBanner } from "./DiscountBenefitBanner";
import { EstimateReceiptWidget } from "./EstimateReceiptWidget";
import { PenaltySimulationWidget } from "./PenaltySimulationWidget";
import { openEstimatePdfWindow } from "@/lib/pdfEstimateUtils";

interface PlanSummaryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  summaryTabs: SummaryRoom[];
  summaryRoom: SummaryRoom;
  onSelectSummaryRoom: (room: SummaryRoom) => void;
  summaryProducts: Product[];
  selectedProducts: Product[];
  selectedIds: string[];
  term: string;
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
}: PlanSummaryDialogProps) {
  const numericMonthlyFee = Number(formattedTotalMonthlyFee.replace(/,/g, "")) || 0;
  const termMonths = term.includes("5년") || term.includes("60") ? 60 : 36;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="consult-dialog summary-dialog" style={{ maxHeight: "88vh", overflowY: "auto" }}>
        <DialogHeader className="consult-title">
          <p>RENTAL PLAN REVIEW</p>
          <DialogTitle>신청 전, 선택한<br />렌탈 플랜을 확인해 주세요.</DialogTitle>
          <DialogDescription>제품과 약정 조건을 확인한 뒤 상담 정보를 남길 수 있습니다.</DialogDescription>
        </DialogHeader>

        <div className="summary-tabs" role="tablist" aria-label="방별 선택 제품">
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
                <small>{summaryRoomLabels[product.room]} · {product.category}</small>
                <b>{product.name}</b>
                <em>{product.price}</em>
              </span>
              <button onClick={() => onRemoveProduct(product.id)} aria-label={`${product.name} 선택 취소`}>
                <X size={14} /><small>선택 취소</small>
              </button>
            </div>
          ))}
        </div>

        {/* 4단 투명 렌탈 영수증 (한국 특화 PAD 프레이밍 & 하루 체감가) */}
        <EstimateReceiptWidget
          totalMonthlyFee={numericMonthlyFee}
          selectedCount={selectedProducts.length}
          term={term}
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
          <span><CircleCheck size={13} /><b>선택 조건 자동 저장</b><small>이 브라우저에서 이어볼 수 있어요.</small></span>
          <span><Clock3 size={13} /><b>상담 전까지 자유롭게 변경</b><small>제품·약정·가격대를 다시 조정할 수 있어요.</small></span>
        </div>

        <p className={`budget-fit ${budgetFit.state}`}>
          <span>{budgetFit.state === "good" ? <Check size={13} /> : <Sparkles size={13} />}</span>
          {budgetFit.label}
        </p>

        <section className="summary-recommendations">
          <div><span>다른 추천 플랜</span><small>한 번에 구성하고 비교해 보세요.</small></div>
          <div>
            {planRecommendations
              .filter((rec) => !rec.productIds.every((id) => selectedIds.includes(id)))
              .map((rec) => (
                <button key={rec.id} onClick={() => onApplyRecommendation(rec)}>
                  <b>{rec.title}</b>
                  <span>{rec.productIds.map((id) => products.find((p) => p.id === id)?.category).join(" · ")}</span>
                  <ArrowRight size={13} />
                </button>
              ))}
          </div>
        </section>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
          <button
            type="button"
            className="plan-share-launch"
            onClick={() =>
              openEstimatePdfWindow({
                selectedProducts,
                term,
                totalMonthlyFee: numericMonthlyFee,
                formattedTotalMonthlyFee,
              })
            }
            style={{ margin: 0 }}
          >
            <FileText size={16} /> 📄 견적서 PDF 출력
          </button>
          <button className="plan-share-launch" onClick={onOpenShareDialog} style={{ margin: 0 }}>
            <Share2 size={16} /> 플랜 링크 공유
          </button>
        </div>
        <button className="summary-reset" onClick={onClearPlan}>
          <RotateCcw size={14} /> 플랜 비우기
        </button>
        <button className="dialog-primary" onClick={onProceedToBooking}>
          통화 시간 선택하기 <ArrowRight size={17} />
        </button>
      </DialogContent>
    </Dialog>
  );
}

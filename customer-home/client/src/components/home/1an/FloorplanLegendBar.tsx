import React from "react";
import type { ApplianceItem } from "@shared/floorplanPins";
import "./ShowroomFloorplanView.css";

const CATEGORY_KEY_MAP: Record<string, string> = {
  purifier: "product.category.waterPurifier",
  air: "product.category.airPurifier",
  bidet: "product.category.bidet",
  softener: "product.category.waterSoftener",
  mattress: "product.category.mattress",
  style: "product.category.styler",
  induction: "product.category.induction",
  massage: "product.category.massageBed",
};

export function FloorplanLegendBar({
  items,
  activeId,
  onSelect,
  t,
}: {
  items: ApplianceItem[];
  activeId?: string | null;
  onSelect: (item: ApplianceItem) => void;
  t: (key: string) => string;
}) {
  const CIRCLED = ["①", "②", "③", "④", "⑤", "⑥", "⑦", "⑧"];
  return (
    <div className="floorplan-legend-bar" role="region" aria-label={t("showroom.floorplan.legend")}>
      {items.map((item, idx) => (
        <button
          key={item.id}
          type="button"
          className={`floorplan-legend-chip ${activeId === item.id ? "is-active" : ""}`}
          onClick={() => onSelect(item)}
        >
          <span className="legend-chip-num">{CIRCLED[idx] || `(${idx + 1})`}</span>
          <span className="legend-chip-label">
            {(CATEGORY_KEY_MAP[item.id] ? t(CATEGORY_KEY_MAP[item.id]) : null) || item.name}
          </span>
        </button>
      ))}
    </div>
  );
}

export function FloorplanPinSummaryCard({
  assignedCount,
  totalMonthlyFee,
  sortedAssigned,
  pinIndexMap,
  activeBounceId,
  onChipBounce,
  t,
}: {
  assignedCount: number;
  totalMonthlyFee: number;
  sortedAssigned: Array<{ item: ApplianceItem }>;
  pinIndexMap: Map<string, number>;
  activeBounceId: string | null;
  onChipBounce: (item: ApplianceItem) => void;
  t: (key: string, options?: any) => string;
}) {
  return (
    <div className="floorplan-summary-card pin-summary-card">
      <div className="summary-title-row">
        <span className="summary-title-text font-bold text-xs">
          {t("showroom.floorplan.summaryTitle", {
            count: assignedCount,
            total: totalMonthlyFee.toLocaleString("ko-KR"),
            defaultValue: `배치 가전 ${assignedCount}종 · 월 예상 렌탈료 ${totalMonthlyFee.toLocaleString("ko-KR")}원`,
          })}
        </span>
      </div>
      <div className="pin-chips-row flex items-center justify-center gap-1.5 flex-wrap my-2">
        {sortedAssigned.map(({ item }) => {
          const pinNum = pinIndexMap.get(item.id);
          return (
            <button
              key={item.id}
              type="button"
              className={`pin-summary-chip ${activeBounceId === item.id ? "is-active" : ""}`}
              onClick={() => onChipBounce(item)}
              aria-label={`${pinNum}번 ${item.name}`}
            >
              <span className="summary-chip-num font-bold text-foreground">{pinNum}</span>
              <span className="summary-chip-name">{item.name}</span>
            </button>
          );
        })}
      </div>
      <p className="summary-footnote text-[11px] text-muted-foreground mt-0.5">
        {t("showroom.floorplan.summaryFootnote", {
          defaultValue: "* 선택 전 라인업 기본 모델 기준 (약정·케어 방식에 따라 변동될 수 있습니다)",
        })}
      </p>
    </div>
  );
}

export function FloorplanMoreSheet({
  items,
  onClose,
  onSelect,
}: {
  items: ApplianceItem[];
  onClose: () => void;
  onSelect: (item: ApplianceItem) => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-4" onClick={onClose}>
      <div className="bg-card text-card-foreground border border-border rounded-2xl p-5 w-full max-w-sm shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-3 border-b border-border pb-2">
          <h3 className="text-sm font-bold text-foreground">{`추가 가전 (${items.length}종)`}</h3>
          <button type="button" className="text-muted-foreground hover:text-foreground p-1 text-sm cursor-pointer" onClick={onClose} aria-label="닫기">✕</button>
        </div>
        <div className="grid grid-cols-2 gap-2 max-h-64 overflow-y-auto pt-1">
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              className="flex items-center gap-2 p-2.5 rounded-xl bg-muted/50 hover:bg-muted border border-border text-left transition-colors min-h-[44px] cursor-pointer"
              onClick={() => onSelect(item)}
            >
              <img src={item.icon} alt={item.name} className="w-8 h-8 object-contain" />
              <span className="text-xs font-semibold text-white/90">{item.name}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export default FloorplanLegendBar;

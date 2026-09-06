import React, { useState, useRef, useEffect, useMemo } from "react";
import { Sparkles } from "lucide-react";
import { useI18n } from "@/lib/i18n/useI18n";
import { ScenePlacedProduct } from "./ScenePlacedProduct";
import { getSceneSlots, type SceneSlot } from "@shared/sceneSlots";
import type { ApplianceItem, AppliancePinConfig } from "@shared/floorplanPins";
import { FLOORPLAN_PINS, APPLIANCE_LINEUP } from "@shared/floorplanPins";
import { getUnitPolygonClipPath } from "@shared/sceneCrops";
import sceneAssets from "@shared/sceneAssets.generated.json";
import "./ShowroomFloorplanView.css";

export { FLOORPLAN_PINS };
export type { AppliancePinConfig, ApplianceItem };

const BG_WEBP: Record<string, string> = { studio: "/assets/plan_studio_center.webp", tworoom: "/assets/plan_tworoom_center.webp", "84a": "/assets/plan_84a_center.webp", apt84: "/assets/plan_84a_center.webp" };
const BG_JPG: Record<string, string> = { studio: "/assets/plan_studio_center.jpg", tworoom: "/assets/plan_tworoom_center.jpg", "84a": "/assets/plan_84a_center.jpg", apt84: "/assets/plan_84a_center.jpg" };

const CATEGORY_KEY_MAP: Record<string, string> = {
  purifier: "product.category.waterPurifier", air: "product.category.airPurifier", bidet: "product.category.bidet",
  softener: "product.category.waterSoftener", mattress: "product.category.mattress", style: "product.category.styler",
  induction: "product.category.induction", massage: "product.category.massageBed",
};

function getFloorplanSources(housingTypeId: string): { webp: string; jpg: string } {
  const keyBase = housingTypeId === "studio" ? "studio" : housingTypeId === "tworoom" ? "tworoom" : "84a";
  const available: string[] = (sceneAssets as any).emptyAssets || [];
  if (available.includes(`plan_${keyBase}_empty.webp`) || available.includes(`plan_${keyBase}_empty.jpg`)) {
    return { webp: `/assets/plan_${keyBase}_empty.webp`, jpg: `/assets/plan_${keyBase}_empty.jpg` };
  }
  return {
    webp: BG_WEBP[housingTypeId] || "/assets/plan_84a_center.webp",
    jpg: BG_JPG[housingTypeId] || "/assets/plan_84a_center.jpg",
  };
}

export function FloorplanLegendBar({
  items, activeId, onSelect, t,
}: {
  items: ApplianceItem[]; activeId?: string | null; onSelect: (item: ApplianceItem) => void; t: (key: string) => string;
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
          <span className="legend-chip-label">{(CATEGORY_KEY_MAP[item.id] ? t(CATEGORY_KEY_MAP[item.id]) : null) || item.name}</span>
        </button>
      ))}
    </div>
  );
}

interface ShowroomFloorplanViewProps {
  housingTypeId: string; onEnterRealScene: (appliance: ApplianceItem) => void;
  lastVisitedAppliance?: ApplianceItem | null; onPinHighlight?: (pinId: string) => void;
  bouncingPinId?: string | null;
}

export function ShowroomFloorplanView({
  housingTypeId, onEnterRealScene, lastVisitedAppliance, onPinHighlight, bouncingPinId,
}: ShowroomFloorplanViewProps) {
  const { t } = useI18n();
  const stageRef = useRef<HTMLDivElement>(null);
  const [stageSize, setStageSize] = useState({ width: 0, height: 0 });
  const [localBouncingId, setLocalBouncingId] = useState<string | null>(null);
  const [showMoreSheet, setShowMoreSheet] = useState(false);

  useEffect(() => {
    if (!stageRef.current) return;
    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry) setStageSize({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    ro.observe(stageRef.current);
    return () => ro.disconnect();
  }, []);

  const { webp: floorplanImgWebp, jpg: floorplanImgJpg } = useMemo(() => getFloorplanSources(housingTypeId), [housingTypeId]);
  const slots = useMemo(() => getSceneSlots(housingTypeId), [housingTypeId]);
  const rawPins: AppliancePinConfig[] = FLOORPLAN_PINS[housingTypeId] ?? FLOORPLAN_PINS.apt84 ?? [];

  const { assigned, unassigned } = useMemo(() => {
    const assignedList: Array<{ slot: SceneSlot; item: ApplianceItem }> = [];
    const usedIds = new Set<string>();
    const findItem = (id: string, def: AppliancePinConfig) =>
      APPLIANCE_LINEUP.find((a) => a.id === id) ?? { id, name: def.name, category: def.category, icon: "/products/coway_purifier.png", room: def.room };

    for (const slot of slots) {
      const match = rawPins.find((p) => !usedIds.has(p.id) && slot.allow.includes(p.id));
      if (match) {
        usedIds.add(match.id);
        assignedList.push({ slot, item: findItem(match.id, match) });
      }
    }
    const unassignedList = rawPins.filter((p) => !usedIds.has(p.id)).map((p) => findItem(p.id, p));
    return { assigned: assignedList, unassigned: unassignedList };
  }, [slots, rawPins]);

  const activeBounceId = bouncingPinId || localBouncingId;

  const handleTriggerAppliance = (item: ApplianceItem) => {
    setLocalBouncingId(item.id);
    setTimeout(() => setLocalBouncingId(null), 1000);
    onPinHighlight?.(item.id);
    onEnterRealScene(item);
  };

  return (
    <div className="floorplan-view-container is-top-aligned">
      {lastVisitedAppliance && (
        <button type="button" className="floorplan-resume-realscene-btn" onClick={() => onEnterRealScene(lastVisitedAppliance)}>
          <Sparkles size={13} />
          <span>{t("showroom.floorplan.resumeRealscene")}</span>
        </button>
      )}

      <div className="floorplan-stage" ref={stageRef}>
        <picture className="floorplan-picture">
          <source type="image/webp" srcSet={floorplanImgWebp} />
          <source type="image/jpeg" srcSet={floorplanImgJpg} />
          <img
            src={floorplanImgJpg}
            alt={t("a11y.showroom.floorplanAlt")}
            className="floorplan-img object-contain"
            style={{ clipPath: getUnitPolygonClipPath(housingTypeId) }}
          />
        </picture>

        {assigned.map(({ slot, item }, idx) => (
          <ScenePlacedProduct
            key={slot.id}
            slot={slot}
            product={item}
            index={idx + 1}
            stageHeight={stageSize.height || 714}
            isHighlighted={activeBounceId === item.id}
            isBouncing={activeBounceId === item.id}
            onClick={() => handleTriggerAppliance(item)}
          />
        ))}

        {unassigned.length > 0 && (
          <button
            type="button"
            className="floorplan-more-chip"
            style={{ minHeight: "44px", cursor: "pointer", pointerEvents: "auto" }}
            aria-label={`추가 가전 ${unassigned.length}종`}
            onClick={() => setShowMoreSheet(true)}
          >
            <span>{`+${unassigned.length} 더보기`}</span>
          </button>
        )}
      </div>

      <FloorplanLegendBar items={assigned.map((a) => a.item)} activeId={activeBounceId} onSelect={handleTriggerAppliance} t={t} />

      {showMoreSheet && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-4" onClick={() => setShowMoreSheet(false)}>
          <div className="bg-neutral-900 border border-emerald-500/20 rounded-2xl p-5 w-full max-w-sm shadow-2xl text-white" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-3 border-b border-white/10 pb-2">
              <h3 className="text-sm font-bold text-emerald-400">{`추가 가전 (${unassigned.length}종)`}</h3>
              <button type="button" className="text-white/60 hover:text-white p-1 text-sm cursor-pointer" onClick={() => setShowMoreSheet(false)} aria-label="닫기">✕</button>
            </div>
            <div className="grid grid-cols-2 gap-2 max-h-64 overflow-y-auto pt-1">
              {unassigned.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="flex items-center gap-2 p-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/5 text-left transition-colors min-h-[44px] cursor-pointer"
                  onClick={() => { setShowMoreSheet(false); handleTriggerAppliance(item); }}
                >
                  <img src={item.icon} alt={item.name} className="w-8 h-8 object-contain" />
                  <span className="text-xs font-semibold text-white/90">{item.name}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="floorplan-summary-card">
        <div className="text-xs font-bold text-foreground">
          {housingTypeId === "studio" ? "원룸 35m² 특화" : housingTypeId === "tworoom" ? "투룸 59m² 패키지" : "패밀리 84m² 종합 홈케어"}
        </div>
        <div className="text-[11px] text-muted-foreground mt-0.5">
          {assigned.length}개 누끼 가전 배치 완료 · 제품을 터치하면 상세 실사 뷰로 이동합니다
        </div>
      </div>
    </div>
  );
}

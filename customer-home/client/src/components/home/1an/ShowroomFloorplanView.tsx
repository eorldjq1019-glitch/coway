import React, { useState, useRef, useEffect, useMemo } from "react";
import { Sparkles, ChevronUp } from "lucide-react";
import { useI18n } from "@/lib/i18n/useI18n";
import { ScenePlacedProduct } from "./ScenePlacedProduct";
import { getSceneSlots, type SceneSlot } from "@shared/sceneSlots";
import type { ApplianceItem, AppliancePinConfig } from "@shared/floorplanPins";
import { FLOORPLAN_PINS, APPLIANCE_LINEUP, getPinIndexMap } from "@shared/floorplanPins";
import { getUnitPolygonClipPath } from "@shared/sceneCrops";
import sceneAssets from "@shared/sceneAssets.generated.json";
import { computeRentalQuote } from "@shared/rentalQuote";
import { FloorplanLegendBar, FloorplanPinSummaryCard, FloorplanMoreSheet } from "./FloorplanLegendBar";
import "./ShowroomFloorplanView.css";

export { FLOORPLAN_PINS, FloorplanLegendBar, FloorplanPinSummaryCard, FloorplanMoreSheet };
export type { AppliancePinConfig, ApplianceItem };

const BG_WEBP: Record<string, string> = { studio: "/assets/plan_studio_center.webp", tworoom: "/assets/plan_tworoom_center.webp", "84a": "/assets/plan_84a_center.webp", apt84: "/assets/plan_84a_center.webp" };
const BG_JPG: Record<string, string> = { studio: "/assets/plan_studio_center.jpg", tworoom: "/assets/plan_tworoom_center.jpg", "84a": "/assets/plan_84a_center.jpg", apt84: "/assets/plan_84a_center.jpg" };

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

interface ShowroomFloorplanViewProps {
  housingTypeId: string;
  onEnterRealScene: (appliance: ApplianceItem) => void;
  lastVisitedAppliance?: ApplianceItem | null;
  onPinHighlight?: (pinId: string) => void;
  bouncingPinId?: string | null;
  products?: any[];
  selectedProducts?: any[];
  term?: any;
}

export function ShowroomFloorplanView({
  housingTypeId, onEnterRealScene, lastVisitedAppliance, onPinHighlight, bouncingPinId,
  products, selectedProducts, term,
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
  const pinIndexMap = useMemo(() => getPinIndexMap(housingTypeId), [housingTypeId]);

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

  const totalMonthlyFee = useMemo(() => {
    let sum = 0;
    for (const { item } of assigned) {
      const prod = selectedProducts?.find((p: any) => p.id === item.id || p.category === item.category) ||
                   products?.find((p: any) => p.id === item.id || p.category === item.category);
      if (prod) {
        const q = computeRentalQuote({
          priceTable: prod.priceTable,
          term: [60, 36, 72, 84, 108].includes(Number(term)) ? (Number(term) as 60) : 60,
          careType: "self",
          promotions: prod.promotions,
        });
        sum += q?.monthlyFee ?? prod.monthlyFee ?? 0;
      } else {
        sum += 29900;
      }
    }
    return sum;
  }, [assigned, products, selectedProducts, term]);

  const sortedAssigned = useMemo(
    () => [...assigned].sort((a, b) => (pinIndexMap.get(a.item.id) ?? 99) - (pinIndexMap.get(b.item.id) ?? 99)),
    [assigned, pinIndexMap]
  );
  const activeBounceId = bouncingPinId || localBouncingId;
  const bounce = (id: string) => { setLocalBouncingId(id); setTimeout(() => setLocalBouncingId(null), 1000); onPinHighlight?.(id); };
  const handleTriggerAppliance = (item: ApplianceItem) => { bounce(item.id); onEnterRealScene(item); };
  const handleChipBounce = (item: ApplianceItem) => { bounce(item.id); };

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

        {assigned.map(({ slot, item }) => (
          <ScenePlacedProduct
            key={slot.id}
            slot={slot}
            product={item}
            index={pinIndexMap.get(item.id)}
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

      <FloorplanPinSummaryCard
        assignedCount={assigned.length}
        totalMonthlyFee={totalMonthlyFee}
        sortedAssigned={sortedAssigned}
        pinIndexMap={pinIndexMap}
        activeBounceId={activeBounceId}
        onChipBounce={handleChipBounce}
        t={t}
      />

      <div className="floorplan-scroll-hint" aria-hidden="true">
        <ChevronUp size={16} className="scroll-hint-icon animate-bounce" />
        <span className="scroll-hint-text">
          {t("showroom.floorplan.pullUpNotice", { defaultValue: "위로 당겨 사업자 정보 보기" })}
        </span>
      </div>

      {showMoreSheet && (
        <FloorplanMoreSheet
          items={unassigned}
          onClose={() => setShowMoreSheet(false)}
          onSelect={(item) => { setShowMoreSheet(false); handleTriggerAppliance(item); }}
        />
      )}
    </div>
  );
}

import React, { useState, useRef, useEffect, useMemo } from "react";
import { Sparkles } from "lucide-react";
import { useI18n } from "@/lib/i18n/useI18n";
import { ScenePlacedProduct } from "./ScenePlacedProduct";
import { FloorplanPinTooltip } from "./FloorplanPinTooltip";
import { getSceneSlots, type SceneSlot } from "@shared/sceneSlots";
import type { ApplianceItem, AppliancePinConfig } from "@shared/floorplanPins";
import { FLOORPLAN_PINS, APPLIANCE_LINEUP } from "@shared/floorplanPins";
import sceneAssets from "@shared/sceneAssets.generated.json";
import "./ShowroomFloorplanView.css";

export { FLOORPLAN_PINS };
export type { AppliancePinConfig, ApplianceItem };

interface ShowroomFloorplanViewProps {
  housingTypeId: string;
  onEnterRealScene: (appliance: ApplianceItem) => void;
  lastVisitedAppliance?: ApplianceItem | null;
  onPinHighlight?: (pinId: string) => void;
  bouncingPinId?: string | null;
}

const EMPTY_BG_FILES: Record<string, string> = { studio: "/assets/plan_studio_empty.jpg", tworoom: "/assets/plan_tworoom_empty.jpg", "84a": "/assets/plan_84a_empty.jpg", apt84: "/assets/plan_84a_empty.jpg" };
const DEFAULT_BG_FILES: Record<string, string> = { studio: "/assets/plan_studio.jpg", tworoom: "/assets/plan_tworoom.jpg", "84a": "/assets/plan_84a.jpg", apt84: "/assets/plan_84a.jpg" };

function getFloorplanBackground(housingTypeId: string): string {
  const keyBase = housingTypeId === "studio" ? "studio" : housingTypeId === "tworoom" ? "tworoom" : "84a";
  const available: string[] = (sceneAssets as any).emptyAssets || [];
  if (available.includes(`plan_${keyBase}_empty.jpg`) || available.includes(`plan_${keyBase}_empty.webp`)) {
    return EMPTY_BG_FILES[housingTypeId] || DEFAULT_BG_FILES[housingTypeId] || "/assets/plan_84a.jpg";
  }
  return DEFAULT_BG_FILES[housingTypeId] || "/assets/plan_84a.jpg";
}

export function ShowroomFloorplanView({
  housingTypeId,
  onEnterRealScene,
  lastVisitedAppliance,
  onPinHighlight,
  bouncingPinId,
}: ShowroomFloorplanViewProps) {
  const { t } = useI18n();
  const stageRef = useRef<HTMLDivElement>(null);
  const [stageSize, setStageSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    if (!stageRef.current) return;
    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry) setStageSize({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    ro.observe(stageRef.current);
    return () => ro.disconnect();
  }, []);

  const floorplanImg = useMemo(() => getFloorplanBackground(housingTypeId), [housingTypeId]);
  const slots = useMemo(() => getSceneSlots(housingTypeId), [housingTypeId]);
  const rawPins: AppliancePinConfig[] = FLOORPLAN_PINS[housingTypeId] ?? FLOORPLAN_PINS.apt84 ?? [];

  const { assigned, unassigned } = useMemo(() => {
    const assignedList: Array<{ slot: SceneSlot; item: ApplianceItem }> = [];
    const usedIds = new Set<string>();

    for (const slot of slots) {
      const match = rawPins.find((p) => !usedIds.has(p.id) && slot.allow.includes(p.id));
      if (match) {
        usedIds.add(match.id);
        const item: ApplianceItem = APPLIANCE_LINEUP.find((a) => a.id === match.id) ?? {
          id: match.id, name: match.name, category: match.category, icon: "/products/coway_purifier.png", room: match.room,
        };
        assignedList.push({ slot, item });
      }
    }

    const unassignedList: ApplianceItem[] = [];
    for (const p of rawPins) {
      if (!usedIds.has(p.id)) {
        const item: ApplianceItem = APPLIANCE_LINEUP.find((a) => a.id === p.id) ?? {
          id: p.id, name: p.name, category: p.category, icon: "/products/coway_purifier.png", room: p.room,
        };
        unassignedList.push(item);
      }
    }

    return { assigned: assignedList, unassigned: unassignedList };
  }, [slots, rawPins]);

  const [showMoreSheet, setShowMoreSheet] = useState(false);

  return (
    <div className="floorplan-view-container">
      {lastVisitedAppliance && (
        <button
          type="button"
          className="floorplan-resume-realscene-btn"
          onClick={() => onEnterRealScene(lastVisitedAppliance)}
        >
          <Sparkles size={13} />
          <span>{t("showroom.floorplan.resumeRealscene")}</span>
        </button>
      )}

      <div className="floorplan-stage" ref={stageRef}>
        <img
          src={floorplanImg}
          alt={t("a11y.showroom.floorplanAlt")}
          className="floorplan-img object-contain"
        />

        {assigned.map(({ slot, item }) => (
          <ScenePlacedProduct
            key={slot.id}
            slot={slot}
            product={item}
            stageHeight={stageSize.height || 714}
            isHighlighted={bouncingPinId === item.id}
            onClick={() => {
              onPinHighlight?.(item.id);
              onEnterRealScene(item);
            }}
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
            <FloorplanPinTooltip label={String(unassigned.length)} className="sr-only" />
          </button>
        )}
      </div>

      {showMoreSheet && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-4"
          onClick={() => setShowMoreSheet(false)}
        >
          <div
            className="bg-neutral-900 border border-emerald-500/20 rounded-2xl p-5 w-full max-w-sm shadow-2xl text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3 border-b border-white/10 pb-2">
              <h3 className="text-sm font-bold text-emerald-400">
                {`\uCD94\uAC00 \uAC00\uC804 (${unassigned.length}\uC885)`}
              </h3>
              <button
                type="button"
                className="text-white/60 hover:text-white p-1 text-sm cursor-pointer"
                onClick={() => setShowMoreSheet(false)}
                aria-label={`\uB2EB\uAE30`}
              >
                ✕
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2 max-h-64 overflow-y-auto pt-1">
              {unassigned.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="flex items-center gap-2 p-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/5 text-left transition-colors min-h-[44px] cursor-pointer"
                  onClick={() => {
                    setShowMoreSheet(false);
                    onPinHighlight?.(item.id);
                    onEnterRealScene(item);
                  }}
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

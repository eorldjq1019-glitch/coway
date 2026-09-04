import React, { useState, useRef, useEffect } from "react";
import { Sparkles } from "lucide-react";
import { useI18n } from "@/lib/i18n/useI18n";
import { resolvePinCollisions } from "@/lib/pinCollisions";
import { containRect, mapPinToContainerPercent } from "@/lib/containRect";
import { paddedToOriginalPercent } from "@shared/floorplanGeometry";
import type {
  ApplianceItem,
  AppliancePinConfig,
} from "@shared/floorplanPins";
import {
  FLOORPLAN_PINS,
  APPLIANCE_LINEUP,
  getPinIndexMap,
} from "@shared/floorplanPins";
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
  const [imgNaturalSize, setImgNaturalSize] = useState({ naturalWidth: 1920, naturalHeight: 1071 });
  const [activeTooltipPinId, setActiveTooltipPinId] = useState<string | null>(null);

  useEffect(() => {
    if (!stageRef.current) return;
    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry) setStageSize({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    ro.observe(stageRef.current);
    return () => ro.disconnect();
  }, []);

  const isMobile = stageSize.width > 0 && stageSize.width < 480;
  const pinIndexMap = getPinIndexMap(housingTypeId);
  const rawPins: AppliancePinConfig[] = FLOORPLAN_PINS[housingTypeId] ?? FLOORPLAN_PINS.apt84 ?? [];
  const drawnRect = containRect(stageSize.width, stageSize.height, imgNaturalSize.naturalWidth, imgNaturalSize.naturalHeight);

  const mappedPins = rawPins.map((p: AppliancePinConfig) => {
    const orig = paddedToOriginalPercent(p.x, p.y);
    if (stageSize.width > 0 && stageSize.height > 0) {
      const mapped = mapPinToContainerPercent(orig.x, orig.y, drawnRect, stageSize);
      return { ...p, x: mapped.xPercent, y: mapped.yPercent };
    }
    return { ...p, x: orig.x, y: orig.y };
  });

  const pins = resolvePinCollisions(mappedPins, 8, isMobile ? 24 : 28, undefined, {
    stageWidth: stageSize.width,
    stageHeight: stageSize.height,
    isPointMode: isMobile,
    pillHeightPx: isMobile ? 24 : 30,
  });

  const floorplanImg =
    housingTypeId === "studio"
      ? "/assets/plan_studio.jpg"
      : housingTypeId === "tworoom"
      ? "/assets/plan_tworoom.jpg"
      : "/assets/plan_84a.jpg";

  const handlePinClick = (pin: (typeof pins)[0], item: ApplianceItem) => {
    onPinHighlight?.(pin.id);
    if (isMobile) {
      if (activeTooltipPinId === pin.id) {
        onEnterRealScene(item);
      } else {
        setActiveTooltipPinId(pin.id);
        setTimeout(() => setActiveTooltipPinId((cur) => (cur === pin.id ? null : cur)), 1200);
      }
    } else {
      onEnterRealScene(item);
    }
  };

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
          onLoad={(e) => {
            const img = e.currentTarget;
            if (img.naturalWidth && img.naturalHeight) {
              setImgNaturalSize({ naturalWidth: img.naturalWidth, naturalHeight: img.naturalHeight });
            }
          }}
        />

        {pins.map((pin) => {
          const item: ApplianceItem = APPLIANCE_LINEUP.find((a: ApplianceItem) => a.id === pin.id) ?? {
            id: pin.id,
            name: pin.name,
            category: pin.category,
            icon: "/products/coway_purifier.png",
            room: pin.room,
          };
          const pinNumber = pinIndexMap.get(pin.id) ?? 1;
          const topStyle = pin.resolvedOffsetY !== 0 ? `calc(${pin.y}% + ${pin.resolvedOffsetY}px)` : `${pin.y}%`;
          const isBouncing = bouncingPinId === pin.id;
          const isTooltipActive = isMobile && activeTooltipPinId === pin.id;
          const nameLabel = t(`showroom.dock.${pin.id}`, { defaultValue: pin.name || "" });

          return (
            <button
              key={pin.id}
              type="button"
              className={`floorplan-pin ${isMobile ? "is-point" : "is-pill"} ${isBouncing ? "is-bouncing" : ""}`}
              style={{ left: `${pin.x}%`, top: topStyle }}
              onClick={() => handlePinClick(pin, item)}
              aria-label={`${pinNumber}. ${nameLabel}`}
            >
              <span className="floorplan-pin-beacon" />
              {isMobile ? (
                <span className="floorplan-pin-circle">
                  <span className="pin-num">{pinNumber}</span>
                  {isTooltipActive && (
                    <span className="floorplan-pin-tooltip">
                      {nameLabel}
                    </span>
                  )}
                </span>
              ) : (
                <span className="floorplan-pin-pill">
                  <span className="pin-dot">{pinNumber}</span>
                  <span className="pin-name">{nameLabel}</span>
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="floorplan-summary-card">
        <div className="text-xs font-bold text-foreground">
          {housingTypeId === "studio" ? "원룸 35m² 특화" : housingTypeId === "tworoom" ? "투룸 59m² 패키지" : "패밀리 84m² 종합 홈케어"}
        </div>
        <div className="text-[11px] text-muted-foreground mt-0.5">
          {pins.length}개 맞춤 가전 배치 완료 · 핀을 터치하면 실사 뷰로 이동합니다
        </div>
      </div>
    </div>
  );
}

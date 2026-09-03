import React, { useState, useRef, useEffect } from "react";
import { Sparkles } from "lucide-react";
import { useI18n } from "@/lib/i18n/useI18n";
import { APPLIANCE_LINEUP, ApplianceItem } from "./ShowroomBottomApplianceBar";
import { resolvePinCollisions, estimatePillWidth } from "@/lib/pinCollisions";
import { containRect, mapPinToContainerPercent } from "@/lib/containRect";
import "./ShowroomFloorplanView.css";

export interface AppliancePinConfig {
  id: string;
  name: string;
  category: string;
  x: number;
  y: number;
  room: "kitchen" | "living" | "bathroom" | "bedroom";
}

export const FLOORPLAN_PINS: Record<string, AppliancePinConfig[]> = {
  studio: [
    { id: "purifier", name: "정수기", category: "정수기", x: 48, y: 35, room: "kitchen" },
    { id: "induction", name: "인덕션", category: "전기레인지", x: 56, y: 35, room: "kitchen" },
    { id: "air", name: "공기청정기", category: "공기청정기", x: 62, y: 44, room: "living" },
    { id: "mattress", name: "매트리스", category: "매트리스", x: 65, y: 54, room: "bedroom" },
    { id: "bidet", name: "비데", category: "비데", x: 29, y: 55, room: "bathroom" },
    { id: "softener", name: "연수기", category: "연수기", x: 32, y: 48, room: "bathroom" },
    { id: "massage", name: "안마의자", category: "안마의자", x: 50, y: 64, room: "living" },
  ],
  tworoom: [
    { id: "purifier", name: "정수기", category: "정수기", x: 52, y: 35, room: "kitchen" },
    { id: "induction", name: "인덕션", category: "전기레인지", x: 56, y: 34, room: "kitchen" },
    { id: "air", name: "공기청정기", category: "공기청정기", x: 74, y: 45, room: "living" },
    { id: "mattress", name: "매트리스", category: "매트리스", x: 35, y: 56, room: "bedroom" },
    { id: "style", name: "의류청정기", category: "의류관리기", x: 29, y: 43, room: "bedroom" },
    { id: "bidet", name: "비데", category: "비데", x: 37, y: 41, room: "bathroom" },
    { id: "softener", name: "연수기", category: "연수기", x: 40, y: 36, room: "bathroom" },
    { id: "massage", name: "안마의자", category: "안마의자", x: 62, y: 52, room: "living" },
  ],
  apt84: [
    { id: "mattress", name: "매트리스", category: "매트리스", x: 27, y: 50, room: "bedroom" },
    { id: "bidet", name: "비데", category: "비데", x: 33, y: 35, room: "bathroom" },
    { id: "softener", name: "연수기", category: "연수기", x: 38, y: 28, room: "bathroom" },
    { id: "style", name: "의류청정기", category: "의류관리기", x: 36, y: 40, room: "bedroom" },
    { id: "air", name: "공기청정기", category: "공기청정기", x: 46, y: 52, room: "living" },
    { id: "massage", name: "안마의자", category: "안마의자", x: 63, y: 57, room: "living" },
    { id: "induction", name: "인덕션", category: "전기레인지", x: 62, y: 30, room: "kitchen" },
    { id: "purifier", name: "정수기", category: "정수기", x: 68, y: 39, room: "kitchen" },
  ],
};

interface ShowroomFloorplanViewProps {
  housingTypeId: string;
  onEnterRealScene: (appliance: ApplianceItem) => void;
  lastVisitedAppliance?: ApplianceItem | null;
}

export function ShowroomFloorplanView({
  housingTypeId,
  onEnterRealScene,
  lastVisitedAppliance,
}: ShowroomFloorplanViewProps) {
  const { t } = useI18n();
  const stageRef = useRef<HTMLDivElement>(null);
  const [stageSize, setStageSize] = useState({ width: 0, height: 0 });
  const [imgNaturalSize, setImgNaturalSize] = useState({ naturalWidth: 1600, naturalHeight: 1000 });

  useEffect(() => {
    if (!stageRef.current) return;
    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry) {
        setStageSize({ width: entry.contentRect.width, height: entry.contentRect.height });
      }
    });
    ro.observe(stageRef.current);
    return () => ro.disconnect();
  }, []);

  const rawPins = FLOORPLAN_PINS[housingTypeId] ?? FLOORPLAN_PINS.apt84 ?? [];
  const drawnRect = containRect(stageSize.width, stageSize.height, imgNaturalSize.naturalWidth, imgNaturalSize.naturalHeight);

  // Map raw image % coordinates into container % coordinates based on object-fit: contain bounding box
  const mappedPins = rawPins.map((p) => {
    if (stageSize.width > 0 && stageSize.height > 0) {
      const mapped = mapPinToContainerPercent(p.x, p.y, drawnRect, stageSize);
      return { ...p, x: mapped.xPercent, y: mapped.yPercent };
    }
    return p;
  });

  const pins = resolvePinCollisions(mappedPins, 8, 28, undefined, {
    stageWidth: stageSize.width,
    stageHeight: stageSize.height,
  });
  const floorplanImg =
    housingTypeId === "studio"
      ? "/assets/plan_studio_padded.jpg"
      : housingTypeId === "tworoom"
      ? "/assets/plan_tworoom_padded.jpg"
      : "/assets/plan_84a_padded.jpg";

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
          const item = APPLIANCE_LINEUP.find((a) => a.id === pin.id) ?? {
            id: pin.id,
            name: pin.name,
            category: pin.category,
            icon: "/products/coway_purifier.png",
            room: pin.room,
          };
          const topStyle = pin.resolvedOffsetY > 0 ? `calc(${pin.y}% + ${pin.resolvedOffsetY}px)` : `${pin.y}%`;
          return (
            <button
              key={pin.id}
              type="button"
              className="floorplan-pin"
              style={{ left: `${pin.x}%`, top: topStyle }}
              onClick={() => onEnterRealScene(item)}
            >
              <span className="floorplan-pin-beacon" />
              <span className="floorplan-pin-pill">
                <span className="pin-dot">⊙</span>
                <span className="pin-name">{t(`showroom.dock.${pin.id}`, { defaultValue: pin.name })}</span>
              </span>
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

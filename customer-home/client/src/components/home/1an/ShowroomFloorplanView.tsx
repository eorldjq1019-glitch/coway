import React from "react";
import { Sparkles } from "lucide-react";
import { useI18n } from "@/lib/i18n/useI18n";
import { APPLIANCE_LINEUP, ApplianceItem } from "./ShowroomBottomApplianceBar";
import "./ShowroomFloorplanView.css";

export interface AppliancePinConfig {
  id: string;
  name: string;
  category: string;
  x: number; // percentage (0~100)
  y: number;
  room: "kitchen" | "living" | "bathroom" | "bedroom";
}

/**
 * [3D 평면도 가전 핀 1:1 실물 좌표계]
 * 각 3D 아이소메트릭 렌더링 도면 이미지의 실물 가전 가구 렌더링 위치와 100% 픽셀 일치
 */
export const FLOORPLAN_PINS: Record<string, AppliancePinConfig[]> = {
  studio: [
    { id: "purifier", name: "정수기", category: "정수기", x: 50, y: 33, room: "kitchen" },
    { id: "induction", name: "인덕션", category: "전기레인지", x: 54, y: 34, room: "kitchen" },
    { id: "air", name: "공기청정기", category: "공기청정기", x: 62, y: 43, room: "living" },
    { id: "mattress", name: "매트리스", category: "매트리스", x: 65, y: 53, room: "bedroom" },
    { id: "bidet", name: "비데", category: "비데", x: 29, y: 55, room: "bathroom" },
    { id: "softener", name: "연수기", category: "연수기", x: 31, y: 50, room: "bathroom" },
    { id: "massage", name: "안마의자", category: "안마의자", x: 48, y: 70, room: "living" },
  ],
  tworoom: [
    { id: "purifier", name: "정수기", category: "정수기", x: 52, y: 35, room: "kitchen" },
    { id: "induction", name: "인덕션", category: "전기레인지", x: 56, y: 34, room: "kitchen" },
    { id: "air", name: "공기청정기", category: "공기청정기", x: 76, y: 45, room: "living" },
    { id: "mattress", name: "매트리스", category: "매트리스", x: 35, y: 56, room: "bedroom" },
    { id: "style", name: "의류청정기", category: "의류관리기", x: 29, y: 43, room: "bedroom" },
    { id: "bidet", name: "비데", category: "비데", x: 37, y: 41, room: "bathroom" },
    { id: "softener", name: "연수기", category: "연수기", x: 40, y: 36, room: "bathroom" },
    { id: "massage", name: "안마의자", category: "안마의자", x: 64, y: 52, room: "living" },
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
  const pins = FLOORPLAN_PINS[housingTypeId] ?? FLOORPLAN_PINS.apt84 ?? [];
  const floorplanImg =
    housingTypeId === "studio"
      ? "/assets/plan_studio_padded.jpg"
      : housingTypeId === "tworoom"
      ? "/assets/plan_tworoom_padded.jpg"
      : "/assets/plan_84a_padded.jpg";

  return (
    <div className="floorplan-view-container">
      <div className="floorplan-header-badge">
        <div className="floorplan-badge-icon">📖</div>
        <div>
          <strong>{t("showroom.floorplan.title")}</strong>
          <span>{t("showroom.floorplan.hint")}</span>
        </div>
      </div>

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

      <div className="floorplan-stage">
        <img src={floorplanImg} alt={t("a11y.showroom.floorplanAlt")} className="floorplan-img" />

        {pins.map((pin) => {
          const item = APPLIANCE_LINEUP.find((a) => a.id === pin.id) ?? {
            id: pin.id,
            name: pin.name,
            category: pin.category,
            icon: "/products/coway_purifier.png",
            room: pin.room,
          };
          return (
            <button
              key={pin.id}
              type="button"
              className="floorplan-pin"
              style={{ left: `${pin.x}%`, top: `${pin.y}%` }}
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
    </div>
  );
}

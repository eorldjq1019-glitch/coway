import { Input } from "@/components/ui/input";
import type { ProductFormData } from "./AdminProductFormTypes";
import { SIZE_SCALE_MIN, SIZE_SCALE_MAX, clampSizeScale } from "@shared/sceneAnchorTypes";
import { LEGACY_SHOWROOM_TEXTS } from "@/lib/legacyShowroomTexts";

interface Props {
  formData: ProductFormData;
  update: <K extends keyof ProductFormData>(key: K, value: ProductFormData[K]) => void;
}

export function AdminProductFormPlacement({ formData, update }: Props) {
  return (
    <section className="form-section">
      <h4>배치 및 전력 사양</h4>
      <div className="form-row-2">
        <label>
          <span>배치 설명 라벨</span>
          <Input value={formData.placementLabel} onChange={(e) => update("placementLabel", e.target.value)} placeholder="예: 싱크대 상판 위" />
        </label>
        <label className="size-scale-field">
          <span>실사 뷰 크기 미세조정 ({formData.sizeScale.toFixed(2)}배)</span>
          <input
            type="range"
            min={SIZE_SCALE_MIN}
            max={SIZE_SCALE_MAX}
            step={0.05}
            value={formData.sizeScale}
            onChange={(e) => update("sizeScale", clampSizeScale(Number(e.target.value)))}
            aria-label="실사 뷰 크기 배율"
          />
          <small>누끼 사진마다 여백이 달라 같은 규칙에서도 커 보이거나 작아 보입니다. 이 배율로 그 편차만 보정하세요. 놓이는 위치는 장면 편집기의 앵커가 정합니다.</small>
        </label>
      </div>
      <div className="form-row-3">
        <label>
          <span>소비전력 요약</span>
          <Input value={formData.powerConsumption} onChange={(e) => update("powerConsumption", e.target.value)} placeholder="예: 월 15.4 kWh" />
        </label>
        <label>
          <span>소비전력 수치</span>
          <Input type="number" value={formData.powerValue} onChange={(e) => update("powerValue", e.target.value === "" ? "" : Number(e.target.value))} placeholder="15" />
        </label>
        <label>
          <span>전력 단위</span>
          <select value={formData.powerUnit} onChange={(e) => update("powerUnit", e.target.value as "W" | "kWh/월" | "kWh/년" | "")}>
            <option value="">선택 안 함</option>
            <option value="W">W</option>
            <option value="kWh/월">kWh/월</option>
            <option value="kWh/년">kWh/년</option>
          </select>
        </label>
      </div>
      <label>
        <span>설치 조건</span>
        <Input value={formData.installationConditions} onChange={(e) => update("installationConditions", e.target.value)} placeholder="예: 원수 밸브 5m 이내, 타공 8mm" />
      </label>
      <p className="positions-hint">
        {LEGACY_SHOWROOM_TEXTS.placementHint}
      </p>
    </section>
  );
}

import { Input } from "@/components/ui/input";
import type { ProductFormData } from "./AdminProductFormTypes";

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
        <label>
          <span>크기 CSS</span>
          <Input value={formData.size} onChange={(e) => update("size", e.target.value)} placeholder="clamp(130px, 17vw, 260px)" />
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
      <div className="positions-grid">
        <span className="positions-title">마커 좌표 (Left % / Top %)</span>
        <div className="form-row-3">
          <label>
            <span>데스크톱 (L/T %)</span>
            <div className="pos-pair">
              <Input type="number" value={formData.desktopLeft} onChange={(e) => update("desktopLeft", Number(e.target.value))} placeholder="L" />
              <Input type="number" value={formData.desktopTop} onChange={(e) => update("desktopTop", Number(e.target.value))} placeholder="T" />
            </div>
          </label>
          <label>
            <span>태블릿 (L/T %)</span>
            <div className="pos-pair">
              <Input type="number" value={formData.tabletLeft} onChange={(e) => update("tabletLeft", Number(e.target.value))} placeholder="L" />
              <Input type="number" value={formData.tabletTop} onChange={(e) => update("tabletTop", Number(e.target.value))} placeholder="T" />
            </div>
          </label>
          <label>
            <span>모바일 (L/T %)</span>
            <div className="pos-pair">
              <Input type="number" value={formData.mobileLeft} onChange={(e) => update("mobileLeft", Number(e.target.value))} placeholder="L" />
              <Input type="number" value={formData.mobileTop} onChange={(e) => update("mobileTop", Number(e.target.value))} placeholder="T" />
            </div>
          </label>
        </div>
      </div>
    </section>
  );
}

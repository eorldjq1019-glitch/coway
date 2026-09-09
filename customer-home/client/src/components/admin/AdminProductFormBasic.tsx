import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Wand2, Sparkles, Home } from "lucide-react";
import { AdminProductImageUpload } from "./AdminProductImageUpload";
import { AdminImageStudioModal } from "./studio/AdminImageStudioModal";
import { SCENE_OPTIONS, type ProductFormData } from "./AdminProductFormTypes";

interface Props {
  formData: ProductFormData;
  isEditing: boolean;
  update: <K extends keyof ProductFormData>(key: K, value: ProductFormData[K]) => void;
}

export function AdminProductFormBasic({ formData, isEditing, update }: Props) {
  const [studioOpen, setStudioOpen] = useState(false);

  // 태그 문자열에서 주거 형태 체크 여부 판별
  const currentTags = formData.tags ? formData.tags.split(",").map(t => t.trim()) : [];
  const hasStudio = currentTags.includes("원룸") || !formData.tags;
  const hasTwoRoom = currentTags.includes("투룸") || !formData.tags;
  const hasApt84 = currentTags.includes("다가구") || !formData.tags;

  const toggleHousingTag = (tag: string, currentChecked: boolean) => {
    let tags = formData.tags ? formData.tags.split(",").map(t => t.trim()).filter(Boolean) : ["원룸", "투룸", "다가구"];
    if (currentChecked) {
      tags = tags.filter(t => t !== tag);
    } else {
      if (!tags.includes(tag)) tags.push(tag);
    }
    update("tags", tags.join(", "));
  };

  return (
    <>
      <section className="form-section">
        <h4>기본 정보</h4>
        <div className="form-row-2">
          <label>
            <span>제품 고유 ID *</span>
            <Input value={formData.id} onChange={(e) => update("id", e.target.value)} placeholder="예: icon-water-purifier-2" disabled={isEditing} required />
          </label>
          <label>
            <span>장면 (Scene) *</span>
            <select value={formData.sceneId} onChange={(e) => update("sceneId", e.target.value)}>
              {SCENE_OPTIONS.map((sc) => (<option key={sc.id} value={sc.id}>{sc.label}</option>))}
            </select>
          </label>
        </div>
        <div className="form-row-2">
          <label>
            <span>제품명 *</span>
            <Input value={formData.name} onChange={(e) => update("name", e.target.value)} placeholder="예: 아이콘 정수기 2" required />
          </label>
          <label>
            <span>카테고리 *</span>
            <Input value={formData.category} onChange={(e) => update("category", e.target.value)} placeholder="예: 정수기" required />
          </label>
        </div>
        <div className="form-row-2">
          <label>
            <span>모델 설명 *</span>
            <Input value={formData.model} onChange={(e) => update("model", e.target.value)} placeholder="예: Coway Water Care · 샴페인 골드" required />
          </label>
          <label>
            <span>제조사 모델번호</span>
            <Input value={formData.manufacturerModelNumber} onChange={(e) => update("manufacturerModelNumber", e.target.value)} placeholder="예: CHP-7211N" />
          </label>
        </div>

        {/* 주거 형태 타겟팅 체크박스 */}
        <div style={{ background: "rgba(5, 150, 105, 0.1)", border: "1px solid rgba(52, 211, 153, 0.3)", borderRadius: "8px", padding: "10px 14px", marginTop: "10px" }}>
          <span style={{ fontSize: "11px", fontWeight: 800, color: "var(--admin-success)", display: "flex", alignItems: "center", gap: "5px", marginBottom: "8px" }}>
            <Home size={13} /> 추천 주거 형태 타겟팅 (체크박스 선택)
          </span>
          <div style={{ display: "flex", gap: "16px", fontSize: "12px", color: "var(--admin-bg)" }}>
            <label style={{ display: "flex", alignItems: "center", gap: "6px", cursor: "pointer" }}>
              <input type="checkbox" checked={hasStudio} onChange={() => toggleHousingTag("원룸", hasStudio)} />
              <span>원룸 (35m²)</span>
            </label>
            <label style={{ display: "flex", alignItems: "center", gap: "6px", cursor: "pointer" }}>
              <input type="checkbox" checked={hasTwoRoom} onChange={() => toggleHousingTag("투룸", hasTwoRoom)} />
              <span>투룸 (59m²)</span>
            </label>
            <label style={{ display: "flex", alignItems: "center", gap: "6px", cursor: "pointer" }}>
              <input type="checkbox" checked={hasApt84} onChange={() => toggleHousingTag("다가구", hasApt84)} />
              <span>다가구 (84m²)</span>
            </label>
          </div>
        </div>

        <div className="form-row-3" style={{ marginTop: "10px" }}>
          <label>
            <span>대표 배지</span>
            <select value={formData.badge} onChange={(e) => update("badge", e.target.value as "추천" | "베스트" | "")}>
              <option value="">없음</option>
              <option value="추천">추천</option>
              <option value="베스트">베스트</option>
            </select>
          </label>
          <label>
            <span>정렬 순서</span>
            <Input type="number" value={formData.sortOrder} onChange={(e) => update("sortOrder", Number(e.target.value))} />
          </label>
          <label className="checkbox-label">
            <input type="checkbox" checked={formData.visible} onChange={(e) => update("visible", e.target.checked)} />
            <span>고객 쇼룸에 즉시 공개</span>
          </label>
        </div>

        {/* 제품 치수 입력 3칸 */}
        <div style={{ marginTop: "10px", padding: "8px 12px", border: "1px solid rgba(255,255,255,0.1)", borderRadius: "8px", background: "rgba(0,0,0,0.2)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px" }}>
            <span style={{ fontSize: "11px", fontWeight: 700, color: "var(--admin-bg)" }}>제품 크기 (mm)</span>
            <span style={{ fontSize: "11px", color: "var(--admin-text-muted)" }}>치수를 넣으면 고객이 실제 크기로 볼 수 있습니다</span>
          </div>
          <div className="form-row-3">
            <label>
              <span>가로 (widthMm)</span>
              <Input
                type="number"
                value={(formData as any).dimensions?.widthMm ?? ""}
                onChange={(e) => {
                  const val = e.target.value === "" ? undefined : Math.max(0, Number(e.target.value));
                  update("dimensions" as any, { ...(formData as any).dimensions, widthMm: val });
                }}
                placeholder="예: 180"
              />
            </label>
            <label>
              <span>깊이 (depthMm)</span>
              <Input
                type="number"
                value={(formData as any).dimensions?.depthMm ?? ""}
                onChange={(e) => {
                  const val = e.target.value === "" ? undefined : Math.max(0, Number(e.target.value));
                  update("dimensions" as any, { ...(formData as any).dimensions, depthMm: val });
                }}
                placeholder="예: 340"
              />
            </label>
            <label>
              <span>높이 (heightMm)</span>
              <Input
                type="number"
                value={(formData as any).dimensions?.heightMm ?? ""}
                onChange={(e) => {
                  const val = e.target.value === "" ? undefined : Math.max(0, Number(e.target.value));
                  update("dimensions" as any, { ...(formData as any).dimensions, heightMm: val });
                }}
                placeholder="예: 385"
              />
            </label>
          </div>
        </div>
      </section>

      <section className="form-section">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
          <h4 style={{ margin: 0 }}>이미지 및 공간 합성</h4>
          <button
            type="button"
            onClick={() => setStudioOpen(true)}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "6px",
              background: "linear-gradient(135deg, #059669 0%, var(--admin-success) 100%)",
              color: "#fff",
              border: "none",
              padding: "6px 12px",
              borderRadius: "6px",
              fontSize: "11px",
              fontWeight: 800,
              cursor: "pointer",
            }}
          >
            <Wand2 size={13} /> AI 공간 합성 스튜디오 열기
          </button>
        </div>

        <AdminProductImageUpload
          entityId={formData.id}
          currentImage={formData.image}
          onImageChange={(url) => update("image", url)}
        />
        <label className="url-manual-input">
          <span>이미지 경로 / URL 직접 입력</span>
          <Input value={formData.image} onChange={(e) => update("image", e.target.value)} placeholder="/assets/... 또는 https://..." required />
        </label>
      </section>

      <AdminImageStudioModal
        isOpen={studioOpen}
        onClose={() => setStudioOpen(false)}
        productImage={formData.image}
        onSaveComposedImage={(url) => update("image", url)}
      />
    </>
  );
}

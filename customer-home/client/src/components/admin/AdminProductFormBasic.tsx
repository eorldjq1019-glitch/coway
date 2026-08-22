import { Input } from "@/components/ui/input";
import { AdminProductImageUpload } from "./AdminProductImageUpload";
import { SCENE_OPTIONS, type ProductFormData } from "./AdminProductFormTypes";

interface Props {
  formData: ProductFormData;
  isEditing: boolean;
  update: <K extends keyof ProductFormData>(key: K, value: ProductFormData[K]) => void;
}

export function AdminProductFormBasic({ formData, isEditing, update }: Props) {
  return (
    <>
      <section className="form-section">
        <h4>기본 정보</h4>
        <div className="form-row-2">
          <label>
            <span>제품 고유 ID *</span>
            <Input
              value={formData.id}
              onChange={(e) => update("id", e.target.value)}
              placeholder="예: icon-water-purifier-2"
              disabled={isEditing}
              required
            />
          </label>
          <label>
            <span>장면 (Scene) *</span>
            <select value={formData.sceneId} onChange={(e) => update("sceneId", e.target.value)}>
              {SCENE_OPTIONS.map((sc) => (
                <option key={sc.id} value={sc.id}>{sc.label}</option>
              ))}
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
        <div className="form-row-3">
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
      </section>

      <section className="form-section">
        <h4>이미지 및 미디어</h4>
        <AdminProductImageUpload
          entityId={formData.id}
          currentImage={formData.image}
          onImageChange={(url) => update("image", url)}
        />
        <label className="url-manual-input">
          <span>이미지 경로 / URL 직접 입력</span>
          <Input value={formData.image} onChange={(e) => update("image", e.target.value)} placeholder="/manus-storage/... 또는 https://..." required />
        </label>
      </section>
    </>
  );
}

import { useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { Input } from "@/components/ui/input";
import { SCENE_OPTIONS, type ProductFormData } from "./AdminProductFormTypes";
import { LEGACY_SCENE_TEXTS } from "@/lib/adminNavGroups";
import { AdminProductSceneImagesTab } from "./AdminProductSceneImagesTab";

interface Props {
  formData: ProductFormData;
  update: <K extends keyof ProductFormData>(key: K, value: ProductFormData[K]) => void;
  isEditing?: boolean;
  onUploadingChange?: (uploading: boolean) => void;
}

export function AdminLegacySceneFields({
  formData,
  update,
  isEditing = false,
  onUploadingChange,
}: Props) {
  const [isOpen, setIsOpen] = useState(Boolean(formData.sceneId));

  return (
    <div className="border border-[var(--admin-card-border)] rounded-lg bg-[var(--admin-card-bg)] overflow-hidden">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="w-full flex items-center justify-between p-3 text-xs font-semibold text-[var(--admin-text-main)] hover:bg-[var(--admin-bg)] transition-colors"
      >
        <span className="flex items-center gap-2">
          {isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
          <span>{LEGACY_SCENE_TEXTS.sectionTitle}</span>
        </span>
        <span className="text-[11px] text-[var(--admin-text-muted)] font-normal">
          {formData.sceneId ? formData.sceneId : LEGACY_SCENE_TEXTS.noneOption}
        </span>
      </button>

      {isOpen && (
        <div className="p-4 pt-2 border-t border-[var(--admin-card-border)] space-y-4 text-xs">
          <div>
            <label className="block mb-1 font-medium text-[var(--admin-text-main)]">
              {LEGACY_SCENE_TEXTS.sceneLabel}
            </label>
            <select
              value={formData.sceneId || ""}
              onChange={(e) => update("sceneId", e.target.value)}
              className="w-full h-8 px-2 rounded border border-[var(--admin-card-border)] bg-[var(--admin-bg)] text-xs text-[var(--admin-text-main)]"
            >
              <option value="">{LEGACY_SCENE_TEXTS.noneOption}</option>
              {SCENE_OPTIONS.map((sc) => (
                <option key={sc.id} value={sc.id}>
                  {sc.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="mb-2 font-medium text-[var(--admin-text-main)]">
              {LEGACY_SCENE_TEXTS.coordinatesTitle}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="p-2 rounded border border-[var(--admin-card-border)] bg-[var(--admin-bg)] space-y-1">
                <span className="text-[11px] text-[var(--admin-text-muted)] font-semibold block">
                  {LEGACY_SCENE_TEXTS.desktop}
                </span>
                <div className="flex gap-2">
                  <Input
                    type="number"
                    value={formData.desktopLeft}
                    onChange={(e) => update("desktopLeft", Number(e.target.value))}
                    placeholder={LEGACY_SCENE_TEXTS.left}
                    className="h-7 text-xs"
                  />
                  <Input
                    type="number"
                    value={formData.desktopTop}
                    onChange={(e) => update("desktopTop", Number(e.target.value))}
                    placeholder={LEGACY_SCENE_TEXTS.top}
                    className="h-7 text-xs"
                  />
                </div>
              </div>

              <div className="p-2 rounded border border-[var(--admin-card-border)] bg-[var(--admin-bg)] space-y-1">
                <span className="text-[11px] text-[var(--admin-text-muted)] font-semibold block">
                  {LEGACY_SCENE_TEXTS.tablet}
                </span>
                <div className="flex gap-2">
                  <Input
                    type="number"
                    value={formData.tabletLeft}
                    onChange={(e) => update("tabletLeft", Number(e.target.value))}
                    placeholder={LEGACY_SCENE_TEXTS.left}
                    className="h-7 text-xs"
                  />
                  <Input
                    type="number"
                    value={formData.tabletTop}
                    onChange={(e) => update("tabletTop", Number(e.target.value))}
                    placeholder={LEGACY_SCENE_TEXTS.top}
                    className="h-7 text-xs"
                  />
                </div>
              </div>

              <div className="p-2 rounded border border-[var(--admin-card-border)] bg-[var(--admin-bg)] space-y-1">
                <span className="text-[11px] text-[var(--admin-text-muted)] font-semibold block">
                  {LEGACY_SCENE_TEXTS.mobile}
                </span>
                <div className="flex gap-2">
                  <Input
                    type="number"
                    value={formData.mobileLeft}
                    onChange={(e) => update("mobileLeft", Number(e.target.value))}
                    placeholder={LEGACY_SCENE_TEXTS.left}
                    className="h-7 text-xs"
                  />
                  <Input
                    type="number"
                    value={formData.mobileTop}
                    onChange={(e) => update("mobileTop", Number(e.target.value))}
                    placeholder={LEGACY_SCENE_TEXTS.top}
                    className="h-7 text-xs"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="pt-2 border-t border-[var(--admin-card-border)]">
            <AdminProductSceneImagesTab
              productId={isEditing ? formData.id : ""}
              isEditing={isEditing}
              variants={formData.variants || []}
              sceneImages={formData.sceneImages || {}}
              category={formData.category}
              onChange={(s) => update("sceneImages", s)}
              onUploadingChange={onUploadingChange}
            />
          </div>
        </div>
      )}
    </div>
  );
}

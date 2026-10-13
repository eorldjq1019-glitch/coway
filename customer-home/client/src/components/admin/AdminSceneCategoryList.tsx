import { useState, useMemo, useEffect } from "react";
import { Plus, AlertTriangle, Trash2, Edit2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { trpc } from "@/lib/trpc";
import { HOUSING_IDS } from "@shared/sceneAnchorTypes";
import { mergeCategories, hasBackground, type SceneCategory } from "@shared/sceneCategoryTypes";
import { VALID_ROOM_KEYS } from "@/components/home/1an/realsceneTypes";
import { HOUSING_LABELS, SLUG_LABELS, useSceneAnchorSlugs } from "./sceneAnchorEditorData";
import { ConfirmActionDialog } from "./ConfirmActionDialog";
import { CONFIRM_TEXT } from "@/lib/confirmTexts";

export interface AdminSceneCategoryListProps {
  housing: string;
  onSelectHousing: (housing: string) => void;
  selectedSlug: string;
  onSelectSlug: (slug: string) => void;
  savedKeys: Set<string>;
}

export function AdminSceneCategoryList({
  housing,
  onSelectHousing,
  selectedSlug,
  onSelectSlug,
  savedKeys,
}: AdminSceneCategoryListProps) {
  const utils = trpc.useUtils();
  const codeSlugs = useSceneAnchorSlugs();
  const dbCategories = trpc.sceneAnchors.categories.useQuery(undefined, { staleTime: 10_000 });

  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<"add" | "edit">("add");
  const [formSlug, setFormSlug] = useState("");
  const [formLabel, setFormLabel] = useState("");
  const [formOrder, setFormOrder] = useState(10);
  const [pendingDelete, setPendingDelete] = useState<{ slug: string; label: string } | null>(null);

  const categories = useMemo(
    () => mergeCategories(codeSlugs, dbCategories.data ?? [], SLUG_LABELS),
    [codeSlugs, dbCategories.data],
  );

  const saveMutation = trpc.sceneAnchors.saveCategory.useMutation({
    onSuccess: async () => {
      toast.success("카테고리를 저장했습니다.");
      await utils.sceneAnchors.categories.invalidate();
      setModalOpen(false);
    },
    onError: (e) => toast.error(e.message || "카테고리 저장에 실패했습니다."),
  });

  useEffect(() => {
    if (!modalOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !saveMutation.isPending) setModalOpen(false);
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [modalOpen, saveMutation.isPending]);

  const deleteMutation = trpc.sceneAnchors.deleteCategory.useMutation({
    onSuccess: async (res) => {
      toast.success(res.softDeleted ? "저장된 앵커가 있어 비활성화되었습니다." : "카테고리가 삭제되었습니다.");
      await utils.sceneAnchors.categories.invalidate();
    },
    onError: (e) => toast.error(e.message || "삭제 실패"),
  });

  const openAddModal = () => {
    setModalMode("add");
    setFormSlug("");
    setFormLabel("");
    setFormOrder((categories.length + 1) * 10);
    setModalOpen(true);
  };

  const openEditModal = (cat: SceneCategory, e: React.MouseEvent) => {
    e.stopPropagation();
    setModalMode("edit");
    setFormSlug(cat.slug);
    setFormLabel(cat.label);
    setFormOrder(cat.order);
    setModalOpen(true);
  };

  const handleDelete = (slug: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setPendingDelete({ slug, label: categories.find((c) => c.slug === slug)?.label ?? slug });
  };

  const formHasBg = formSlug.trim() ? hasBackground(housing, formSlug.trim(), VALID_ROOM_KEYS) : true;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const slug = formSlug.trim().toLowerCase();
    const label = formLabel.trim();
    if (!slug || !label) return toast.error("슬러그와 라벨을 입력해주세요.");
    saveMutation.mutate({ slug, label, order: Number(formOrder) || 0, active: true });
  };

  return (
    <aside className="scene-category-list-pane">
      <div className="category-pane-header">
        <span className="category-pane-eyebrow">주거형 선택</span>
        <div className="housing-tabs-bar">
          {HOUSING_IDS.map((id) => (
            <button key={id} type="button" className={cn("housing-tab-btn", id === housing && "is-active")} onClick={() => onSelectHousing(id)}>
              {HOUSING_LABELS[id]}
            </button>
          ))}
        </div>
      </div>

      <div className="category-items-container">
        <div className="category-items-header"><span>카테고리 목록</span><small>{categories.length}종</small></div>
        <div className="category-scroll-list">
          {categories.map((cat) => {
            const isSaved = savedKeys.has(`${housing}-${cat.slug}`);
            const hasBg = hasBackground(housing, cat.slug, VALID_ROOM_KEYS);
            return (
              <div key={cat.slug} className={cn("category-row-item", cat.slug === selectedSlug && "is-selected")} onClick={() => onSelectSlug(cat.slug)}>
                <div className="category-row-main">
                  <div className="category-row-title">
                    <strong>{cat.label}</strong>
                    {!cat.active && <span className="cat-inactive-badge">비활성</span>}
                    {!hasBg && <span className="cat-no-bg-badge" title="배경 없음"><AlertTriangle size={12} /> 배경없음</span>}
                  </div>
                  <div className="category-row-slug"><code data-user-content="true">{cat.slug}</code>{isSaved && <span className="cat-saved-dot" title="저장된 앵커 있음" />}</div>
                </div>
                <div className="category-row-actions">
                  <button type="button" onClick={(e) => openEditModal(cat, e)} title="수정" aria-label="수정"><Edit2 size={13} /></button>
                  <button type="button" onClick={(e) => handleDelete(cat.slug, e)} title="삭제" aria-label="삭제"><Trash2 size={13} /></button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="category-pane-footer">
        <Button size="sm" variant="outline" className="w-full" onClick={openAddModal}><Plus size={14} /> 카테고리 추가</Button>
      </div>

      {modalOpen && (
        <div className="category-modal-backdrop" onClick={() => setModalOpen(false)}>
          <div className="category-modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="category-modal-head">
              <strong>{modalMode === "add" ? "새 카테고리 추가" : "카테고리 수정"}</strong>
              <button type="button" onClick={() => setModalOpen(false)} aria-label="닫기"><X size={15} /></button>
            </div>
            <form onSubmit={handleSubmit} className="category-modal-form">
              <label><span>라벨 (화면 표시 이름)</span><Input value={formLabel} onChange={(e) => setFormLabel(e.target.value)} placeholder="예: 살균비데" maxLength={30} required /></label>
              <label><span>고유 슬러그 (영문 소문자, 대시)</span><Input value={formSlug} onChange={(e) => setFormSlug(e.target.value)} placeholder="예: bidet-pro" disabled={modalMode === "edit"} pattern="^[a-z][a-z0-9-]{1,40}$" required /></label>
              <label><span>정렬 순서</span><Input type="number" min={0} value={formOrder} onChange={(e) => setFormOrder(Number(e.target.value))} required /></label>
              {!formHasBg && (
                <div className="cat-no-bg-warning">
                  <AlertTriangle size={15} /><span>이 주거형에 배경 이미지가 없습니다. 고객 화면에 정수기 주방 배경이 대신 나옵니다.</span>
                </div>
              )}
              <div className="category-modal-actions">
                <Button type="button" variant="outline" size="sm" onClick={() => setModalOpen(false)}>취소</Button>
                <Button type="submit" size="sm" disabled={saveMutation.isPending}>{saveMutation.isPending ? "저장 중" : "저장"}</Button>
              </div>
            </form>
          </div>
        </div>
      )}
      <ConfirmActionDialog
        open={!!pendingDelete}
        onOpenChange={(o) => !o && setPendingDelete(null)}
        {...CONFIRM_TEXT.sceneCategoryDelete(pendingDelete?.label ?? "")}
        cancelLabel={CONFIRM_TEXT.cancel}
        pending={deleteMutation.isPending}
        onConfirm={() => {
          if (pendingDelete) deleteMutation.mutate({ slug: pendingDelete.slug });
          setPendingDelete(null);
        }}
      />
    </aside>
  );
}

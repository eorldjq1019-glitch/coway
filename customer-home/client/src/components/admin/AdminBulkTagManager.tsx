import { useState, useMemo } from "react";
import { toast } from "sonner";
import { Plus, Trash2, CheckSquare, Square, Layers, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { trpc } from "@/lib/trpc";
import { ConfirmActionDialog } from "./ConfirmActionDialog";
import { CONFIRM_TEXT } from "@/lib/confirmTexts";
import "./AdminBulkTagManager.css";

interface Props {
  tags: Array<{ id: string | number; slug: string; label: string; active?: number }>;
}

const CATEGORIES = ["정수기", "공기청정기", "비데", "매트리스", "안마의자"];

export function AdminBulkTagManager({ tags }: Props) {
  const [selectedTag, setSelectedTag] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [pendingMode, setPendingMode] = useState<"add" | "remove" | null>(null);

  const utils = trpc.useUtils();
  const productsQuery = trpc.products.adminList.useQuery(undefined, { retry: false });

  const bulkMutation = trpc.products.bulkUpdateTags.useMutation({
    onSuccess: (res, vars) => {
      toast.success(`${res.count}개 제품에 태그가 ${vars.mode === "add" ? "부여" : "제거"}되었습니다.`);
      utils.products.adminList.invalidate();
      setSelectedIds([]);
    },
    onError: (err) => toast.error(err.message || "태그 일괄 변경 실패."),
  });

  const products = productsQuery.data ?? [];
  const filteredProducts = useMemo(() => {
    if (!search.trim()) return products;
    const q = search.toLowerCase();
    return products.filter((p) => p.name.toLowerCase().includes(q) || p.model.toLowerCase().includes(q) || p.category.toLowerCase().includes(q));
  }, [products, search]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]));
  };

  const selectByCategory = (category: string) => {
    const ids = products.filter((p) => p.category === category).map((p) => p.id);
    setSelectedIds(ids);
    toast.info(`[${category}] 카테고리 ${ids.length}개 제품이 선택되었습니다.`);
  };

  const handleApply = (mode: "add" | "remove") => {
    if (!selectedTag || !selectedIds.length) return;
    setPendingMode(mode);
  };

  const activeTags = tags.filter((t) => t.active !== 0);

  return (
    <section className="admin-bulk-tag-card">
      <div className="admin-bulk-toolbar">
        <div>
          <strong style={{ fontSize: "14px", color: "var(--admin-text-main)", display: "flex", alignItems: "center", gap: "6px" }}>
            <Layers size={16} color="var(--admin-accent-text)" /> 제품 태그 일괄 배치 관리자
          </strong>
          <small style={{ color: "var(--admin-text-muted)" }}>제품을 다중 선택하여 태그를 서버 DB에 원자적으로 일괄 부여/제거합니다.</small>
        </div>

        <div className="admin-bulk-actions">
          <select
            value={selectedTag}
            onChange={(e) => setSelectedTag(e.target.value)}
            style={{ padding: "6px 10px", borderRadius: "6px", border: "1px solid var(--admin-card-border)", fontSize: "12px", fontWeight: 600 }}
          >
            <option value="">적용할 태그 선택</option>
            {activeTags.map((t) => (
              <option key={t.slug} value={t.slug}>{t.label} ({t.slug})</option>
            ))}
          </select>

          <Button size="sm" onClick={() => handleApply("add")} disabled={!selectedTag || !selectedIds.length || bulkMutation.isPending}>
            <Plus size={13} className="mr-1" /> 선택 {selectedIds.length}개에 태그 부여
          </Button>

          <Button size="sm" variant="outline" onClick={() => handleApply("remove")} disabled={!selectedTag || !selectedIds.length || bulkMutation.isPending}>
            <Trash2 size={13} className="mr-1" /> 선택에서 태그 제거
          </Button>
        </div>
      </div>

      {/* 카테고리 퀵 선택 칩 & 검색 */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px", gap: "10px", flexWrap: "wrap" }}>
        <div style={{ display: "flex", gap: "6px", alignItems: "center", flexWrap: "wrap" }}>
          <Button size="sm" variant="ghost" onClick={() => setSelectedIds(filteredProducts.map((p) => p.id))} style={{ fontSize: "11px", height: "26px" }}>전체 선택</Button>
          <Button size="sm" variant="ghost" onClick={() => setSelectedIds([])} style={{ fontSize: "11px", height: "26px" }}>선택 해제</Button>
          <span style={{ fontSize: "11px", color: "var(--admin-text-muted)" }} aria-hidden="true">|</span>
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => selectByCategory(cat)}
              style={{ fontSize: "11px", padding: "2px 8px", borderRadius: "12px", border: "1px solid var(--admin-card-border)", background: "var(--admin-bg)", cursor: "pointer", color: "var(--admin-text-main)", fontWeight: 600 }}
            >
              {cat}만 선택
            </button>
          ))}
        </div>

        <div style={{ width: "200px" }}>
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="제품명 검색..." style={{ height: "28px", fontSize: "11px" }} />
        </div>
      </div>

      <div className="admin-bulk-grid">
        {filteredProducts.map((p) => {
          const isSelected = selectedIds.includes(p.id);
          return (
            <div key={p.id} className={`admin-bulk-item ${isSelected ? "is-selected" : ""}`} onClick={() => toggleSelect(p.id)}>
              {isSelected ? <CheckSquare size={16} color="var(--admin-accent-text)" /> : <Square size={16} color="var(--admin-text-muted)" />}
              <img src={p.image || "/images/placeholder.webp"} alt={p.name} className="admin-bulk-thumb" />
              <div className="admin-bulk-info">
                <span className="admin-bulk-name">{p.name}</span>
                <div className="admin-bulk-tags">
                  {(p.tags ?? []).map((t) => (
                    <span key={t} className="admin-bulk-tag-pill" data-user-content="true">{t}</span>
                  ))}
                  {!(p.tags?.length) && <span style={{ fontSize: "10px", color: "var(--admin-text-muted)" }}>태그 없음</span>}
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <ConfirmActionDialog
        open={!!pendingMode}
        onOpenChange={(o) => !o && setPendingMode(null)}
        {...CONFIRM_TEXT.bulkTag(pendingMode ?? "add", selectedIds.length, tags.find((t) => t.slug === selectedTag)?.label ?? selectedTag)}
        cancelLabel={CONFIRM_TEXT.cancel}
        pending={bulkMutation.isPending}
        onConfirm={() => {
          if (pendingMode) bulkMutation.mutate({ productIds: selectedIds, tagSlug: selectedTag, mode: pendingMode });
          setPendingMode(null);
        }}
      />
    </section>
  );
}

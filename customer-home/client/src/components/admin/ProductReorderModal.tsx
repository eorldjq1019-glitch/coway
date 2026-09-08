import { useState, useEffect } from "react";
import { ArrowDown, ArrowUp, GripVertical, Check, X, ArrowUpDown, Loader2 } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

interface ReorderItem { id: string; name: string; category: string; sortOrder: number; }
interface Props { open: boolean; onClose: () => void; products: ReorderItem[]; }

export function ProductReorderModal({ open, onClose, products: initialProducts }: Props) {
  const [items, setItems] = useState<ReorderItem[]>([]);
  const [draggedIdx, setDraggedIdx] = useState<number | null>(null);
  const utils = trpc.useUtils();
  const reorderMutation = trpc.products.reorder.useMutation({
    onSuccess: () => {
      toast.success("제품 정렬 순서가 저장되었습니다.");
      utils.products.adminList.invalidate();
      utils.products.published.invalidate();
      onClose();
    },
    onError: (err) => toast.error(err.message || "정렬 순서 저장 실패."),
  });

  useEffect(() => {
    if (open) setItems([...initialProducts].sort((a, b) => a.sortOrder - b.sortOrder));
  }, [open, initialProducts]);

  if (!open) return null;

  const moveItem = (index: number, direction: "up" | "down") => {
    const target = direction === "up" ? index - 1 : index + 1;
    if (target < 0 || target >= items.length) return;
    const next = [...items];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    setItems(next);
  };

  const handleDragOver = (e: React.DragEvent, targetIdx: number) => {
    e.preventDefault();
    if (draggedIdx === null || draggedIdx === targetIdx) return;
    const next = [...items];
    const [moved] = next.splice(draggedIdx, 1);
    next.splice(targetIdx, 0, moved);
    setDraggedIdx(targetIdx);
    setItems(next);
  };

  const handleSave = () => {
    reorderMutation.mutate({ items: items.map((it, idx) => ({ id: it.id, sortOrder: idx + 1 })) });
  };

  return (
    <div style={{ position: "fixed", inset: 0, backgroundColor: "rgba(0,0,0,0.5)", backdropFilter: "blur(4px)", zIndex: 9999, display: "flex", alignItems: "center", justifyContent: "center", padding: "16px" }} onClick={onClose}>
      <div style={{ backgroundColor: "var(--admin-card)", borderRadius: "12px", maxWidth: "480px", width: "100%", maxHeight: "85vh", display: "flex", flexDirection: "column", boxShadow: "0 20px 25px -5px rgba(0,0,0,0.1)", overflow: "hidden" }} onClick={(e) => e.stopPropagation()}>
        <header style={{ padding: "14px 18px", borderBottom: "1px solid #e5e7eb", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <ArrowUpDown size={18} style={{ color: "var(--admin-accent-text)" }} />
            <h2 style={{ fontSize: "15px", fontWeight: 700, margin: 0, color: "var(--admin-text-main)" }}>카탈로그 제품 순서 변경</h2>
          </div>
          <Button variant="ghost" size="sm" onClick={onClose}><X size={16} /></Button>
        </header>
        <div style={{ padding: "14px 18px", overflowY: "auto", flex: 1 }}>
          <p style={{ fontSize: "12px", color: "var(--admin-text-muted)", margin: "0 0 12px 0" }}>드래그하거나 화살표를 눌러 표시 순서를 조정하세요.</p>
          <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
            {items.map((item, idx) => (
              <div key={item.id} draggable onDragStart={() => setDraggedIdx(idx)} onDragOver={(e) => handleDragOver(e, idx)}
                style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "8px 12px", borderRadius: "8px", border: "1px solid #e5e7eb", backgroundColor: draggedIdx === idx ? "var(--admin-warning-soft)" : "var(--admin-bg)", cursor: "grab" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <GripVertical size={16} style={{ color: "var(--admin-text-muted)" }} />
                  <span style={{ fontSize: "12px", fontWeight: 700, color: "var(--admin-accent-text)", width: "22px" }}>#{idx + 1}</span>
                  <div>
                    <div style={{ fontSize: "13px", fontWeight: 600, color: "var(--admin-text-main)" }}>{item.name}</div>
                    <div style={{ fontSize: "11px", color: "var(--admin-text-muted)" }}>{item.category}</div>
                  </div>
                </div>
                <div style={{ display: "flex", gap: "4px" }}>
                  <Button variant="ghost" size="sm" style={{ height: "26px", width: "26px", padding: 0 }} disabled={idx === 0} onClick={() => moveItem(idx, "up")}><ArrowUp size={14} /></Button>
                  <Button variant="ghost" size="sm" style={{ height: "26px", width: "26px", padding: 0 }} disabled={idx === items.length - 1} onClick={() => moveItem(idx, "down")}><ArrowDown size={14} /></Button>
                </div>
              </div>
            ))}
          </div>
        </div>
        <footer style={{ padding: "12px 18px", borderTop: "1px solid #e5e7eb", backgroundColor: "var(--admin-bg)", display: "flex", justifyContent: "flex-end", gap: "8px" }}>
          <Button variant="outline" size="sm" onClick={onClose} disabled={reorderMutation.isPending}>취소</Button>
          <Button size="sm" style={{ backgroundColor: "var(--admin-accent-text)", color: "#fff" }} onClick={handleSave} disabled={reorderMutation.isPending}>
            {reorderMutation.isPending ? <Loader2 size={14} className="animate-spin mr-1" /> : <Check size={14} className="mr-1" />} 순서 저장
          </Button>
        </footer>
      </div>
    </div>
  );
}

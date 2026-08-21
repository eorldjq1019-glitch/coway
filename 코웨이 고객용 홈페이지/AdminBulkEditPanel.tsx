import { useMemo, useState } from "react";
import { CheckSquare, DollarSign, Eye, EyeOff, ListChecks, Save, Search, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { applyCatalogBulkEdit, getStoredCatalog, initialCatalog, reorderCatalogProducts, saveStoredCatalog } from "@/lib/adminCatalog";
import "./AdminBulkEditPanel.css";

export default function AdminBulkEditPanel({ onToast }: { onToast?: (message: string, tone?: "success" | "error") => void }) {
  const [catalog, setCatalog] = useState(() => getStoredCatalog() ?? initialCatalog);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [priceMode, setPriceMode] = useState<"set" | "add">("set");
  const [priceValue, setPriceValue] = useState(0);
  const [visibility, setVisibility] = useState<"unchanged" | "visible" | "hidden">("unchanged");
  const [notice, setNotice] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [undoStack, setUndoStack] = useState<typeof initialCatalog[]>([]);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const selectedCount = selectedIds.length;
  const selectedProducts = useMemo(() => catalog.products.filter((product) => selectedIds.includes(product.id)), [catalog.products, selectedIds]);
  const filteredProducts = useMemo(() => { const query = search.trim().toLocaleLowerCase("ko-KR"); return catalog.products.filter((product) => !query || `${product.name} ${product.category}`.toLocaleLowerCase("ko-KR").includes(query)); }, [catalog.products, search]);

  const toggleAll = () => setSelectedIds(selectedCount === catalog.products.length ? [] : catalog.products.map((product) => product.id));
  const applyBulkEdit = () => {
    if (!selectedCount) { setNotice("먼저 수정할 제품을 선택하세요."); return; }
    const next = applyCatalogBulkEdit(catalog, selectedIds, { priceMode, priceValue, visibility });
    setUndoStack((stack) => [...stack.slice(-4), catalog]);
    saveStoredCatalog(next);
    setCatalog(next);
    const message = `${selectedCount}개 제품에 변경사항을 적용했습니다. 사용자 화면에 즉시 반영됩니다.`;
    setNotice(message);
    onToast?.(message, "success");
  };

  const undoLastEdit = () => {
    const previous = undoStack.at(-1);
    if (!previous) { setNotice("되돌릴 Bulk Edit 변경 내역이 없습니다."); return; }
    saveStoredCatalog(previous);
    setCatalog(previous);
    setUndoStack((stack) => stack.slice(0, -1));
    const message = "마지막 Bulk Edit 변경을 되돌렸습니다. 사용자 화면에도 반영되었습니다.";
    setNotice(message);
    onToast?.(message, "success");
  };

  const moveProduct = (fromId: string, toId: string) => {
    const next = reorderCatalogProducts(catalog, fromId, toId);
    if (next === catalog) return;
    setUndoStack((stack) => [...stack.slice(-4), catalog]);
    saveStoredCatalog(next);
    setCatalog(next);
    onToast?.("제품 순서를 저장했습니다.", "success");
  };

  return <section className="admin-bulk-panel"><div className="admin-bulk-heading"><div><div className="admin-section-label">BULK OPERATIONS</div><h2>제품 일괄 편집</h2><p>가격과 사용자 노출 상태를 여러 제품에 동시에 적용합니다.</p></div><ListChecks size={22} /></div><div className="admin-bulk-search"><Search size={15} /><Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="제품명 또는 카테고리 검색" aria-label="제품 검색" /></div><div className="admin-bulk-toolbar"><button onClick={toggleAll}><CheckSquare size={14} /> {selectedCount === catalog.products.length ? "전체 해제" : "전체 선택"}</button><span>{selectedCount}개 선택 · 드래그하거나 Alt+↑↓로 순서 변경</span></div><div className="admin-bulk-products">{filteredProducts.length ? filteredProducts.map((product) => <label className={selectedIds.includes(product.id) ? "is-selected" : ""} key={product.id} draggable onDragStart={() => setDraggedId(product.id)} onDragOver={(event) => event.preventDefault()} onDrop={() => { if (draggedId) moveProduct(draggedId, product.id); setDraggedId(null); }} onKeyDown={(event) => { if (event.altKey && event.key === "ArrowUp") { event.preventDefault(); const index = filteredProducts.findIndex((item) => item.id === product.id); if (index > 0) moveProduct(product.id, filteredProducts[index - 1].id); } if (event.altKey && event.key === "ArrowDown") { event.preventDefault(); const index = filteredProducts.findIndex((item) => item.id === product.id); if (index < filteredProducts.length - 1) moveProduct(product.id, filteredProducts[index + 1].id); } }}><input type="checkbox" checked={selectedIds.includes(product.id)} onChange={() => setSelectedIds((current) => current.includes(product.id) ? current.filter((id) => id !== product.id) : [...current, product.id])} /><img src={product.image} alt="" /><span><strong>{product.name}</strong><small>{product.category} · 월 {product.monthlyFee.toLocaleString("ko-KR")}원</small></span><i>{product.visible ? <Eye size={14} /> : <EyeOff size={14} />}</i></label>) : <div className="admin-bulk-empty">검색 결과가 없습니다. 제품명이나 카테고리를 바꿔 보세요.</div>}</div><div className="admin-bulk-form"><label>가격 변경 방식<Select value={priceMode} onValueChange={(value) => setPriceMode(value as "set" | "add")}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="set">가격을 지정 금액으로 설정</SelectItem><SelectItem value="add">현재 가격에 금액 더하기</SelectItem></SelectContent></Select></label><label><span>{priceMode === "set" ? "새 월 렌탈료" : "증감 금액"}</span><div className="admin-bulk-price-input"><DollarSign size={14} /><Input type="number" value={priceValue} onChange={(event) => setPriceValue(Number(event.target.value))} /></div></label><label>노출 상태<Select value={visibility} onValueChange={(value) => setVisibility(value as "unchanged" | "visible" | "hidden")}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="unchanged">현재 상태 유지</SelectItem><SelectItem value="visible">사용자 화면에 노출</SelectItem><SelectItem value="hidden">사용자 화면에서 숨김</SelectItem></SelectContent></Select></label></div><div className="admin-bulk-footer"><span>{notice ?? "적용 전 선택 항목과 변경 내용을 확인하세요."}</span><div className="admin-bulk-actions"><Button variant="outline" onClick={undoLastEdit} disabled={!undoStack.length}><Undo2 size={15} /> 실행 취소{undoStack.length ? ` (${undoStack.length})` : ""}</Button><Button onClick={applyBulkEdit} disabled={!selectedCount}><Save size={15} /> 선택 제품에 적용</Button></div></div></section>;
}

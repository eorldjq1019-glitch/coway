import React, { useState } from "react";
import { Plus, Trash2, Minus } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";

export interface ContractItemEdit {
  productId: string;
  name: string;
  qty: number;
}

export interface RewardContractItemsEditorProps {
  items: ContractItemEdit[];
  onChange: (items: ContractItemEdit[]) => void;
  disabled?: boolean;
}

export function RewardContractItemsEditor({ items, onChange, disabled }: RewardContractItemsEditorProps) {
  const productsQuery = trpc.products.adminList.useQuery(undefined, { retry: false });
  const allProducts = productsQuery.data ?? [];
  const [selectedPid, setSelectedPid] = useState<string>("");

  const updateQty = (index: number, newQty: number) => {
    if (newQty < 1 || newQty > 20) return;
    const next = [...items];
    next[index] = { ...next[index], qty: newQty };
    onChange(next);
  };

  const removeItem = (index: number) => {
    onChange(items.filter((_, idx) => idx !== index));
  };

  const addItem = () => {
    if (!selectedPid) return;
    const found = allProducts.find((p: any) => p.id === selectedPid);
    const prodName = found?.name || selectedPid;

    const existingIdx = items.findIndex((it) => it.productId === selectedPid);
    if (existingIdx >= 0) {
      const cur = items[existingIdx];
      if (cur.qty < 20) {
        updateQty(existingIdx, cur.qty + 1);
      }
    } else {
      if (items.length >= 20) return;
      onChange([...items, { productId: selectedPid, name: prodName, qty: 1 }]);
    }
    setSelectedPid("");
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span style={{ fontSize: "11px", fontWeight: 700, color: "var(--admin-text-main)" }}>
          계약 상품 목록 ({items.length}건)
        </span>
      </div>

      {items.length === 0 ? (
        <div style={{ padding: "8px", fontSize: "11px", color: "var(--admin-text-muted)", background: "var(--admin-bg)", borderRadius: "6px", border: "1px solid var(--admin-card-border)", textAlign: "center" }}>
          선택된 계약 상품이 없습니다.
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "4px", maxHeight: "160px", overflowY: "auto" }}>
          {items.map((it, idx) => (
            <div
              key={`${it.productId}-${idx}`}
              data-testid={`contract-item-${it.productId}`}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "4px 8px",
                background: "var(--admin-bg)",
                borderRadius: "6px",
                border: "1px solid var(--admin-card-border)",
                fontSize: "11px",
              }}
            >
              <div style={{ display: "flex", flexDirection: "column", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", flex: 1, marginRight: "8px" }}>
                <span style={{ fontWeight: 600, color: "var(--admin-text-main)" }}>{it.name || it.productId}</span>
                <span style={{ fontSize: "10px", color: "var(--admin-text-muted)" }}>{it.productId}</span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => updateQty(idx, it.qty - 1)}
                  disabled={disabled || it.qty <= 1}
                  style={{ width: "20px", height: "20px", padding: 0 }}
                  aria-label="수량 감소"
                >
                  <Minus size={10} />
                </Button>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={it.qty}
                  disabled={disabled}
                  onChange={(e) => {
                    const val = parseInt(e.target.value, 10);
                    if (!isNaN(val)) updateQty(idx, val);
                  }}
                  style={{
                    width: "36px",
                    height: "22px",
                    textAlign: "center",
                    fontSize: "11px",
                    borderRadius: "4px",
                    border: "1px solid var(--admin-card-border)",
                    background: "var(--admin-card)",
                    color: "var(--admin-text-main)",
                  }}
                  aria-label="수량"
                />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => updateQty(idx, it.qty + 1)}
                  disabled={disabled || it.qty >= 20}
                  style={{ width: "20px", height: "20px", padding: 0 }}
                  aria-label="수량 증가"
                >
                  <Plus size={10} />
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => removeItem(idx)}
                  disabled={disabled}
                  style={{ width: "20px", height: "20px", padding: 0, marginLeft: "4px", borderColor: "var(--admin-danger)", color: "var(--admin-danger-text)" }}
                  aria-label="상품 삭제"
                >
                  <Trash2 size={10} />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div style={{ display: "flex", gap: "6px", marginTop: "4px" }}>
        <select
          value={selectedPid}
          onChange={(e) => setSelectedPid(e.target.value)}
          disabled={disabled || items.length >= 20}
          style={{
            flex: 1,
            height: "28px",
            fontSize: "11px",
            borderRadius: "6px",
            border: "1px solid var(--admin-card-border)",
            background: "var(--admin-card)",
            color: "var(--admin-text-main)",
            padding: "0 6px",
          }}
          aria-label="추가할 상품 선택"
        >
          <option value="">상품을 검색하거나 선택하세요</option>
          {allProducts.map((p: any) => (
            <option key={p.id} value={p.id}>
              {p.name} ({p.id})
            </option>
          ))}
        </select>
        <Button
          type="button"
          size="sm"
          onClick={addItem}
          disabled={disabled || !selectedPid || items.length >= 20}
          style={{ height: "28px", fontSize: "11px", padding: "0 10px" }}
        >
          <Plus size={12} style={{ marginRight: "2px" }} /> 추가
        </Button>
      </div>
    </div>
  );
}

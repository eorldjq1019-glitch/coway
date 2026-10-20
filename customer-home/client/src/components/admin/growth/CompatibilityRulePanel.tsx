import React, { useState } from "react";
import { toast } from "sonner";
import { Layers3, Plus, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { trpc } from "@/lib/trpc";
import { GROWTH_TEXTS } from "./growthTexts";
import { RuleEditDialog, type RuleEditTarget } from "./RuleEditDialog";

interface Props {
  data: any[];
  onRefetch: () => void;
  canDelete: boolean;
}

export function CompatibilityRulePanel({ data, onRefetch, canDelete }: Props) {
  const [name, setName] = useState("");
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);
  const [message, setMessage] = useState(GROWTH_TEXTS.compatMessageDefault);
  const [editTarget, setEditTarget] = useState<RuleEditTarget | null>(null);

  const productsQuery = trpc.products.adminList.useQuery(undefined, { retry: false });
  const allProducts = productsQuery.data ?? [];
  const nameOf = (id: string) => allProducts.find((p) => p.id === id)?.name ?? id;

  const toggle = trpc.growthRules.setCompatibilityActive.useMutation({
    onSuccess: () => onRefetch(),
    onError: (err) => toast.error(err.message || GROWTH_TEXTS.statusFail),
  });

  const deleteRule = trpc.growthRules.deleteCompatibilityRule.useMutation({
    onSuccess: () => {
      toast.success(GROWTH_TEXTS.compatSuccessDelete);
      onRefetch();
    },
    onError: (err) => toast.error(err.message || GROWTH_TEXTS.deleteFail),
  });

  const create = trpc.adminOps.createCompatibilityRule.useMutation({
    onSuccess: () => {
      setName("");
      setSelectedProductIds([]);
      onRefetch();
      toast.success(GROWTH_TEXTS.compatSuccessCreate);
    },
    onError: (err) => toast.error(err.message || GROWTH_TEXTS.saveFail),
  });

  const toggleProduct = (id: string) => {
    setSelectedProductIds((prev) => (prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]));
  };

  const handleDelete = (id: string) => {
    if (window.confirm(GROWTH_TEXTS.deleteConfirmMsg)) deleteRule.mutate({ id });
  };

  return (
    <section className="growth-grid">
      <form
        className="growth-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim() && selectedProductIds.length >= 2) {
            create.mutate({
              name: name.trim(),
              ruleType: "recommended",
              productIds: selectedProductIds,
              message: message.trim(),
            });
          }
        }}
      >
        <div><strong>{GROWTH_TEXTS.compatFormTitle}</strong><small>{GROWTH_TEXTS.compatFormDesc}</small></div>
        <label>{GROWTH_TEXTS.compatNameLabel}<Input value={name} onChange={(e) => setName(e.target.value)} placeholder={GROWTH_TEXTS.compatNamePlaceholder} /></label>
        <div style={{ margin: "8px 0" }}>
          <span style={{ fontSize: "11px", fontWeight: 700, color: "var(--admin-text-muted)" }}>
            {GROWTH_TEXTS.compatProductsLabel} ({selectedProductIds.length}개 선택됨)
          </span>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", marginTop: "6px" }}>
            {allProducts.map((p) => {
              const isSelected = selectedProductIds.includes(p.id);
              return (
                <button
                  type="button"
                  key={p.id}
                  onClick={() => toggleProduct(p.id)}
                  style={{
                    padding: "4px 8px", borderRadius: "6px", fontSize: "11px", fontWeight: 600,
                    border: isSelected ? "1px solid var(--admin-accent-text)" : "1px solid var(--admin-card-border)",
                    background: isSelected ? "var(--admin-accent-soft)" : "var(--admin-card)",
                    color: isSelected ? "var(--admin-accent-text)" : "var(--admin-text-main)", cursor: "pointer",
                  }}
                >{p.name}</button>
              );
            })}
          </div>
        </div>
        <label>{GROWTH_TEXTS.compatMessageLabel}<Input value={message} onChange={(e) => setMessage(e.target.value)} /></label>
        <Button type="submit" disabled={create.isPending || selectedProductIds.length < 2}>
          <Plus size={14} className="mr-1" /> {GROWTH_TEXTS.compatCreateBtn}
        </Button>
      </form>

      <div className="growth-list">
        {data.length === 0 ? (
          <p className="growth-empty">{GROWTH_TEXTS.compatEmptyNotice}</p>
        ) : (
          data.map((item) => (
            <article key={item.id} data-testid={`compat-item-${item.id}`}>
              <div>
                <Layers3 size={15} />
                <span>
                  <b>{item.name}</b>
                  <small>{item.productIds?.map(nameOf).join(" + ")}</small>
                  <small>{item.message}</small>
                </span>
              </div>
              <div className="growth-row-actions">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={toggle.isPending}
                  onClick={() => toggle.mutate({ id: item.id, active: !item.active })}
                >
                  {item.active ? GROWTH_TEXTS.turnOff : GROWTH_TEXTS.turnOn}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  data-testid="edit-compat-btn"
                  onClick={() => setEditTarget({ type: "compatibility", data: item })}
                >
                  <Pencil size={12} className="mr-1" /> {GROWTH_TEXTS.editBtn}
                </Button>
                {canDelete && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    data-testid="delete-compat-btn"
                    disabled={deleteRule.isPending}
                    onClick={() => handleDelete(item.id)}
                  >
                    <Trash2 size={12} className="mr-1 text-[var(--admin-danger-text)]" /> {GROWTH_TEXTS.deleteBtn}
                  </Button>
                )}
              </div>
            </article>
          ))
        )}
      </div>

      <RuleEditDialog
        target={editTarget}
        open={!!editTarget}
        onClose={() => setEditTarget(null)}
        onSaved={() => {
          setEditTarget(null);
          onRefetch();
        }}
        allProducts={allProducts}
      />
    </section>
  );
}

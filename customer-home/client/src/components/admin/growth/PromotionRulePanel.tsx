import React, { useState } from "react";
import { toast } from "sonner";
import { Tag, Plus, Pencil, Trash2 } from "lucide-react";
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

export function PromotionRulePanel({ data, onRefetch, canDelete }: Props) {
  const [name, setName] = useState("");
  const [benefit, setBenefit] = useState(GROWTH_TEXTS.promoBenefitDefault);
  const [minCount, setMinCount] = useState(2);
  const [selected, setSelected] = useState<string[]>([]);
  const [editTarget, setEditTarget] = useState<RuleEditTarget | null>(null);
  const [productQuery, setProductQuery] = useState("");

  const allProducts = trpc.products.adminList.useQuery(undefined, { retry: false }).data ?? [];
  const setProducts = trpc.growthRules.setPromotionProducts.useMutation({ onSuccess: () => onRefetch() });
  const setStatus = trpc.growthRules.setPromotionStatus.useMutation({
    onSuccess: () => onRefetch(),
    onError: (err) => toast.error(err.message || GROWTH_TEXTS.statusFail),
  });

  const deleteRule = trpc.growthRules.deletePromotionRule.useMutation({
    onSuccess: () => {
      toast.success(GROWTH_TEXTS.promoSuccessDelete);
      onRefetch();
    },
    onError: (err) => toast.error(err.message || GROWTH_TEXTS.deleteFail),
  });

  const create = trpc.adminOps.createPromotionRule.useMutation({
    onSuccess: async (res) => {
      if (selected.length > 0) {
        await setProducts.mutateAsync({ id: res.id, productIds: selected }).catch(() => toast.error(GROWTH_TEXTS.saveFail));
      }
      setName("");
      setSelected([]);
      setMinCount(2);
      onRefetch();
      toast.success(GROWTH_TEXTS.promoSuccessCreate);
    },
    onError: (err) => toast.error(err.message || GROWTH_TEXTS.saveFail),
  });

  const toggleSelect = (id: string) => {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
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
          if (name.trim()) {
            create.mutate({
              name: name.trim(),
              conditionsJson: { minProductCount: Math.min(10, Math.max(2, minCount)) },
              benefitJson: { message: benefit.trim(), type: "benefit_message" },
            });
          }
        }}
      >
        <div><strong>{GROWTH_TEXTS.promoFormTitle}</strong><small>{GROWTH_TEXTS.promoDesc}</small></div>
        <label>{GROWTH_TEXTS.promoNameLabel}<Input value={name} onChange={(e) => setName(e.target.value)} placeholder={GROWTH_TEXTS.promoNamePlaceholder} /></label>
        <label>{GROWTH_TEXTS.promoBenefitLabel}<Input value={benefit} onChange={(e) => setBenefit(e.target.value)} /></label>
        <label>{GROWTH_TEXTS.promoMinCountLabel}<Input type="number" min={2} max={10} value={minCount} onChange={(e) => setMinCount(parseInt(e.target.value, 10) || 2)} /></label>
        <div style={{ margin: "8px 0" }}>
          <span style={{ fontSize: "11px", fontWeight: 700, color: "var(--admin-text-muted)" }}>
            {GROWTH_TEXTS.promoProductsLabel} ({selected.length}개)
          </span>
          <div style={{ marginTop: "4px" }}>
            <input
              type="search"
              value={productQuery}
              onChange={(e) => setProductQuery(e.target.value)}
              placeholder={GROWTH_TEXTS.promoProductSearch}
              style={{
                width: "100%", padding: "6px 10px", fontSize: "12px", borderRadius: "6px",
                border: "1px solid var(--admin-card-border)", background: "var(--admin-card)",
                color: "var(--admin-text-main)", outline: "none", boxSizing: "border-box",
              }}
            />
          </div>
          <div
            data-testid="promo-chips-container"
            style={{ display: "flex", flexWrap: "wrap", gap: "6px", marginTop: "6px", maxHeight: "240px", overflowY: "auto" }}
          >
            {allProducts
              .filter((p) => {
                const q = productQuery.trim().toLowerCase();
                return !q || (p.name || "").toLowerCase().includes(q);
              })
              .sort((a, b) => {
                const aSel = selected.includes(a.id) ? 1 : 0;
                const bSel = selected.includes(b.id) ? 1 : 0;
                return bSel - aSel;
              })
              .map((p) => {
                const on = selected.includes(p.id);
                return (
                  <button
                    type="button"
                    key={p.id}
                    aria-pressed={on}
                    onClick={() => toggleSelect(p.id)}
                    style={{
                      padding: "4px 8px", borderRadius: "6px", fontSize: "11px", fontWeight: 600,
                      border: on ? "1px solid var(--admin-accent-text)" : "1px solid var(--admin-card-border)",
                      background: on ? "var(--admin-accent-soft)" : "var(--admin-card)",
                      color: on ? "var(--admin-accent-text)" : "var(--admin-text-main)", cursor: "pointer",
                    }}
                  >{p.name}</button>
                );
              })}
          </div>
        </div>
        <Button type="submit" disabled={create.isPending}><Plus size={14} className="mr-1" /> {GROWTH_TEXTS.promoCreateBtn}</Button>
      </form>

      <div className="growth-list">
        {data.length === 0 ? (
          <p className="growth-empty">{GROWTH_TEXTS.promoEmptyNotice}</p>
        ) : (
          data.map((item) => (
            <article key={item.id} data-testid={`promo-item-${item.id}`}>
              <div>
                <Tag size={15} />
                <span>
                  <b>{item.name}</b>
                  <small>{item.benefitJson?.message || item.name}</small>
                </span>
              </div>
              <div className="growth-row-actions">
                <em className={`status-${item.status}`}>
                  {item.status === "active" ? GROWTH_TEXTS.activeBadge : GROWTH_TEXTS.pausedBadge}
                </em>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={setStatus.isPending}
                  onClick={() => setStatus.mutate({ id: item.id, status: item.status === "active" ? "paused" : "active" })}
                >
                  {item.status === "active" ? GROWTH_TEXTS.turnOff : GROWTH_TEXTS.turnOn}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  data-testid="edit-promo-btn"
                  onClick={() => setEditTarget({ type: "promotion", data: item })}
                >
                  <Pencil size={12} className="mr-1" /> {GROWTH_TEXTS.editBtn}
                </Button>
                {canDelete && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    data-testid="delete-promo-btn"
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

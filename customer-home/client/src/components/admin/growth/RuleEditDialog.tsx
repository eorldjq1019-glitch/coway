import React, { useState, useEffect } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { trpc } from "@/lib/trpc";
import { GROWTH_TEXTS } from "./growthTexts";

export type RuleEditTarget =
  | {
      type: "promotion";
      data: {
        id: string;
        name: string;
        description?: string | null;
        benefitJson?: { message?: string } | null;
        conditionsJson?: { productIds?: string[]; minProductCount?: number } | null;
      };
    }
  | {
      type: "compatibility";
      data: {
        id: string;
        name: string;
        message: string;
        productIds: string[];
      };
    };

interface Props {
  target: RuleEditTarget | null;
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  allProducts: Array<{ id: string; name: string }>;
}

export function RuleEditDialog({ target, open, onClose, onSaved, allProducts }: Props) {
  const [name, setName] = useState("");
  const [benefitOrMsg, setBenefitOrMsg] = useState("");
  const [minCount, setMinCount] = useState(2);
  const [selected, setSelected] = useState<string[]>([]);

  useEffect(() => {
    if (!target) return;
    if (target.type === "promotion") {
      setName(target.data.name || "");
      setBenefitOrMsg(target.data.benefitJson?.message || "");
      setMinCount(Number(target.data.conditionsJson?.minProductCount) || 2);
      setSelected(Array.isArray(target.data.conditionsJson?.productIds) ? target.data.conditionsJson.productIds : []);
    } else {
      setName(target.data.name || "");
      setBenefitOrMsg(target.data.message || "");
      setSelected(Array.isArray(target.data.productIds) ? target.data.productIds : []);
    }
  }, [target]);

  const updatePromo = trpc.growthRules.updatePromotionRule.useMutation({
    onSuccess: () => {
      toast.success(GROWTH_TEXTS.promoSuccessUpdate);
      onSaved();
    },
    onError: (err) => toast.error(err.message || GROWTH_TEXTS.saveFail),
  });

  const updateCompat = trpc.growthRules.updateCompatibilityRule.useMutation({
    onSuccess: () => {
      toast.success(GROWTH_TEXTS.compatSuccessUpdate);
      onSaved();
    },
    onError: (err) => toast.error(err.message || GROWTH_TEXTS.saveFail),
  });

  if (!target) return null;
  const isPromo = target.type === "promotion";

  const toggleProduct = (id: string) => {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    if (isPromo) {
      updatePromo.mutate({
        id: target.data.id,
        name: name.trim(),
        benefitMessage: benefitOrMsg.trim(),
        minProductCount: Math.min(10, Math.max(2, minCount)),
        productIds: selected,
      });
    } else {
      if (selected.length < 2) return;
      updateCompat.mutate({
        id: target.data.id,
        name: name.trim(),
        message: benefitOrMsg.trim(),
        productIds: selected,
      });
    }
  };

  const isPending = updatePromo.isPending || updateCompat.isPending;

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="admin-dialog max-w-lg">
        <DialogHeader>
          <DialogTitle>{isPromo ? GROWTH_TEXTS.dialogPromoTitle : GROWTH_TEXTS.dialogCompatTitle}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSave} className="space-y-3">
          <label className="grid gap-1 text-xs font-semibold text-[var(--admin-text-main)]">
            {isPromo ? GROWTH_TEXTS.promoNameLabel : GROWTH_TEXTS.compatNameLabel}
            <Input value={name} onChange={(e) => setName(e.target.value)} required />
          </label>
          <label className="grid gap-1 text-xs font-semibold text-[var(--admin-text-main)]">
            {isPromo ? GROWTH_TEXTS.promoBenefitLabel : GROWTH_TEXTS.compatMessageLabel}
            <Input value={benefitOrMsg} onChange={(e) => setBenefitOrMsg(e.target.value)} required />
          </label>
          {isPromo && (
            <label className="grid gap-1 text-xs font-semibold text-[var(--admin-text-main)]">
              {GROWTH_TEXTS.promoMinCountLabel}
              <Input
                type="number"
                min={2}
                max={10}
                value={minCount}
                onChange={(e) => setMinCount(parseInt(e.target.value, 10) || 2)}
              />
            </label>
          )}
          <div className="space-y-1.5">
            <span className="text-xs font-semibold text-[var(--admin-text-muted)]">
              {isPromo ? GROWTH_TEXTS.promoProductsLabel : GROWTH_TEXTS.compatProductsLabel} ({selected.length}{GROWTH_TEXTS.dialogProductCountUnit})
            </span>
            <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto p-1 border rounded border-[var(--admin-card-border)]">
              {allProducts.map((p) => {
                const on = selected.includes(p.id);
                return (
                  <button
                    type="button"
                    key={p.id}
                    onClick={() => toggleProduct(p.id)}
                    className={`px-2 py-1 rounded text-[11px] font-semibold transition border ${
                      on
                        ? "bg-[var(--admin-accent-soft)] text-[var(--admin-accent-text)] border-[var(--admin-accent-text)]"
                        : "bg-[var(--admin-card)] text-[var(--admin-text-main)] border-[var(--admin-card-border)]"
                    }`}
                  >
                    {p.name}
                  </button>
                );
              })}
            </div>
          </div>
          <DialogFooter className="pt-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={isPending}>
              {GROWTH_TEXTS.cancelBtn}
            </Button>
            <Button type="submit" disabled={isPending || (!isPromo && selected.length < 2)}>
              {GROWTH_TEXTS.saveBtn}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

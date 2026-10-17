import React, { useState, useEffect } from "react";
import { Gift, Check, Loader2, AlertCircle } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { useI18n } from "@/lib/i18n/useI18n";
import { HOME_BENEFITS_KEY, parseHomeBenefits, DEFAULT_HOME_BENEFITS, HomeBenefitItem } from "@shared/homeBenefits";

export function AdminHomeBenefitsCard({ isPresident = true }: { isPresident?: boolean }) {
  const { t } = useI18n();
  const utils = trpc.useUtils();
  const configsQuery = trpc.systemConfigs.list.useQuery();
  const saveMut = trpc.systemConfigs.save.useMutation();

  const [items, setItems] = useState<HomeBenefitItem[]>(DEFAULT_HOME_BENEFITS.items);
  const [savedSuccess, setSavedSuccess] = useState(false);

  useEffect(() => {
    if (!configsQuery.data) return;
    const found = configsQuery.data.find((c: any) => c.key === HOME_BENEFITS_KEY);
    if (found?.valueJson) {
      const parsed = parseHomeBenefits(found.valueJson);
      if (parsed) setItems(parsed);
    }
  }, [configsQuery.data]);

  const updateItem = (index: number, patch: Partial<HomeBenefitItem>) => {
    setItems((prev) => prev.map((item, idx) => (idx === index ? { ...item, ...patch } : item)));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isPresident || saveMut.isPending) return;

    for (const item of items) {
      const titleLen = item.title.trim().length;
      const descLen = item.desc.trim().length;
      if (titleLen < 1 || titleLen > 20 || descLen < 1 || descLen > 60) {
        toast.error(t("admin.homeBenefits.validationFail"));
        return;
      }
    }

    try {
      await saveMut.mutateAsync({
        key: HOME_BENEFITS_KEY,
        valueJson: { items },
        isSecret: 0,
      });
      utils.systemConfigs.invalidate();
      if ((utils.systemConfigs as any).public?.invalidate) {
        (utils.systemConfigs as any).public.invalidate();
      }
      setSavedSuccess(true);
      toast.success(t("admin.homeBenefits.saved"));
      setTimeout(() => setSavedSuccess(false), 3000);
    } catch (err: any) {
      toast.error(err?.message || t("admin.homeBenefits.saveFail"));
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-4 rounded-xl border border-[var(--admin-card-border)] bg-[color-mix(in_srgb,var(--admin-card)_60%,transparent)] p-4 sm:p-6">
      <div className="flex items-center justify-between border-b border-[var(--admin-card-border)] pb-3">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-bold text-[var(--admin-text-main)]">
            <Gift className="h-4 w-4 text-[var(--admin-accent-text)]" />
            <span>{t("admin.homeBenefits.title")}</span>
          </h3>
          <p className="text-xs text-[var(--admin-text-muted)]">{t("admin.homeBenefits.subtitle")}</p>
        </div>
        <button
          type="submit"
          disabled={saveMut.isPending || configsQuery.isLoading || !isPresident}
          className="flex items-center gap-1.5 rounded-xl bg-[var(--admin-accent)] px-4 py-1.5 text-xs font-bold text-[var(--admin-on-accent)] hover:opacity-90 disabled:opacity-50"
        >
          {saveMut.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : savedSuccess ? <Check className="h-3.5 w-3.5 text-[var(--admin-success)]" /> : null}
          <span>{savedSuccess ? t("systemConfig.saved") : saveMut.isPending ? t("admin.homeBenefits.saving") : t("admin.homeBenefits.saveBtn")}</span>
        </button>
      </div>

      <div className="flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-600 dark:text-amber-400">
        <AlertCircle className="h-4 w-4 shrink-0" />
        <span>{t("admin.homeBenefits.warning")}</span>
      </div>

      <div className="space-y-4">
        {items.map((item, idx) => (
          <div key={idx} className="rounded-lg border border-[var(--admin-card-border)] bg-[color-mix(in_srgb,var(--admin-card)_70%,transparent)] p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold font-mono text-[var(--admin-accent-text)]">
                {t("admin.homeBenefits.slotTitle", { num: String(idx + 1).padStart(2, "0") })}
              </span>
              <label className="flex items-center gap-1.5 text-xs cursor-pointer text-[var(--admin-text-main)]">
                <input
                  type="checkbox"
                  checked={item.enabled}
                  onChange={(e) => updateItem(idx, { enabled: e.target.checked })}
                  className="rounded border-[var(--admin-card-border)] bg-[var(--admin-card)] text-[var(--admin-accent)]"
                />
                <span>{t("admin.homeBenefits.visibleToggle")}</span>
              </label>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-xs text-[var(--admin-text-muted)]">{t("admin.homeBenefits.titleLabel")}</label>
                <input
                  type="text"
                  value={item.title}
                  maxLength={20}
                  onChange={(e) => updateItem(idx, { title: e.target.value })}
                  className="w-full rounded-xl border border-[var(--admin-card-border)] bg-[color-mix(in_srgb,var(--admin-card)_70%,transparent)] p-2 text-xs text-[var(--admin-text-main)] focus:border-[var(--admin-accent)] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-[var(--admin-text-muted)]">{t("admin.homeBenefits.descLabel")}</label>
                <input
                  type="text"
                  value={item.desc}
                  maxLength={60}
                  onChange={(e) => updateItem(idx, { desc: e.target.value })}
                  className="w-full rounded-xl border border-[var(--admin-card-border)] bg-[color-mix(in_srgb,var(--admin-card)_70%,transparent)] p-2 text-xs text-[var(--admin-text-main)] focus:border-[var(--admin-accent)] focus:outline-none"
                />
              </div>
            </div>
          </div>
        ))}
      </div>
    </form>
  );
}

export default AdminHomeBenefitsCard;

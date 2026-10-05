import React, { useState, useEffect } from "react";
import { Shield } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { useI18n } from "@/lib/i18n/useI18n";

export interface AdminRetentionCardProps {
  isPresident: boolean;
}

export function AdminRetentionCard({ isPresident }: AdminRetentionCardProps) {
  const { t } = useI18n();
  const intakeTrpc = (trpc as any).intake;
  // Hook rule: parent only mounts AdminRetentionCard when procedures exist. No fake no-op fallbacks!
  const query = intakeTrpc.getSensitiveRetentionDays.useQuery();
  const updateMut = intakeTrpc.updateSensitiveRetentionDays.useMutation();
  const [days, setDays] = useState<number>(60);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (query.data?.days) setDays(query.data.days);
  }, [query.data?.days]);

  const handleSave = async () => {
    if (days < 30 || days > 90) return toast.error(t("systemConfig.retentionRangeError"));
    setSaving(true);
    try {
      await updateMut.mutateAsync({ days });
      toast.success(t("systemConfig.retentionSaved"));
      query.refetch();
    } catch (err: any) {
      toast.error(err?.message || t("systemConfig.retentionSaveFailed"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rounded-xl border border-[var(--admin-card-border)] bg-[color-mix(in_srgb,var(--admin-card)_60%,transparent)] p-4 sm:p-6 space-y-3">
      <div className="flex items-center gap-2">
        <Shield className="h-5 w-5 text-[var(--admin-warning-text)]" />
        <h3 className="text-sm font-bold text-[var(--admin-text-main)]">{t("systemConfig.sensitiveRetentionTitle")}</h3>
      </div>
      <p className="text-xs text-[var(--admin-text-muted)]">{t("systemConfig.sensitiveRetentionDesc")}</p>
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2">
          <input
            type="number"
            min={30}
            max={90}
            value={days}
            disabled={!isPresident || saving}
            onChange={(e) => setDays(Number(e.target.value))}
            className="w-24 rounded-lg border border-[var(--admin-card-border)] bg-[var(--admin-card)] px-3 py-1.5 text-sm text-[var(--admin-text-main)] disabled:opacity-50"
          />
          <span className="text-xs text-[var(--admin-text-muted)]">{t("systemConfig.retentionDaysUnit")}</span>
        </div>
        {isPresident && (
          <button
            type="button"
            onClick={handleSave}
            disabled={saving || days < 30 || days > 90}
            className="rounded-lg bg-[var(--admin-warning)] hover:opacity-90 px-3.5 py-1.5 text-xs font-semibold text-[var(--admin-on-accent)] disabled:opacity-50 transition-colors"
          >
            {saving ? t("systemConfig.retentionSaving") : t("systemConfig.retentionSave")}
          </button>
        )}
      </div>
      {!isPresident && <p className="text-[11px] text-[var(--admin-text-muted)]">{t("systemConfig.retentionPresidentOnly")}</p>}
    </div>
  );
}

export default AdminRetentionCard;

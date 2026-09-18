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
    <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 sm:p-6 space-y-3">
      <div className="flex items-center gap-2">
        <Shield className="h-5 w-5 text-amber-400" />
        <h3 className="text-sm font-bold text-slate-200">{t("systemConfig.sensitiveRetentionTitle")}</h3>
      </div>
      <p className="text-xs text-slate-400">{t("systemConfig.sensitiveRetentionDesc")}</p>
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2">
          <input
            type="number"
            min={30}
            max={90}
            value={days}
            disabled={!isPresident || saving}
            onChange={(e) => setDays(Number(e.target.value))}
            className="w-24 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-sm text-slate-100 disabled:opacity-50"
          />
          <span className="text-xs text-slate-300">{t("systemConfig.retentionDaysUnit")}</span>
        </div>
        {isPresident && (
          <button
            type="button"
            onClick={handleSave}
            disabled={saving || days < 30 || days > 90}
            className="rounded-lg bg-amber-600 hover:bg-amber-500 px-3.5 py-1.5 text-xs font-semibold text-white disabled:opacity-50 transition-colors"
            style={{ backgroundColor: "var(--admin-warning-text)", color: "#ffffff" }}
          >
            {saving ? t("systemConfig.retentionSaving") : t("systemConfig.retentionSave")}
          </button>
        )}
      </div>
      {!isPresident && <p className="text-[11px] text-slate-500">{t("systemConfig.retentionPresidentOnly")}</p>}
    </div>
  );
}

export default AdminRetentionCard;

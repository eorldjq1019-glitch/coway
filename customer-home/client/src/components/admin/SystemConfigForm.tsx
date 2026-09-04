import React, { useState, useEffect } from "react";
import { trpc } from "../../lib/trpc";
import { withFeedback } from "../../lib/adminMutationFeedback";
import { useI18n } from "@/lib/i18n/useI18n";
import { Sliders, Clock, Users, ShieldAlert, Check, Loader2 } from "lucide-react";

export const SystemConfigForm: React.FC = () => {
  const { t } = useI18n();
  const utils = trpc.useUtils();
  const meQuery = trpc.admin.me.useQuery();
  const configsQuery = trpc.systemConfigs.list.useQuery();
  const saveMut = trpc.systemConfigs.save.useMutation();

  const userRole = meQuery.data?.role || "agent";
  const isPresident = userRole === "president" || userRole === "super_admin" || userRole === "developer";

  const [emergencySla, setEmergencySla] = useState(30);
  const [normalSla, setNormalSla] = useState(240);
  const [autoAssignEnabled, setAutoAssignEnabled] = useState(true);
  const [onlyOnDuty, setOnlyOnDuty] = useState(true);
  const [workStart, setWorkStart] = useState("09:00");
  const [workEnd, setWorkEnd] = useState("18:00");
  const [callbackInterval, setCallbackInterval] = useState(24);
  const [secretApiKey, setSecretApiKey] = useState("");
  const [savedSuccess, setSavedSuccess] = useState(false);

  useEffect(() => {
    if (!configsQuery.data) return;
    for (const cfg of configsQuery.data) {
      const v: any = cfg.valueJson || {};
      if (cfg.key === "sla") {
        if (v.emergencySla) setEmergencySla(v.emergencySla);
        if (v.normalSla) setNormalSla(v.normalSla);
      } else if (cfg.key === "autoAssign") {
        if (v.enabled !== undefined) setAutoAssignEnabled(v.enabled);
        if (v.onlyOnDuty !== undefined) setOnlyOnDuty(v.onlyOnDuty);
        if (v.workStart) setWorkStart(v.workStart);
        if (v.workEnd) setWorkEnd(v.workEnd);
      } else if (cfg.key === "callback" && v.intervalHours) {
        setCallbackInterval(v.intervalHours);
      }
    }
  }, [configsQuery.data]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const fb = withFeedback(utils, {
      success: "시스템 설정이 저장되었습니다",
      invalidate: [() => utils.systemConfigs.invalidate()],
      onSuccess: () => {
        setSavedSuccess(true);
        setTimeout(() => setSavedSuccess(false), 3000);
        if (isPresident && secretApiKey.trim()) setSecretApiKey("");
      },
    });

    try {
      await saveMut.mutateAsync({ key: "sla", valueJson: { emergencySla, normalSla }, isSecret: 0 });
      await saveMut.mutateAsync({ key: "autoAssign", valueJson: { enabled: autoAssignEnabled, onlyOnDuty, workStart, workEnd }, isSecret: 0 });
      await saveMut.mutateAsync({ key: "callback", valueJson: { intervalHours: callbackInterval }, isSecret: 0 });
      if (isPresident && secretApiKey.trim()) {
        await saveMut.mutateAsync({ key: "api.gateway_key", valueJson: secretApiKey.trim(), isSecret: 1 });
      }
      fb.onSuccess(undefined as any);
    } catch (err: any) {
      fb.onError(err);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-5 rounded-2xl border border-slate-800 bg-slate-900/60 p-5 backdrop-blur-sm">
      <div className="flex items-center justify-between border-b border-slate-800 pb-3">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-bold text-slate-100">
            <Sliders className="h-4 w-4 text-cyan-400" />
            <span>{t("systemConfig.title")}</span>
          </h3>
          <p className="text-xs text-slate-400">{t("systemConfig.subtitle")}</p>
        </div>
        <button type="submit" disabled={saveMut.isPending} className="flex items-center gap-1.5 rounded-xl bg-cyan-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-cyan-500 disabled:opacity-50">
          {saveMut.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : savedSuccess ? <Check className="h-3.5 w-3.5 text-emerald-300" /> : null}
          <span>{savedSuccess ? t("systemConfig.saved") : t("systemConfig.saveBtn")}</span>
        </button>
      </div>

      <div className="space-y-2">
        <h4 className="flex items-center gap-1 text-xs font-semibold text-slate-300 uppercase">
          <Clock className="h-3 w-3 text-cyan-400" /> <span>{t("systemConfig.slaSection")}</span>
        </h4>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs text-slate-400">{t("systemConfig.emergencySlaLabel")}</label>
            <input type="number" value={emergencySla} onChange={(e) => setEmergencySla(Number(e.target.value))} min={5} max={120} className="w-full rounded-xl border border-slate-800 bg-slate-950/70 p-2 text-xs text-slate-200 focus:border-cyan-500 focus:outline-none" />
          </div>
          <div>
            <label className="mb-1 block text-xs text-slate-400">{t("systemConfig.normalSlaLabel")}</label>
            <input type="number" value={normalSla} onChange={(e) => setNormalSla(Number(e.target.value))} min={30} max={1440} className="w-full rounded-xl border border-slate-800 bg-slate-950/70 p-2 text-xs text-slate-200 focus:border-cyan-500 focus:outline-none" />
          </div>
        </div>
      </div>

      <div className="space-y-2 border-t border-slate-800/80 pt-3">
        <h4 className="flex items-center gap-1 text-xs font-semibold text-slate-300 uppercase">
          <Users className="h-3 w-3 text-cyan-400" /> <span>{t("systemConfig.autoAssignSection")}</span>
        </h4>
        <div className="flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer">
            <input type="checkbox" checked={autoAssignEnabled} onChange={(e) => setAutoAssignEnabled(e.target.checked)} className="rounded border-slate-700 bg-slate-900 text-cyan-500" />
            <span>{t("systemConfig.autoAssignToggle")}</span>
          </label>
          <label className="flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer">
            <input type="checkbox" checked={onlyOnDuty} onChange={(e) => setOnlyOnDuty(e.target.checked)} className="rounded border-slate-700 bg-slate-900 text-cyan-500" />
            <span>{t("systemConfig.onlyOnDutyToggle")}</span>
          </label>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-xs text-slate-400">{t("systemConfig.workStartLabel")}</label>
            <input type="time" value={workStart} onChange={(e) => setWorkStart(e.target.value)} className="w-full rounded-xl border border-slate-800 bg-slate-950/70 p-2 text-xs text-slate-200 focus:border-cyan-500 focus:outline-none" />
          </div>
          <div>
            <label className="mb-1 block text-xs text-slate-400">{t("systemConfig.workEndLabel")}</label>
            <input type="time" value={workEnd} onChange={(e) => setWorkEnd(e.target.value)} className="w-full rounded-xl border border-slate-800 bg-slate-950/70 p-2 text-xs text-slate-200 focus:border-cyan-500 focus:outline-none" />
          </div>
        </div>
      </div>

      {isPresident && (
        <div className="space-y-2 border-t border-slate-800/80 pt-3">
          <h4 className="flex items-center gap-1 text-xs font-semibold text-amber-400 uppercase">
            <ShieldAlert className="h-3 w-3" /> <span>{t("systemConfig.presidentSecretSection")}</span>
          </h4>
          <div>
            <label className="mb-1 block text-xs text-slate-400">{t("systemConfig.secretApiLabel")}</label>
            <input type="password" value={secretApiKey} onChange={(e) => setSecretApiKey(e.target.value)} placeholder="••••••••••••••••" className="w-full rounded-xl border border-slate-800 bg-slate-950/70 p-2 text-xs text-slate-200 placeholder-slate-600 focus:border-cyan-500 focus:outline-none" />
          </div>
        </div>
      )}
    </form>
  );
};
export default SystemConfigForm;

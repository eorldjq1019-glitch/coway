import React, { useState, useEffect } from "react";
import { Gauge, Save } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { useI18n } from "@/lib/i18n/useI18n";
import { Button } from "@/components/ui/button";

interface ScaleThresholdsCardProps {
  isPresident: boolean;
}

export const ScaleThresholdsCard: React.FC<ScaleThresholdsCardProps> = ({ isPresident }) => {
  const { t } = useI18n();
  const systemConfigTrpc = (trpc as any).systemConfig;
  const query = systemConfigTrpc?.getScaleThresholds?.useQuery
    ? systemConfigTrpc.getScaleThresholds.useQuery()
    : { data: null, refetch: () => {} };
  const updateMut = systemConfigTrpc?.updateScaleThresholds?.useMutation
    ? systemConfigTrpc.updateScaleThresholds.useMutation()
    : { mutateAsync: async () => {} };

  const [errorsWarn, setErrorsWarn] = useState<number>(3000);
  const [errorsSentry, setErrorsSentry] = useState<number>(4500);
  const [visitorsWarn, setVisitorsWarn] = useState<number>(8000);
  const [errorsMax, setErrorsMax] = useState<number>(5000);
  const [visitorsMax, setVisitorsMax] = useState<number>(10000);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (query.data) {
      if (typeof query.data.errorsWarn === "number") setErrorsWarn(query.data.errorsWarn);
      if (typeof query.data.errorsSentry === "number") setErrorsSentry(query.data.errorsSentry);
      if (typeof query.data.visitorsWarn === "number") setVisitorsWarn(query.data.visitorsWarn);
      if (typeof query.data.errorsMax === "number") setErrorsMax(query.data.errorsMax);
      if (typeof query.data.visitorsMax === "number") setVisitorsMax(query.data.visitorsMax);
    }
  }, [query.data]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isPresident) return;

    if (errorsWarn < 100 || errorsSentry < 100 || visitorsWarn < 100 || errorsMax < 100 || visitorsMax < 100 ||
        errorsWarn > 1000000 || errorsSentry > 1000000 || visitorsWarn > 1000000 || errorsMax > 1000000 || visitorsMax > 1000000) {
      return toast.error(t("scaleThresholds.rangeError"));
    }
    if (errorsWarn >= errorsSentry || errorsSentry >= errorsMax) {
      return toast.error(t("scaleThresholds.orderError"));
    }
    if (visitorsWarn >= visitorsMax) {
      return toast.error(t("scaleThresholds.visitorOrderError"));
    }

    setSaving(true);
    try {
      await updateMut.mutateAsync({
        errorsWarn, errorsSentry, visitorsWarn, errorsMax, visitorsMax,
      });
      toast.success(t("scaleThresholds.saved"));
      query.refetch();
    } catch (err: any) {
      toast.error(err?.message || t("scaleThresholds.saveError"));
    } finally {
      setSaving(false);
    }
  };

  const fields = [
    { id: "errorsWarn", label: t("scaleThresholds.errorsWarn"), val: errorsWarn, setVal: setErrorsWarn, max: 1000000 },
    { id: "errorsSentry", label: t("scaleThresholds.errorsSentry"), val: errorsSentry, setVal: setErrorsSentry, max: 1000000 },
    { id: "errorsMax", label: t("scaleThresholds.errorsMax"), val: errorsMax, setVal: setErrorsMax, max: 1000000 },
    { id: "visitorsWarn", label: t("scaleThresholds.visitorsWarn"), val: visitorsWarn, setVal: setVisitorsWarn, max: 1000000 },
    { id: "visitorsMax", label: t("scaleThresholds.visitorsMax"), val: visitorsMax, setVal: setVisitorsMax, max: 1000000 },
  ];

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 sm:p-6 space-y-4" style={{ color: "var(--admin-text-main)" }}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Gauge className="h-5 w-5 text-cyan-400" />
          <h3 className="text-sm font-bold text-slate-200">{t("scaleThresholds.title")}</h3>
        </div>
        {!isPresident && (
          <span className="text-[11px] text-slate-500">{t("scaleThresholds.presidentOnly")}</span>
        )}
      </div>
      <p className="text-xs text-slate-400">{t("scaleThresholds.description")}</p>

      <form onSubmit={handleSave} className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {fields.map(({ id, label, val, setVal }) => (
            <div key={id} className="space-y-1">
              <label htmlFor={id} className="text-[11px] font-medium text-slate-300 block truncate" title={label}>
                {label}
              </label>
              <input
                id={id}
                type="number"
                min={100}
                max={1000000}
                value={val}
                disabled={!isPresident || saving}
                onChange={(e) => setVal(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs text-slate-100 disabled:opacity-50 font-mono"
              />
            </div>
          ))}
        </div>

        {isPresident && (
          <div className="flex justify-end pt-2">
            <Button
              type="submit"
              disabled={saving}
              className="h-8 gap-1.5 bg-cyan-600 hover:bg-cyan-500 text-xs font-semibold text-white disabled:opacity-50"
              style={{ backgroundColor: "var(--admin-accent-text)", color: "#ffffff" }}
            >
              <Save className="h-3.5 w-3.5" />
              <span>{saving ? t("scaleThresholds.saving") : t("scaleThresholds.save")}</span>
            </Button>
          </div>
        )}
      </form>
    </div>
  );
};

export default ScaleThresholdsCard;

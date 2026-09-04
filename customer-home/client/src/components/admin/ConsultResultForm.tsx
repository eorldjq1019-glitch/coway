import React, { useState } from "react";
import { trpc } from "../../lib/trpc";
import { withFeedback } from "../../lib/adminMutationFeedback";
import { useI18n } from "@/lib/i18n/useI18n";
import { PhoneCall, CheckCircle, Clock, XCircle, Loader2 } from "lucide-react";

interface ConsultResultFormProps {
  consultationId: string;
  currentStage?: string;
  onSubmitted?: () => void;
}

export const ConsultResultForm: React.FC<ConsultResultFormProps> = ({
  consultationId,
  currentStage,
  onSubmitted,
}) => {
  const { t } = useI18n();
  const utils = trpc.useUtils();
  const [resultType, setResultType] = useState<"missed" | "completed" | "promising" | "rejected">("completed");
  const [note, setNote] = useState("");
  const [nextAction, setNextAction] = useState("followup");

  const addActivityMut = trpc.leadTimeline.addActivity.useMutation();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!note.trim()) return;

    let newStage = currentStage;
    if (resultType === "completed") newStage = "contract_ready";
    else if (resultType === "promising") newStage = "consulting";
    else if (resultType === "missed") newStage = "contact_failed";
    else if (resultType === "rejected") newStage = "cancelled";

    const typeLabel =
      resultType === "completed"
        ? t("consultResult.typeCompleted")
        : resultType === "promising"
        ? t("consultResult.typePromising")
        : resultType === "missed"
        ? t("consultResult.typeMissed")
        : t("consultResult.typeRejected");

    addActivityMut.mutate(
      {
        consultationId,
        type: "call",
        note: `[${typeLabel}] ${note.trim()} (다음 액션: ${nextAction})`,
        newStage,
        metadata: { resultType, nextAction },
      },
      withFeedback(utils, {
        success: "상담 결과가 기록되었습니다",
        invalidate: [
          () => utils.leadTimeline.invalidate(),
          () => utils.consultations.invalidate(),
        ],
        onSuccess: () => {
          setNote("");
          onSubmitted?.();
        },
      })
    );
  };

  const types = [
    { key: "completed", label: t("consultResult.typeCompleted"), icon: CheckCircle, color: "text-emerald-400 border-emerald-500/30 bg-emerald-500/10" },
    { key: "promising", label: t("consultResult.typePromising"), icon: Clock, color: "text-blue-400 border-blue-500/30 bg-blue-500/10" },
    { key: "missed", label: t("consultResult.typeMissed"), icon: PhoneCall, color: "text-amber-400 border-amber-500/30 bg-amber-500/10" },
    { key: "rejected", label: t("consultResult.typeRejected"), icon: XCircle, color: "text-rose-400 border-rose-500/30 bg-rose-500/10" },
  ] as const;

  return (
    <form onSubmit={handleSubmit} className="space-y-4 rounded-xl border border-slate-800 bg-slate-900/60 p-4">
      <div className="flex items-center justify-between">
        <h4 className="text-sm font-semibold text-slate-200">{t("consultResult.title")}</h4>
        <span className="text-xs text-slate-500">{t("consultResult.subtitle")}</span>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {types.map((tp) => {
          const Icon = tp.icon;
          const isSelected = resultType === tp.key;
          return (
            <button
              key={tp.key}
              type="button"
              onClick={() => setResultType(tp.key)}
              className={`flex items-center justify-center gap-1.5 rounded-lg border p-2.5 text-xs font-medium transition-all ${
                isSelected
                  ? `${tp.color} ring-1 ring-white/20`
                  : "border-slate-800 bg-slate-950/40 text-slate-400 hover:border-slate-700"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{tp.label}</span>
            </button>
          );
        })}
      </div>

      <div>
        <label className="mb-1 block text-xs font-medium text-slate-400">{t("consultResult.memoLabel")}</label>
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder={t("consultResult.memoPlaceholder")}
          required
          rows={3}
          className="w-full rounded-lg border border-slate-800 bg-slate-950/70 p-2.5 text-xs text-slate-200 placeholder-slate-600 focus:border-cyan-500 focus:outline-none"
        />
      </div>

      <div className="flex items-center justify-between gap-3">
        <div className="flex-1">
          <select
            value={nextAction}
            onChange={(e) => setNextAction(e.target.value)}
            className="w-full rounded-lg border border-slate-800 bg-slate-950/70 p-2 text-xs text-slate-300 focus:border-cyan-500 focus:outline-none"
          >
            <option value="followup">{t("consultResult.actionFollowup")}</option>
            <option value="quote">{t("consultResult.actionQuote")}</option>
            <option value="visit">{t("consultResult.actionVisit")}</option>
            <option value="close">{t("consultResult.actionClose")}</option>
          </select>
        </div>
        <button
          type="submit"
          disabled={addActivityMut.isPending || !note.trim()}
          className="flex items-center gap-1.5 rounded-lg bg-cyan-600 px-4 py-2 text-xs font-medium text-white hover:bg-cyan-500 disabled:opacity-50"
        >
          {addActivityMut.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
          <span>{t("consultResult.submit")}</span>
        </button>
      </div>
    </form>
  );
};

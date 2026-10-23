import React, { useState } from "react";
import { trpc } from "@/lib/trpc";
import { useI18n } from "@/lib/i18n/useI18n";
import { FileText, Save, Download, Loader2, Check } from "lucide-react";
import { withFeedback } from "@/lib/adminMutationFeedback";
import { fmtKst } from "@/lib/adminDate";
import { useRequestKey } from "@/hooks/useRequestKey";
import { formatWon } from "@/lib/formatMoney";

export interface EstimateEditorProps {
  consultationId: string;
  initialMonthlyTotal?: number;
  initialTerm?: number;
  onSaved?: () => void;
  previewOnly?: boolean;
}

export const EstimateEditor: React.FC<EstimateEditorProps> = ({
  consultationId,
  initialMonthlyTotal = 0,
  initialTerm = 36,
  onSaved,
  previewOnly,
}) => {
  const { t } = useI18n();
  const [monthlyTotal, setMonthlyTotal] = useState(initialMonthlyTotal);
  const [term, setTerm] = useState(initialTerm);
  const [discountAmount, setDiscountAmount] = useState(0);
  const [notes, setNotes] = useState("");
  const [isSaved, setIsSaved] = useState(false);
  const utils = trpc.useUtils();
  const { keyFor, reset: resetKey } = useRequestKey();

  const saveMut = trpc.appointments.saveEstimate.useMutation(
    withFeedback(utils, {
      success: "견적이 성공적으로 저장되었습니다.",
      invalidate: [() => utils.appointments.list.invalidate(), () => utils.consultations.invalidate()],
      onSuccess: () => {
        setIsSaved(true);
        resetKey();
        setTimeout(() => setIsSaved(false), 3000);
        onSaved?.();
      },
    })
  );

  const finalMonthly = Math.max(0, monthlyTotal - discountAmount);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!consultationId) return;

    const n = notes.trim();
    const planJsonPayload = {
      term: `${term}개월`,
      originalMonthly: monthlyTotal,
      discountAmount,
      finalMonthly,
      monthlyTotal: finalMonthly,
      termMonths: term,
      ...(n ? { notes: n } : {}),
    };
    const fp = JSON.stringify({
      consultationId,
      monthlyTotal: finalMonthly,
      planJson: planJsonPayload,
      ...(n ? { notes: n } : {}),
    });
    const requestId = keyFor(fp);

    await saveMut.mutateAsync({
      consultationId,
      monthlyTotal: finalMonthly,
      planJson: {
        ...planJsonPayload,
        updatedAt: new Date().toISOString(),
      },
      notes: n || undefined,
      requestId,
    });
  };

  const handleDownloadPdf = () => {
    const content = `[코웨이 맞춤 견적서]\n상담번호: ${consultationId}\n약정: ${term}개월\n월 요금: ${finalMonthly.toLocaleString()}원 (할인: ${discountAmount.toLocaleString()}원)\n비고: ${notes || "없음"}\n발행일: ${fmtKst(new Date(), { year: "numeric", month: "2-digit", day: "2-digit" })}`;
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `COWAY_견적서_${consultationId}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <form onSubmit={handleSave} className="space-y-4 rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-5">
      <div className="flex items-center justify-between border-b border-[var(--admin-card-border)] pb-3">
        <div className="flex items-center gap-2">
          <FileText className="h-4 w-4 text-[var(--admin-accent-text)]" />
          <h4 className="text-xs font-bold text-[var(--admin-text-main)]">{t("estimate.editorTitle")}</h4>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadPdf}
            className="flex items-center gap-1 rounded-lg border border-[var(--admin-card-border)] bg-[var(--admin-card)] px-2.5 py-1 text-xs text-[var(--admin-text-muted)] hover:text-[var(--admin-text-main)]"
          >
            <Download className="h-3 w-3" />
            <span>{t("estimate.downloadPdf")}</span>
          </button>
          {!previewOnly && (<button
            type="submit"
            disabled={saveMut.isPending}
            className="flex items-center gap-1 rounded-lg bg-[var(--admin-accent)] px-3 py-1 text-xs font-bold text-[var(--admin-on-accent)] hover:opacity-90 disabled:opacity-50"
          >
            {saveMut.isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : isSaved ? <Check className="h-3 w-3 text-[var(--admin-success-text)]" /> : <Save className="h-3 w-3" />}
            <span>{isSaved ? t("estimate.saved") : t("estimate.saveBtn")}</span>
          </button>)}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="mb-1 block text-xs text-[var(--admin-text-muted)]">{t("estimate.baseMonthly")}</label>
          <input
            type="number"
            value={monthlyTotal}
            onChange={(e) => setMonthlyTotal(Number(e.target.value))}
            min={0}
            step={100}
            className="w-full rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-2 text-xs text-[var(--admin-text-main)] focus:border-[var(--admin-accent)] focus:outline-none"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs text-[var(--admin-text-muted)]">{t("estimate.term")}</label>
          <select
            value={term}
            onChange={(e) => setTerm(Number(e.target.value))}
            className="w-full rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-2 text-xs text-[var(--admin-text-main)] focus:border-[var(--admin-accent)] focus:outline-none"
          >
            <option value={36}>36개월 (3년)</option>
            <option value={60}>60개월 (5년)</option>
            <option value={72}>72개월 (6년)</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="mb-1 block text-xs text-[var(--admin-text-muted)]">{t("estimate.discountAmount")}</label>
          <input
            type="number"
            value={discountAmount}
            onChange={(e) => setDiscountAmount(Number(e.target.value))}
            min={0}
            step={500}
            className="w-full rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-2 text-xs text-[var(--admin-text-main)] focus:border-[var(--admin-accent)] focus:outline-none"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs text-[var(--admin-text-muted)]">{t("estimate.finalMonthly")}</label>
          <div className="rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-accent-glow)] p-2 text-xs font-bold text-[var(--admin-accent-text)]">
            {finalMonthly <= 0 ? formatWon(0, { t }) : `${finalMonthly.toLocaleString()}원/월`}
          </div>
        </div>
      </div>

      <div>
        <label className="mb-1 block text-xs text-[var(--admin-text-muted)]">{t("estimate.notes")}</label>
        <input
          type="text"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder={t("estimate.notesPlaceholder")}
          className="w-full rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-2 text-xs text-[var(--admin-text-main)] focus:border-[var(--admin-accent)] focus:outline-none"
        />
      </div>
    </form>
  );
};
export default EstimateEditor;

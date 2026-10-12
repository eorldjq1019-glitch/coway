import React, { useState, useEffect } from "react";
import { MessageSquare, Plus, Trash2, Check, Loader2 } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { useI18n } from "@/lib/i18n/useI18n";
import { fromSalesCopyValue, toSalesCopyValue, SalesCopyFormState, createEmptySalesCopyForm } from "./salesCopyForm";

export function AdminSalesCopyEditor({ isPresident }: { isPresident: boolean }) {
  const { t } = useI18n(), utils = trpc.useUtils(), configsQuery = trpc.systemConfigs.list.useQuery();
  const saveMut = trpc.systemConfigs.save.useMutation();
  const [form, setForm] = useState<SalesCopyFormState>(createEmptySalesCopyForm());
  const [activeTab, setActiveTab] = useState<"price" | "term" | "family" | "care">("price");
  const [savedSuccess, setSavedSuccess] = useState(false);

  useEffect(() => {
    if (!configsQuery.data) return;
    const found = configsQuery.data.find((c: any) => c.key === "salesCopy");
    if (found?.valueJson) setForm(fromSalesCopyValue(found.valueJson));
  }, [configsQuery.data]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isPresident) return;
    try {
      const payload = toSalesCopyValue(form);
      await saveMut.mutateAsync({ key: "salesCopy", valueJson: payload, isSecret: 0 });
      utils.systemConfigs.invalidate();
      if ((utils.systemConfigs as any).listAgentSafe?.invalidate) (utils.systemConfigs as any).listAgentSafe.invalidate();
      setSavedSuccess(true);
      toast.success(t("systemConfig.salesCopySaved"));
      setTimeout(() => setSavedSuccess(false), 3000);
    } catch (err: any) { toast.error(err?.message || "저장 실패"); }
  };

  const updateScript = (tab: "price" | "term" | "family" | "care", field: "title" | "script" | "point", val: string) => {
    setForm((p) => ({ ...p, objectionScripts: { ...p.objectionScripts, [tab]: { ...p.objectionScripts[tab], [field]: val } } }));
  };

  const addBattleRow = () => {
    setForm((p) => ({ ...p, battleCard: [...p.battleCard, { spec: "", coway: "", competitor: "", impact: "", cowayWin: true }] }));
  };

  const removeBattleRow = (index: number) => {
    setForm((p) => ({ ...p, battleCard: p.battleCard.filter((_, i) => i !== index) }));
  };

  const updateBattleRow = (index: number, field: string, val: any) => {
    setForm((p) => ({ ...p, battleCard: p.battleCard.map((row, i) => (i === index ? { ...row, [field]: val } : row)) }));
  };

  return (
    <form onSubmit={handleSave} className="space-y-4 rounded-xl border border-[var(--admin-card-border)] bg-[color-mix(in_srgb,var(--admin-card)_60%,transparent)] p-4 sm:p-6">
      <div className="flex items-center justify-between border-b border-[var(--admin-card-border)] pb-3">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-bold text-[var(--admin-text-main)]">
            <MessageSquare className="h-4 w-4 text-[var(--admin-accent-text)]" /><span>{t("systemConfig.salesCopyTitle")}</span>
          </h3>
          <p className="text-xs text-[var(--admin-text-muted)]">상담 화법 치트시트, 팩트 비교표, 문자 발송 문구를 관리합니다.</p>
        </div>
        <button type="submit" disabled={saveMut.isPending || !isPresident} className="flex items-center gap-1.5 rounded-xl bg-[var(--admin-accent)] px-4 py-1.5 text-xs font-bold text-[var(--admin-on-accent)] hover:opacity-90 disabled:opacity-50">
          {saveMut.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : savedSuccess ? <Check className="h-3.5 w-3.5 text-[var(--admin-success)]" /> : null}
          <span>{savedSuccess ? t("systemConfig.saved") : t("systemConfig.saveBtn")}</span>
        </button>
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-[var(--admin-text-main)]">반론 극복 화법 (4종)</span>
          <span className="text-[11px] text-[var(--admin-text-muted)]">멘트 안 {'{monthlyFee}'}·{'{dailyFee}'} 는 실제 요금으로 바뀝니다.</span>
        </div>
        <div className="flex gap-1.5">
          {(["price", "term", "family", "care"] as const).map((tab) => (
            <button key={tab} type="button" onClick={() => setActiveTab(tab)} className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${activeTab === tab ? "bg-[var(--admin-accent)] text-[var(--admin-on-accent)]" : "bg-[var(--admin-bg)] text-[var(--admin-text-muted)] border border-[var(--admin-card-border)]"}`}>
              {tab === "price" ? "가격" : tab === "term" ? "약정" : tab === "family" ? "가족 상의" : "관리"}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 bg-[var(--admin-bg)] p-3 rounded-lg border border-[var(--admin-card-border)]">
          <div className="sm:col-span-2">
            <label className="block text-[11px] text-[var(--admin-text-muted)] mb-1">제목</label>
            <input type="text" value={form.objectionScripts[activeTab].title} onChange={(e) => updateScript(activeTab, "title", e.target.value)} className="w-full rounded-lg border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-1.5 text-xs text-[var(--admin-text-main)] focus:outline-none" />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-[11px] text-[var(--admin-text-muted)] mb-1">추천 멘트</label>
            <textarea rows={2} value={form.objectionScripts[activeTab].script} onChange={(e) => updateScript(activeTab, "script", e.target.value)} className="w-full rounded-lg border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-1.5 text-xs text-[var(--admin-text-main)] focus:outline-none" />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-[11px] text-[var(--admin-text-muted)] mb-1">핵심 포인트</label>
            <input type="text" value={form.objectionScripts[activeTab].point} onChange={(e) => updateScript(activeTab, "point", e.target.value)} className="w-full rounded-lg border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-1.5 text-xs text-[var(--admin-text-main)] focus:outline-none" />
          </div>
        </div>
      </div>

      <div className="space-y-3 border-t border-[var(--admin-card-border)] pt-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-[var(--admin-text-main)]">타사 팩트 비교표</span>
          <button type="button" onClick={addBattleRow} className="flex items-center gap-1 text-[11px] font-bold text-[var(--admin-accent-text)]"><Plus size={13} /> 행 추가</button>
        </div>
        {form.battleCard.map((row, idx) => (
          <div key={idx} className="grid grid-cols-2 sm:grid-cols-5 gap-2 bg-[var(--admin-bg)] p-2.5 rounded-lg border border-[var(--admin-card-border)] items-center">
            <input type="text" placeholder="비교 항목" value={row.spec} onChange={(e) => updateBattleRow(idx, "spec", e.target.value)} className="rounded-lg border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-1 text-xs text-[var(--admin-text-main)]" />
            <input type="text" placeholder="코웨이" value={row.coway} onChange={(e) => updateBattleRow(idx, "coway", e.target.value)} className="rounded-lg border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-1 text-xs text-[var(--admin-text-main)]" />
            <input type="text" placeholder="타사" value={row.competitor} onChange={(e) => updateBattleRow(idx, "competitor", e.target.value)} className="rounded-lg border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-1 text-xs text-[var(--admin-text-main)]" />
            <input type="text" placeholder="고객에게 의미" value={row.impact} onChange={(e) => updateBattleRow(idx, "impact", e.target.value)} className="rounded-lg border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-1 text-xs text-[var(--admin-text-main)]" />
            <div className="flex items-center justify-between col-span-2 sm:col-span-1">
              <label className="flex items-center gap-1 text-[11px] text-[var(--admin-text-muted)] cursor-pointer">
                <input type="checkbox" checked={row.cowayWin} onChange={(e) => updateBattleRow(idx, "cowayWin", e.target.checked)} /><span>우위</span>
              </label>
              <button type="button" onClick={() => removeBattleRow(idx)} className="text-[var(--admin-danger-text)] p-1" aria-label="삭제"><Trash2 size={13} /></button>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 border-t border-[var(--admin-card-border)] pt-3">
        <div>
          <label className="block text-xs font-bold text-[var(--admin-text-main)] mb-1">문자 공유 문구 (shareText)</label>
          <textarea rows={2} value={form.shareText} onChange={(e) => setForm((p) => ({ ...p, shareText: e.target.value }))} className="w-full rounded-lg border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-2 text-xs text-[var(--admin-text-main)] focus:outline-none" />
        </div>
        <div>
          <label className="block text-xs font-bold text-[var(--admin-text-main)] mb-1">한 줄 핵심 소개 (corePitch)</label>
          <textarea rows={2} value={form.corePitch} onChange={(e) => setForm((p) => ({ ...p, corePitch: e.target.value }))} className="w-full rounded-lg border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-2 text-xs text-[var(--admin-text-main)] focus:outline-none" />
        </div>
      </div>
    </form>
  );
}

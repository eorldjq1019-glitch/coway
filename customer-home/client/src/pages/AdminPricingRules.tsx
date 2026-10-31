import { useState, useEffect } from "react";
import { trpc } from "@/lib/trpc";
import { withFeedback } from "@/lib/adminMutationFeedback";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Save, Trash2, Tag, ShieldCheck } from "lucide-react";
import type { GlobalPricingRules, SpecialCode } from "../../../shared/pricing";
import { ADMIN_STATE_TEXT } from "@/lib/adminStateText";
import { validatePricingRules, diffPricingRules, RuleDiffItem, PRICING_DIALOG_TEXT } from "../../../shared/pricingRulesGuard";
import { PricingSaveConfirm } from "@/components/admin/PricingSaveConfirm";
import AdminShell from "./AdminShell";
import { AdminCardDiscountEditor } from "@/components/admin/AdminCardDiscountEditor";
import { AdminPriceTableBulk } from "@/components/admin/pricing/AdminPriceTableBulk";
import { AdminPricingHistory } from "@/components/admin/pricing/AdminPricingHistory";
import { AdminPricingRulesExtra } from "@/components/admin/pricing/AdminPricingRulesExtra";
import { AdminSpecialCodeStats } from "@/components/admin/pricing/AdminSpecialCodeStats";
import { AdminPartnerCommissionTab } from "@/components/admin/AdminPartnerCommissionTab";
import { WonHint } from "@/components/admin/WonHint";

export function AdminPricingRules() {
  const utils = trpc.useUtils();
  const { data: serverRules, isError: isRulesError, refetch: refetchRules } = trpc.pricingRules.get.useQuery();
  const saveMutation = trpc.pricingRules.save.useMutation();
  const { data: specialCodesData } = trpc.pricingRules.specialCodes.list.useQuery();
  const createCodeMutation = trpc.pricingRules.specialCodes.create.useMutation();
  const deleteCodeMutation = trpc.pricingRules.specialCodes.delete.useMutation();

  const [activeTab, setActiveTab] = useState<"rules" | "bulk" | "history" | "stats" | "partnerCommission">("rules");
  const [rules, setRules] = useState<GlobalPricingRules | null>(null);
  const [newCode, setNewCode] = useState({ code: "", label: "" });
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [diffChanges, setDiffChanges] = useState<RuleDiffItem[]>([]);

  useEffect(() => {
    if (serverRules && !isRulesError) setRules(serverRules);
  }, [serverRules, isRulesError]);

  const handleSaveRules = () => {
    if (!rules || saveMutation.isPending || isRulesError) return;
    const errors = validatePricingRules(rules);
    if (errors.length > 0) { toast.error(errors[0]); return; }
    const changes = diffPricingRules(serverRules ?? null, rules);
    if (changes.length === 0) { toast.info(PRICING_DIALOG_TEXT.noChanges); return; }
    setDiffChanges(changes);
    setConfirmOpen(true);
  };

  const handleConfirmSave = () => {
    if (!rules || saveMutation.isPending || isRulesError) return;
    saveMutation.mutate({ rules, expectedVersion: rules.version ?? 1 }, withFeedback(utils, {
      success: PRICING_DIALOG_TEXT.savedSuccess,
      invalidate: [() => utils.pricingRules.invalidate()],
      onSuccess: () => setConfirmOpen(false),
    }));
  };

  const handleAddCode = () => {
    if (!newCode.code || !newCode.label || createCodeMutation.isPending) {
      if (!newCode.code || !newCode.label) toast.error("코드와 라벨을 입력해주세요.");
      return;
    }
    createCodeMutation.mutate(
      { code: newCode.code.trim().toUpperCase(), label: newCode.label.trim(), channel: "special", validFrom: "2026-01-01", validTo: "2099-12-31", active: true },
      withFeedback(utils, {
        success: "특판 코드가 생성되었습니다.",
        invalidate: [() => utils.pricingRules.specialCodes.invalidate()],
        onSuccess: () => setNewCode({ code: "", label: "" }),
      })
    );
  };

  const handleDeleteCode = (code: string) => {
    if (deleteCodeMutation.isPending) return;
    if (!window.confirm(`특판 코드 "${code}"를 정말 삭제하시겠습니까?`)) return;
    deleteCodeMutation.mutate({ code }, withFeedback(utils, {
      success: "특판 코드가 삭제되었습니다.",
      invalidate: [() => utils.pricingRules.specialCodes.invalidate()],
    }));
  };

  return (
    <AdminShell eyebrow="PRICING RULES" title="가격 규칙">
      <div className="p-6 max-w-6xl mx-auto space-y-6">
        <div className="flex items-center justify-between border-b pb-4">
          <div>
            <h1 className="text-xl font-bold" style={{ color: "var(--admin-text-main)" }}>전역 가격 규칙 및 특판 코드 관리</h1>
            <p className="text-xs mt-1" style={{ color: "var(--admin-text-muted)" }}>
              자동이체 할인, 등록비, 동시구매 결합할인, 정수기 위약금율, 제휴카드 할인 구간과 특판 코드를 관리합니다. (v{rules?.version || 1})
            </p>
          </div>
          {activeTab === "rules" && (
            <Button onClick={handleSaveRules} className="gap-1.5" disabled={!rules || saveMutation.isPending || isRulesError}>
              <Save className="w-4 h-4" /> {saveMutation.isPending ? ADMIN_STATE_TEXT.saving : "규칙 저장"}
            </Button>
          )}
        </div>

        <div className="flex flex-wrap gap-2 border-b pb-2">
          <Button size="sm" variant={activeTab === "rules" ? "default" : "outline"} onClick={() => setActiveTab("rules")} className="text-xs h-8">공통 할인 정책·특판 코드</Button>
          <Button size="sm" variant={activeTab === "bulk" ? "default" : "outline"} onClick={() => setActiveTab("bulk")} className="text-xs h-8">가격표 엑셀 일괄</Button>
          <Button size="sm" variant={activeTab === "history" ? "default" : "outline"} onClick={() => setActiveTab("history")} className="text-xs h-8">가격 이력 조회</Button>
          <Button size="sm" variant={activeTab === "stats" ? "default" : "outline"} onClick={() => setActiveTab("stats")} className="text-xs h-8">특판 성과 분석</Button>
          <Button size="sm" variant={activeTab === "partnerCommission" ? "default" : "outline"} onClick={() => setActiveTab("partnerCommission")} className="text-xs h-8">장팀장렌탈 제품 단가</Button>
        </div>

        {activeTab === "bulk" && <AdminPriceTableBulk />}
        {activeTab === "history" && <AdminPricingHistory />}
        {activeTab === "stats" && <AdminSpecialCodeStats />}
        {activeTab === "partnerCommission" && <AdminPartnerCommissionTab />}

        {activeTab === "rules" && isRulesError && (
          <div className="p-4 border rounded-lg flex items-center justify-between text-xs" style={{ background: "var(--admin-card)", borderColor: "var(--admin-card-border)", color: "var(--admin-danger, #ef4444)" }}>
            <div>
              <p className="font-semibold">{ADMIN_STATE_TEXT.loadFailTitle}</p>
              <p className="mt-0.5" style={{ color: "var(--admin-text-muted)" }}>{ADMIN_STATE_TEXT.loadFailDesc}</p>
            </div>
            <Button size="sm" variant="outline" onClick={() => refetchRules()} className="text-xs h-7">{ADMIN_STATE_TEXT.retry}</Button>
          </div>
        )}

        {activeTab === "rules" && rules && !isRulesError && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="p-5 border rounded-lg space-y-4" style={{ background: "var(--admin-card)", borderColor: "var(--admin-card-border)" }}>
              <h2 className="text-sm font-semibold flex items-center gap-2" style={{ color: "var(--admin-text-main)" }}><ShieldCheck className="w-4 h-4 text-primary" /> 공통 렌탈 정책</h2>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <Label className="text-xs" style={{ color: "var(--admin-text-main)" }}>자동이체 할인 (원/월)</Label>
                  <Input type="number" value={Number.isNaN(rules.autoDebitDiscount) ? "" : rules.autoDebitDiscount} onChange={(e) => setRules({ ...rules, autoDebitDiscount: e.target.value === "" ? NaN : parseInt(e.target.value, 10) })} className="h-8 mt-1" style={{ background: "var(--admin-bg)", color: "var(--admin-text-main)" }} />
                  <WonHint value={rules.autoDebitDiscount} />
                </div>
                <div>
                  <Label className="text-xs" style={{ color: "var(--admin-text-main)" }}>등록비 (원)</Label>
                  <Input type="number" value={Number.isNaN(rules.registrationFee) ? "" : rules.registrationFee} onChange={(e) => setRules({ ...rules, registrationFee: e.target.value === "" ? NaN : parseInt(e.target.value, 10) })} className="h-8 mt-1" style={{ background: "var(--admin-bg)", color: "var(--admin-text-main)" }} />
                  <WonHint value={rules.registrationFee} />
                </div>
                <div>
                  <Label className="text-xs" style={{ color: "var(--admin-text-main)" }}>동시구매 결합할인율 (%)</Label>
                  <Input type="number" value={Number.isNaN(rules.bundle.simultaneousRate) ? "" : rules.bundle.simultaneousRate} onChange={(e) => setRules({ ...rules, bundle: { ...rules.bundle, simultaneousRate: e.target.value === "" ? NaN : parseInt(e.target.value, 10) } })} className="h-8 mt-1" style={{ background: "var(--admin-bg)", color: "var(--admin-text-main)" }} />
                </div>
                <div>
                  <Label className="text-xs" style={{ color: "var(--admin-text-main)" }}>정수기군 위약금율 (%)</Label>
                  <Input type="number" value={Number.isNaN(rules.penalty.purifierGroupRate) ? "" : rules.penalty.purifierGroupRate} onChange={(e) => setRules({ ...rules, penalty: { ...rules.penalty, purifierGroupRate: e.target.value === "" ? NaN : parseInt(e.target.value, 10) } })} className="h-8 mt-1" style={{ background: "var(--admin-bg)", color: "var(--admin-text-main)" }} />
                </div>
              </div>
            </div>

            <div className="p-5 border rounded-lg space-y-4" style={{ background: "var(--admin-card)", borderColor: "var(--admin-card-border)" }}>
              <h2 className="text-sm font-semibold flex items-center gap-2" style={{ color: "var(--admin-text-main)" }}><Tag className="w-4 h-4 text-primary" /> 특판 프로모션 코드</h2>
              <div className="flex gap-2">
                <Input placeholder="코드 (예: VIP2026)" value={newCode.code} onChange={(e) => setNewCode({ ...newCode, code: e.target.value })} className="h-8 text-xs font-mono" style={{ background: "var(--admin-bg)", color: "var(--admin-text-main)" }} />
                <Input placeholder="라벨 (예: 임직원 특판)" value={newCode.label} onChange={(e) => setNewCode({ ...newCode, label: e.target.value })} className="h-8 text-xs" style={{ background: "var(--admin-bg)", color: "var(--admin-text-main)" }} />
                <Button size="sm" onClick={handleAddCode} className="h-8 text-xs shrink-0" disabled={createCodeMutation.isPending}>
                  {createCodeMutation.isPending ? "추가 중..." : "추가"}
                </Button>
              </div>
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {(specialCodesData || []).map((sc: SpecialCode) => (
                  <div key={sc.code} className="flex items-center justify-between p-2 border rounded text-xs">
                    <div><span className="font-mono font-bold mr-2" style={{ color: "var(--admin-accent-text)" }}>{sc.code}</span><span>{sc.label}</span></div>
                    <Button size="sm" variant="ghost" className="text-destructive h-6 w-6 p-0" onClick={() => handleDeleteCode(sc.code)} disabled={deleteCodeMutation.isPending}>
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                ))}
              </div>
            </div>

            <AdminPricingRulesExtra rules={rules} onChange={setRules} />
            <div className="md:col-span-2">
              <AdminCardDiscountEditor cards={rules.cards} onChange={(cards) => setRules({ ...rules, cards })} />
            </div>
          </div>
        )}

        <PricingSaveConfirm
          open={confirmOpen}
          onOpenChange={setConfirmOpen}
          changes={diffChanges}
          onConfirm={handleConfirmSave}
          pending={saveMutation.isPending}
        />
      </div>
    </AdminShell>
  );
}

export default AdminPricingRules;

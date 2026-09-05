import { useState, useEffect } from "react";
import { trpc } from "@/lib/trpc";
import { withFeedback } from "@/lib/adminMutationFeedback";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Save, Plus, Trash2, CreditCard, Tag, ShieldCheck } from "lucide-react";
import type { GlobalPricingRules, SpecialCode } from "../../../shared/pricing";

import AdminShell from "./AdminShell";
import { AdminPriceTableBulk } from "@/components/admin/pricing/AdminPriceTableBulk";
import { AdminPricingHistory } from "@/components/admin/pricing/AdminPricingHistory";
import { AdminSpecialCodeStats } from "@/components/admin/pricing/AdminSpecialCodeStats";

function RoleGate({ minRole, children }: { minRole: string; children: React.ReactNode }) {
  return <div data-min-role={minRole}>{children}</div>;
}

export function AdminPricingRules() {
  const utils = trpc.useUtils();
  const { data: serverRules, isLoading, refetch } = trpc.pricingRules.get.useQuery();
  const saveMutation = trpc.pricingRules.save.useMutation();
  const { data: specialCodesData, refetch: refetchCodes } = trpc.pricingRules.specialCodes.list.useQuery();
  const createCodeMutation = trpc.pricingRules.specialCodes.create.useMutation();
  const deleteCodeMutation = trpc.pricingRules.specialCodes.delete.useMutation();

  const [activeTab, setActiveTab] = useState<"rules" | "bulk" | "history" | "stats">("rules");
  const [rules, setRules] = useState<GlobalPricingRules | null>(null);
  const [newCode, setNewCode] = useState({ code: "", label: "" });

  useEffect(() => {
    if (serverRules) setRules(serverRules);
  }, [serverRules]);

  const handleSaveRules = () => {
    if (!rules) return;
    saveMutation.mutate(
      { rules },
      withFeedback(utils, {
        success: "전역 가격 규칙 및 제휴카드 설정이 저장되었습니다.",
        invalidate: [() => utils.pricingRules.invalidate()],
      })
    );
  };

  const handleAddCode = () => {
    if (!newCode.code || !newCode.label) {
      toast.error("코드와 라벨을 입력해주세요.");
      return;
    }
    createCodeMutation.mutate(
      {
        code: newCode.code.trim().toUpperCase(),
        label: newCode.label.trim(),
        channel: "special",
        validFrom: "2026-01-01",
        validTo: "2099-12-31",
        active: true,
      },
      withFeedback(utils, {
        success: "특판 코드가 생성되었습니다.",
        invalidate: [() => utils.pricingRules.specialCodes.invalidate()],
        onSuccess: () => setNewCode({ code: "", label: "" }),
      })
    );
  };

  const handleDeleteCode = (code: string) => {
    deleteCodeMutation.mutate(
      { code },
      withFeedback(utils, {
        success: "특판 코드가 삭제되었습니다.",
        invalidate: [() => utils.pricingRules.specialCodes.invalidate()],
      })
    );
  };

  return (
    <AdminShell eyebrow="PRICING RULES" title="가격 규칙">
      <RoleGate minRole="president">
        <div className="p-6 max-w-6xl mx-auto space-y-6">
        <div className="flex items-center justify-between border-b pb-4">
          <div>
            <h1 className="text-xl font-bold text-foreground">전역 가격 규칙 및 특판 코드 관리</h1>
            <p className="text-xs text-muted-foreground mt-1">
              제휴카드 할인 구간, 자동이체, 등록비 분납, 결합/선납 할인 및 특판 코드를 통합 관리합니다. (v{rules?.version || 1})
            </p>
          </div>
          {activeTab === "rules" && (
            <Button onClick={handleSaveRules} className="gap-1.5" disabled={!rules}>
              <Save className="w-4 h-4" /> 규칙 저장
            </Button>
          )}
        </div>

        {/* 탭 네비게이션 */}
        <div className="flex gap-2 border-b pb-2">
          <Button size="sm" variant={activeTab === "rules" ? "default" : "outline"} onClick={() => setActiveTab("rules")} className="text-xs h-8">전역 정책 & 특판코드</Button>
          <Button size="sm" variant={activeTab === "bulk" ? "default" : "outline"} onClick={() => setActiveTab("bulk")} className="text-xs h-8">가격표 엑셀 일괄</Button>
          <Button size="sm" variant={activeTab === "history" ? "default" : "outline"} onClick={() => setActiveTab("history")} className="text-xs h-8">가격 이력 조회</Button>
          <Button size="sm" variant={activeTab === "stats" ? "default" : "outline"} onClick={() => setActiveTab("stats")} className="text-xs h-8">특판 성과 분석</Button>
        </div>

        {activeTab === "bulk" && <AdminPriceTableBulk />}
        {activeTab === "history" && <AdminPricingHistory />}
        {activeTab === "stats" && <AdminSpecialCodeStats />}

        {activeTab === "rules" && rules && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="p-5 border rounded-lg bg-card space-y-4">
              <h2 className="text-sm font-semibold flex items-center gap-2"><ShieldCheck className="w-4 h-4 text-primary" /> 공통 렌탈 정책</h2>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div><Label className="text-xs">자동이체 할인 (원/월)</Label><Input type="number" value={rules.autoDebitDiscount} onChange={(e) => setRules({ ...rules, autoDebitDiscount: parseInt(e.target.value, 10) || 0 })} className="h-8 mt-1" /></div>
                <div><Label className="text-xs">등록비 (원)</Label><Input type="number" value={rules.registrationFee} onChange={(e) => setRules({ ...rules, registrationFee: parseInt(e.target.value, 10) || 0 })} className="h-8 mt-1" /></div>
                <div><Label className="text-xs">동시구매 결합할인율 (%)</Label><Input type="number" value={rules.bundle.simultaneousRate} onChange={(e) => setRules({ ...rules, bundle: { ...rules.bundle, simultaneousRate: parseInt(e.target.value, 10) || 0 } })} className="h-8 mt-1" /></div>
                <div><Label className="text-xs">정수기군 위약금율 (%)</Label><Input type="number" value={rules.penalty.purifierGroupRate} onChange={(e) => setRules({ ...rules, penalty: { ...rules.penalty, purifierGroupRate: parseInt(e.target.value, 10) || 0 } })} className="h-8 mt-1" /></div>
              </div>
            </div>

            <div className="p-5 border rounded-lg bg-card space-y-4">
              <h2 className="text-sm font-semibold flex items-center gap-2"><Tag className="w-4 h-4 text-primary" /> 특판 프로모션 코드 (specialCodes)</h2>
              <div className="flex gap-2">
                <Input placeholder="코드 (예: VIP2026)" value={newCode.code} onChange={(e) => setNewCode({ ...newCode, code: e.target.value })} className="h-8 text-xs font-mono" />
                <Input placeholder="라벨 (예: 임직원 특판)" value={newCode.label} onChange={(e) => setNewCode({ ...newCode, label: e.target.value })} className="h-8 text-xs" />
                <Button size="sm" onClick={handleAddCode} className="h-8 text-xs shrink-0">추가</Button>
              </div>
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {(specialCodesData || []).map((sc: SpecialCode) => (
                  <div key={sc.code} className="flex items-center justify-between p-2 border rounded text-xs">
                    <div><span className="font-mono font-bold text-primary mr-2">{sc.code}</span><span>{sc.label}</span></div>
                    <Button size="sm" variant="ghost" className="text-destructive h-6 w-6 p-0" onClick={() => handleDeleteCode(sc.code)}><Trash2 className="w-3.5 h-3.5" /></Button>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-5 border rounded-lg bg-card md:col-span-2 space-y-3">
              <h2 className="text-sm font-semibold flex items-center gap-2"><CreditCard className="w-4 h-4 text-primary" /> 제휴카드 청구할인 테이블 (9개 카드사)</h2>
              <div className="overflow-x-auto border rounded-md">
                <table className="w-full text-xs text-left">
                  <thead className="bg-muted/40 text-muted-foreground uppercase">
                    <tr><th className="p-2.5">카드사</th><th className="p-2.5 text-right">30만원 실적</th><th className="p-2.5 text-right">70만원 실적</th><th className="p-2.5 text-right">150만원 실적</th></tr>
                  </thead>
                  <tbody className="divide-y font-mono">
                    {rules.cards.map((c) => (
                      <tr key={c.issuer}>
                        <td className="p-2 font-sans font-medium">{c.issuer}카드</td>
                        <td className="p-2 text-right">{(c.tiers.find((t) => t.minSpend === 300000)?.discount || 0).toLocaleString()}원</td>
                        <td className="p-2 text-right">{(c.tiers.find((t) => t.minSpend === 700000)?.discount || 0).toLocaleString()}원</td>
                        <td className="p-2 text-right">{(c.tiers.find((t) => t.minSpend === 1500000)?.discount || 0).toLocaleString()}원</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
        </div>
      </RoleGate>
    </AdminShell>
  );
}

export default AdminPricingRules;

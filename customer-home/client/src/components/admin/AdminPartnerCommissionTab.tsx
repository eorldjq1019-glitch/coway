import React, { useEffect, useState } from "react";
import { Save } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { ExperienceState } from "@/components/ExperienceState";
import { ADMIN_STATE_TEXT } from "@/lib/adminStateText";
import { formatKoreanWon } from "@/lib/money";
import { monthKeyKst } from "@shared/kst";

const CATEGORIES = [
  "정수기", "공기청정기", "비데", "연수기", "매트리스",
  "의류청정기", "전기레인지", "안마의자", "가습기", "제습기",
  "에어컨", "음식물처리기", "원바디", "안마베드", "침대프레임",
] as const;

export function AdminPartnerCommissionTab() {
  const settings = trpc.partnerAdmin.settings.useQuery();
  const utils = trpc.useUtils();
  const [commissionPerUnit, setCommissionPerUnit] = useState("");
  const [commissionAsOf, setCommissionAsOf] = useState(monthKeyKst());
  const [byCategory, setByCategory] = useState<Record<string, string>>({});

  useEffect(() => {
    if (settings.data) {
      const d = settings.data as any;
      if (d.commission) {
        setCommissionPerUnit(d.commission.perUnitKrw != null ? String(d.commission.perUnitKrw) : "");
        setCommissionAsOf(d.commission.asOf || monthKeyKst());
        const m: Record<string, string> = {};
        for (const [k, v] of Object.entries(d.commission.byCategory || {})) {
          m[k] = String(v);
        }
        setByCategory(m);
      }
    }
  }, [settings.data]);

  const save = trpc.partnerAdmin.saveCommission.useMutation({
    onSuccess: () => {
      utils.partnerAdmin.settings.invalidate();
      toast.success("장팀장렌탈 수수료 단가를 저장했습니다.");
    },
    onError: (error) => toast.error(error.message),
  });

  const handleSave = () => {
    if (!commissionPerUnit?.trim() && CATEGORIES.some((cat) => !byCategory[cat]?.trim())) {
      toast.error(ADMIN_STATE_TEXT.commissionEmptyBlocked);
      return;
    }
    const defaultUnit = commissionPerUnit ? Math.max(0, parseInt(commissionPerUnit, 10)) : 0;
    const catMap: Record<string, number> = {};
    for (const cat of CATEGORIES) {
      const v = byCategory[cat];
      if (v && v.trim() && !isNaN(Number(v))) {
        catMap[cat] = Math.max(0, parseInt(v, 10));
      } else {
        catMap[cat] = defaultUnit;
      }
    }
    const asOf = commissionAsOf || monthKeyKst();
    save.mutate({
      perUnitKrw: commissionPerUnit ? Math.max(0, parseInt(commissionPerUnit, 10)) : null,
      byCategory: catMap as any,
      withholdingRate: 0.033,
      asOf,
    });
  };

  if (settings.isLoading && !settings.data) {
    return <ExperienceState kind="loading" title="수수료 설정을 불러오고 있어요." description="설정 정보를 확인하는 중입니다." />;
  }

  if (settings.isError) {
    return <ExperienceState kind="error" title="수수료 설정을 불러오지 못했어요." description="네트워크 상태를 확인해 주세요." actionLabel={ADMIN_STATE_TEXT.retry} onAction={() => settings.refetch()} />;
  }

  return (
    <div className="space-y-6">
      <div className="p-5 border rounded-lg bg-card space-y-4">
        <div>
          <h2 className="text-base font-semibold text-foreground">장팀장렌탈 제품군별 수수료 단가 및 정책 (commission)</h2>
          <p className="text-xs text-muted-foreground mt-1">
            장팀장렌탈 사이트 및 수익 계산기에 반영되는 제품군별 수수료 단가와 기준월을 설정합니다.
          </p>
        </div>

        <div className="flex flex-wrap gap-4 items-center pt-2">
          <label className="text-xs font-medium flex flex-col gap-1">
            기본 단가 (원):
            <input
              type="number"
              value={commissionPerUnit}
              onChange={(e) => setCommissionPerUnit(e.target.value)}
              placeholder="180000"
              className="h-8 px-3 text-xs border rounded bg-background text-foreground"
            />
            {formatKoreanWon(commissionPerUnit) && (
              <span className="text-[11px] text-muted-foreground">{formatKoreanWon(commissionPerUnit)}</span>
            )}
          </label>
          <label className="text-xs font-medium flex flex-col gap-1">
            기준월:
            <input
              type="month"
              value={commissionAsOf}
              onChange={(e) => setCommissionAsOf(e.target.value)}
              className="h-8 px-3 text-xs border rounded bg-background text-foreground"
            />
          </label>
          <span className="text-xs text-muted-foreground pt-5">
            원천징수율: <strong className="text-foreground">3.3%</strong> (고정)
          </span>
        </div>

        <div className="pt-2">
          <p className="text-xs font-semibold mb-2 text-foreground">
            제품군별 단가 15종 (byCategory, 빈칸=기본 단가):
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
            {CATEGORIES.map((cat) => (
              <div
                key={cat}
                className="text-xs border p-2 rounded bg-card text-foreground flex flex-col gap-1"
              >
                <span className="font-semibold truncate">{cat}</span>
                <input
                  type="number"
                  value={byCategory[cat] ?? ""}
                  onChange={(e) => setByCategory({ ...byCategory, [cat]: e.target.value })}
                  placeholder="기본"
                  className="w-full px-2 py-1 text-xs border rounded bg-background text-foreground"
                />
                {formatKoreanWon(byCategory[cat]) && (
                  <span className="text-[11px] text-muted-foreground">{formatKoreanWon(byCategory[cat])}</span>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="pt-4 border-t flex justify-end">
          <button
            type="button"
            onClick={handleSave}
            disabled={save.isPending}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded bg-primary text-primary-foreground hover:opacity-90 disabled:opacity-50"
          >
            <Save className="w-4 h-4" /> {save.isPending ? ADMIN_STATE_TEXT.saving : "장팀장렌탈 단가 저장"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default AdminPartnerCommissionTab;

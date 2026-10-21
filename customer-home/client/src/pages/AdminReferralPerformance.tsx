import { useMemo, useState } from "react";
import { RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { ROLE_RANK } from "@shared/roles";
import AdminShell from "./AdminShell";
import { AdminReferralSettlementCard } from "@/components/admin/AdminReferralSettlementCard";
import { SettlementRangeExport } from "@/components/admin/SettlementRangeExport";
import { SettlementSection } from "@/components/admin/SettlementSection";
import { AdminCommissionTableCard } from "@/components/admin/AdminCommissionTableCard";
import { AdminPartnerCodeIssuer } from "@/components/admin/AdminPartnerCodeIssuer";
import { AttributionDisputes } from "@/components/admin/AttributionDisputes";
import { type PerformanceItem } from "@/components/admin/partner-referrals/PerformanceRow";
import { ReferralPerformanceTable } from "@/components/admin/ReferralPerformanceTable";
import { buildReferralShareText, REFERRAL_UI_TEXT } from "@/lib/referralLink";
import "./AdminPartnerStyles.css";
import "./AdminReferralPerformance.css";

function PerformanceContent() {
  const performance = trpc.partnerAdmin.referralPerformance.useQuery({});
  const me = trpc.admin.me.useQuery();
  const userRole = me.data?.role ?? "agent";
  const isPresidentOrAbove = (ROLE_RANK[userRole] ?? 0) >= (ROLE_RANK.president ?? 4);

  const copyCode = async (code: string) => {
    await navigator.clipboard.writeText(code);
    toast.success(`추천인 코드 [${code}]를 복사했습니다.`);
  };

  const copyLink = async (code: string) => {
    // /m/${encodeURIComponent(code)}
    await navigator.clipboard.writeText(buildReferralShareText(code));
    toast.success(REFERRAL_UI_TEXT.copyShareSuccessToast);
  };

  const items = (performance.data ?? []) as PerformanceItem[];
  const totalUsages = useMemo(() => items.reduce((sum, i) => sum + i.usageCount, 0), [items]);

  const [targetItem, setTargetItem] = useState<PerformanceItem | null>(null);
  const [newCode, setNewCode] = useState("");
  const [confirmStep, setConfirmStep] = useState(false);

  const changeMutation = trpc.partnerAdmin.changeReferralCode.useMutation({
    onSuccess: (res) => {
      const totalMigrated = (res.migratedUsagesCount ?? 0) + (res.migratedConsultationCount ?? 0);
      toast.success(`코드가 [${res.newCode}]로 변경됐습니다 (${totalMigrated}건 이전)`);
      setTargetItem(null);
      setNewCode("");
      setConfirmStep(false);
      performance.refetch();
    },
    onError: (err) => {
      toast.error(err.message || "코드 변경 실패");
    },
  });

  return (
    <div className="partner-screen">
      <div className="partner-heading">
        <div>
          <p>추천인 정산 & 세무</p>
          <h1>추천인 실적 & 3.3% 세무 정산</h1>
          <span>추천인 코드·실적·세무 정산 현황을 실시간으로 확인합니다.</span>
        </div>
        <button className="partner-refresh" onClick={() => performance.refetch()}><RefreshCw size={15} /> 새로고침</button>
      </div>

      {isPresidentOrAbove && (
        <AdminPartnerCodeIssuer onCreated={() => performance.refetch()} />
      )}

      {isPresidentOrAbove && (
        <>
          <AdminCommissionTableCard />
          <AdminReferralSettlementCard totalUsages={totalUsages} referrals={items} />
          <SettlementRangeExport />
          <SettlementSection />
          <AttributionDisputes />
        </>
      )}

      <ReferralPerformanceTable
        items={items}
        isLoading={performance.isLoading}
        isError={performance.isError}
        isPresidentOrAbove={isPresidentOrAbove}
        onCopyCode={copyCode}
        onCopyLink={copyLink}
        onSelectChangeCode={(item) => { setTargetItem(item); setNewCode(""); setConfirmStep(false); }}
      />

      {targetItem && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000 }}>
          <div style={{ background: "var(--admin-card)", color: "var(--admin-text-main)", border: "1px solid var(--admin-card-border)", borderRadius: "12px", padding: "24px", maxWidth: "440px", width: "90%" }}>
            <h3 style={{ margin: "0 0 12px", fontSize: "18px", fontWeight: 700 }}>추천인 코드 변경</h3>
            <p style={{ margin: "0 0 16px", fontSize: "13px", color: "var(--admin-text-muted)" }}>코드: <strong>{targetItem.code}</strong> (사용 건수: {targetItem.usageCount})</p>
            {!confirmStep ? (
              <>
                <input
                  type="text" placeholder="새 코드 (4~32자, 영문 대문자·숫자·하이픈)" value={newCode}
                  onChange={(e) => setNewCode(e.target.value.toUpperCase())} maxLength={32}
                  style={{ width: "100%", padding: "8px 12px", border: "1px solid var(--admin-card-border)", background: "var(--admin-card)", color: "var(--admin-text-main)", borderRadius: "6px", marginBottom: "16px", boxSizing: "border-box" }}
                  disabled={changeMutation.isPending}
                />
                <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px" }}>
                  <button type="button" onClick={() => setTargetItem(null)} style={{ padding: "6px 12px", border: "1px solid var(--admin-card-border)", borderRadius: "6px", background: "var(--admin-card)", color: "var(--admin-text-main)" }}>취소</button>
                  <button
                    type="button" disabled={!newCode.trim() || newCode.trim() === targetItem.code || changeMutation.isPending}
                    className="admin-chip-accent"
                    onClick={() => {
                      if (!/^[A-Z0-9-]{4,32}$/.test(newCode.trim())) return toast.error("코드 형식: 4~32자 영문·숫자·하이픈");
                      setConfirmStep(true);
                    }}
                    style={{ padding: "6px 12px", border: "none", borderRadius: "6px" }}
                  >다음</button>
                </div>
              </>
            ) : (
              <div>
                <p style={{ margin: "0 0 20px", fontSize: "14px", color: "var(--admin-danger-text)", fontWeight: 600, lineHeight: 1.5 }}>
                  {`추천인 코드를 변경하면 과거 실적 ${targetItem.usageCount}건이 새 코드로 이전됩니다. 계속하시겠습니까?`}
                </p>
                <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px" }}>
                  <button type="button" disabled={changeMutation.isPending} onClick={() => setConfirmStep(false)} style={{ padding: "6px 12px", border: "1px solid var(--admin-card-border)", borderRadius: "6px", background: "var(--admin-card)", color: "var(--admin-text-main)" }}>이전</button>
                  <button
                    type="button" disabled={changeMutation.isPending}
                    className="admin-btn-danger"
                    onClick={() => changeMutation.mutate({ oldCode: targetItem.code, newCode: newCode.trim() })}
                    style={{ padding: "6px 12px", borderRadius: "6px" }}
                  >{changeMutation.isPending ? "변경 중..." : "확인 및 변경"}</button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function AdminReferralPerformance() {
  return (
    <AdminShell eyebrow="PARTNERS" title="추천인 실적 & 정산 현황">
      <PerformanceContent />
    </AdminShell>
  );
}

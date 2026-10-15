import { useMemo, useState } from "react";
import { RefreshCw, Search, X, Users, Link2, Copy } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { ROLE_RANK } from "@shared/roles";
import { ExperienceState } from "@/components/ExperienceState";
import AdminShell from "./AdminShell";
import { AdminReferralSettlementCard } from "@/components/admin/AdminReferralSettlementCard";
import { SettlementSection } from "@/components/admin/SettlementSection";
import { AdminCommissionTableCard } from "@/components/admin/AdminCommissionTableCard";
import { AdminPartnerCodeIssuer } from "@/components/admin/AdminPartnerCodeIssuer";
import { AttributionDisputes } from "@/components/admin/AttributionDisputes";
import { PerformanceRow, type PerformanceItem } from "@/components/admin/partner-referrals/PerformanceRow";
import "./AdminPartnerStyles.css";
import "./AdminReferralPerformance.css";

function PerformanceContent() {
  const [query, setQuery] = useState("");
  const [expandedCodes, setExpandedCodes] = useState<Set<string>>(new Set());
  const performance = trpc.partnerAdmin.referralPerformance.useQuery({});
  const me = trpc.admin.me.useQuery();
  const userRole = me.data?.role ?? "agent";
  const isPresidentOrAbove = (ROLE_RANK[userRole] ?? 0) >= (ROLE_RANK.president ?? 4);

  const toggleExpand = (code: string) => setExpandedCodes((prev) => {
    const next = new Set(prev);
    next.has(code) ? next.delete(code) : next.add(code);
    return next;
  });

  const copyCode = async (code: string) => {
    await navigator.clipboard.writeText(code);
    toast.success(`추천인 코드 [${code}]를 복사했습니다.`);
  };

  const copyLink = async (code: string) => {
    await navigator.clipboard.writeText(`${window.location.origin}/m/${encodeURIComponent(code)}`);
    toast.success("공정위 고지 포함 세컨드잡 추천 링크를 복사했습니다.");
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

  const filteredItems = useMemo(() => {
    if (!query.trim()) return items;
    const q = query.trim().toLowerCase();
    return items.filter((i) => i.code.toLowerCase().includes(q) || i.label?.toLowerCase().includes(q) || i.ownerName?.toLowerCase().includes(q));
  }, [items, query]);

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
        <>
          <AdminPartnerCodeIssuer onCreated={() => performance.refetch()} />
          <AdminCommissionTableCard />
          <AdminReferralSettlementCard totalUsages={totalUsages} referrals={items} />
          <SettlementSection />
          <AttributionDisputes />
        </>
      )}

      <div className="partner-panel">
        <div className="partner-search-bar" style={{ padding: "12px 16px" }}>
          <Search size={16} />
          <input placeholder="추천인 코드, 파트너명 검색..." value={query} onChange={(e) => setQuery(e.target.value)} />
          {query && <button onClick={() => setQuery("")}><X size={14} /></button>}
        </div>

        <div className="partner-table-wrap">
          <table className="partner-table">
            <thead>
              <tr>
                <th>코드</th>
                <th>파트너 / 지점</th>
                <th>건수</th>
                <th>월 매출</th>
                <th>상태</th>
                <th>등록일</th>
                <th>관리</th>
              </tr>
            </thead>
            <tbody>
              {filteredItems.map((item) => (
                <tr key={item.code}>
                  <td colSpan={7} style={{ padding: 0, border: "none" }}>
                    <PerformanceRow
                      item={item}
                      isExpanded={expandedCodes.has(item.code)}
                      onToggleExpand={() => toggleExpand(item.code)}
                      onCopyCode={copyCode}
                      onCopyLink={copyLink}
                    />
                    {isPresidentOrAbove && (
                      <div style={{ display: "flex", justifyContent: "flex-end", padding: "4px 16px 12px", background: "var(--admin-bg)" }}>
                        <button
                          type="button"
                          style={{ fontSize: "12px", color: "var(--admin-accent-text)", fontWeight: 600, background: "none", border: "none", cursor: "pointer" }}
                          onClick={() => { setTargetItem(item); setNewCode(""); setConfirmStep(false); }}
                        >코드 변경</button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
              {!filteredItems.length && (
                <tr>
                  <td colSpan={7} style={{ textAlign: "center", padding: "30px", color: "var(--admin-text-muted)" }}>
                    등록된 추천인 코드가 없습니다.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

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
    <AdminShell eyebrow="PARTNERS" title="추천인 실적 & 정산 관제">
      <PerformanceContent />
    </AdminShell>
  );
}

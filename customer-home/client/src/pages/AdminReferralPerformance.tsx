import { useMemo, useState } from "react";
import { RefreshCw, Search, X, Award, DollarSign, Users, Link2, Copy } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { ExperienceState } from "@/components/ExperienceState";
import AdminShell from "./AdminShell";
import { PerformanceMetricGrid } from "@/components/admin/partner-referrals/PerformanceMetricGrid";
import { PerformanceRow, type PerformanceItem } from "@/components/admin/partner-referrals/PerformanceRow";
import "./AdminReferralPerformance.css";

function PerformanceContent() {
  const [query, setQuery] = useState("");
  const performance = trpc.partnerAdmin.referralPerformance.useQuery({});

  const copyCode = async (code: string) => {
    await navigator.clipboard.writeText(code);
    toast.success(`추천인 코드 ${code}를 복사했습니다.`);
  };

  const copyLink = async (code: string) => {
    await navigator.clipboard.writeText(`${window.location.origin}/?ref=${code}`);
    toast.success("파트너스 추천 링크를 복사했습니다.");
  };

  const items = (performance.data ?? []) as PerformanceItem[];

  const metrics = useMemo(() => {
    const totalCodes = items.length;
    const totalUsages = items.reduce((sum, i) => sum + i.usageCount, 0);
    const totalMonthlyRevenue = items.reduce((sum, i) => sum + i.totalMonthly, 0);
    // 실무 예상 수수료 (건당 50,000원 기준)
    const estimatedCommission = totalUsages * 50000;

    return { totalCodes, totalUsages, totalMonthlyRevenue, estimatedCommission };
  }, [items]);

  const filteredItems = useMemo(() => {
    if (!query.trim()) return items;
    const q = query.trim().toLowerCase();
    return items.filter((item) =>
      item.code.toLowerCase().includes(q) ||
      (item.label && item.label.toLowerCase().includes(q)) ||
      (item.ownerName && item.ownerName.toLowerCase().includes(q))
    );
  }, [items, query]);

  return (
    <div className="partner-screen">
      <div className="partner-heading">
        <div>
          <p>REFERRAL METRICS</p>
          <h1>추천인 실적 및 정산 관제</h1>
          <span>파트너스별 추천인 코드 유입 이력과 렌탈 실적, 예상 수수료를 실시간으로 집계합니다.</span>
        </div>
        <button className="partner-refresh" onClick={() => performance.refetch()}><RefreshCw size={15} /> 새로고침</button>
      </div>

      {/* 실무 4대 정산 & 실적 KPI */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "12px", marginBottom: "20px" }}>
        <div style={{ background: "#fff", padding: "16px", borderRadius: "8px", border: "1px solid #e7ded5" }}>
          <span style={{ fontSize: "11px", color: "#8c796d", fontWeight: 700 }}>총 발급 코드</span>
          <div style={{ fontSize: "20px", fontWeight: 800, color: "#1f2937" }}>{metrics.totalCodes}개</div>
        </div>
        <div style={{ background: "#fff", padding: "16px", borderRadius: "8px", border: "1px solid #e7ded5" }}>
          <span style={{ fontSize: "11px", color: "#8c796d", fontWeight: 700 }}>총 추천 유입 계약</span>
          <div style={{ fontSize: "20px", fontWeight: 800, color: "#2563eb" }}>{metrics.totalUsages}건</div>
        </div>
        <div style={{ background: "#fff", padding: "16px", borderRadius: "8px", border: "1px solid #e7ded5" }}>
          <span style={{ fontSize: "11px", color: "#8c796d", fontWeight: 700 }}>발생 월 렌탈료 합산</span>
          <div style={{ fontSize: "20px", fontWeight: 800, color: "#059669" }}>{metrics.totalMonthlyRevenue.toLocaleString()}원</div>
        </div>
        <div style={{ background: "#fff", padding: "16px", borderRadius: "8px", border: "1px solid #e7ded5" }}>
          <span style={{ fontSize: "11px", color: "#8c796d", fontWeight: 700 }}>파트너스 예상 정산금</span>
          <div style={{ fontSize: "20px", fontWeight: 800, color: "#d97706" }}>{metrics.estimatedCommission.toLocaleString()}원</div>
        </div>
      </div>

      <div className="partner-toolbar">
        <div className="partner-search-box">
          <Search size={15} />
          <input type="text" placeholder="추천인 코드, 파트너스명 검색..." value={query} onChange={(e) => setQuery(e.target.value)} />
          {query && <button onClick={() => setQuery("")}><X size={13} /></button>}
        </div>
      </div>

      <div className="referral-list">
        {filteredItems.map((item) => (
          <PerformanceRow key={item.code} item={item} isExpanded={false} onToggle={() => {}} onCopyCode={copyCode} onCopyLink={copyLink} />
        ))}
        {!filteredItems.length && (
          <div className="partner-empty-state"><p>등록된 추천인 실적 데이터가 없습니다.</p></div>
        )}
      </div>
    </div>
  );
}

export default function AdminReferralPerformance() {
  return <AdminShell eyebrow="PARTNERS" title="추천인 실적"><PerformanceContent /></AdminShell>;
}

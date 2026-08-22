import { useMemo, useState } from "react";
import { RefreshCw, Search, X } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { ExperienceState } from "@/components/ExperienceState";
import AdminShell from "./AdminShell";
import { PerformanceMetricGrid } from "@/components/admin/partner-referrals/PerformanceMetricGrid";
import { PerformanceRow, type PerformanceItem } from "@/components/admin/partner-referrals/PerformanceRow";
import "./AdminReferralPerformance.css";

function PerformanceContent() {
  const [query, setQuery] = useState("");
  const [expandedCode, setExpandedCode] = useState<string | null>(null);

  const performance = trpc.partnerAdmin.referralPerformance.useQuery({});

  const copyCode = async (code: string) => {
    await navigator.clipboard.writeText(code);
    toast.success(`추천인 코드 ${code}를 복사했어요.`);
  };

  const copyLink = async (code: string) => {
    await navigator.clipboard.writeText(`${window.location.origin}/?ref=${code}`);
    toast.success("파트너스 추천 링크를 복사했어요.");
  };

  const items = (performance.data ?? []) as PerformanceItem[];

  const metrics = useMemo(() => ({
    totalCodes: items.length,
    totalUsages: items.reduce((sum, i) => sum + i.usageCount, 0),
    totalMonthlyRevenue: items.reduce((sum, i) => sum + i.totalMonthly, 0),
  }), [items]);

  const filteredItems = useMemo(() => {
    if (!query.trim()) return items;
    const q = query.trim().toLowerCase();
    return items.filter((item) =>
      item.code.toLowerCase().includes(q) ||
      (item.label && item.label.toLowerCase().includes(q)) ||
      (item.ownerName && item.ownerName.toLowerCase().includes(q))
    );
  }, [items, query]);

  const listContent = performance.isLoading ? (
    <ExperienceState
      kind="loading"
      title="파트너스 실적 데이터를 불러오고 있어요."
      description="추천인 코드별 유입 이력과 렌탈 실적을 집계하는 중입니다."
      className="admin-state-inline"
    />
  ) : performance.isError ? (
    <ExperienceState
      kind="error"
      title="실적 데이터를 불러오지 못했어요."
      description="네트워크 상태를 확인한 뒤 다시 시도해 주세요."
      actionLabel="다시 시도"
      onAction={() => performance.refetch()}
      className="admin-state-inline"
    />
  ) : filteredItems.length > 0 ? (
    <div className="performance-table">
      {filteredItems.map((item) => (
        <PerformanceRow
          key={item.code}
          item={item}
          isExpanded={expandedCode === item.code}
          onToggleExpand={() => setExpandedCode(expandedCode === item.code ? null : item.code)}
          onCopyCode={copyCode}
          onCopyLink={copyLink}
        />
      ))}
    </div>
  ) : (
    <ExperienceState
      kind="empty"
      title="아직 실적이 없습니다."
      description={
        query
          ? "검색 조건에 일치하는 추천 코드가 없습니다."
          : "파트너스 승인 후 고객이 추천인 코드로 상담을 신청하면 실적이 이곳에 기록됩니다."
      }
      className="admin-state-inline"
    />
  );

  return (
    <div className="admin-screen">
      <div className="admin-heading">
        <div>
          <p>PARTNER REVENUE & PERFORMANCE</p>
          <h1>파트너스 실적 현황</h1>
          <span>발급된 추천인 코드별 상담 유입 실적 및 누적 월 렌탈료 추정치를 확인합니다.</span>
        </div>
        <button type="button" className="admin-outline" onClick={() => performance.refetch()}>
          <RefreshCw size={15} /> 새로고침
        </button>
      </div>

      <PerformanceMetricGrid
        totalCodes={metrics.totalCodes}
        totalUsages={metrics.totalUsages}
        totalMonthlyRevenue={metrics.totalMonthlyRevenue}
      />

      <section className="admin-section" style={{ border: "1px solid #e0ecef", borderRadius: "16px", background: "#fff", padding: "21px", boxShadow: "0 8px 20px rgba(22,88,111,.04)" }}>
        <div className="lead-filter-bar" style={{ padding: "12px 16px", borderRadius: "10px", marginBottom: "12px" }}>
          <div className="lead-search">
            <Search size={15} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="추천 코드·파트너명·구분명 검색"
              aria-label="추천 코드 검색"
            />
            {query && (
              <button type="button" onClick={() => setQuery("")} aria-label="검색어 지우기">
                <X size={14} />
              </button>
            )}
          </div>
          {query && (
            <button type="button" className="lead-filter-reset" onClick={() => setQuery("")}>
              필터 초기화
            </button>
          )}
        </div>

        <div className="admin-section-head" style={{ marginBottom: "14px" }}>
          <div>
            <p style={{ margin: 0, color: "#2aa6da", fontSize: "10px", fontWeight: 800, letterSpacing: "1.1px" }}>CODE PERFORMANCE LIST</p>
            <h2 style={{ margin: "5px 0 0", fontSize: "18px", fontWeight: 800, letterSpacing: "-1px" }}>추천인별 실적 목록</h2>
          </div>
        </div>

        {listContent}
      </section>
    </div>
  );
}

export default function AdminReferralPerformance() {
  return (
    <AdminShell eyebrow="PARTNERS" title="파트너스 실적 현황">
      <PerformanceContent />
    </AdminShell>
  );
}

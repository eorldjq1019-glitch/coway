import { useMemo, useState } from "react";
import { Award, ChevronDown, ChevronUp, Copy, DollarSign, RefreshCw, Search, Users, X } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { ExperienceState } from "@/components/ExperienceState";
import AdminShell from "./AdminShell";

function PerformanceContent() {
  const [query, setQuery] = useState("");
  const [expandedCode, setExpandedCode] = useState<string | null>(null);

  const performance = trpc.admin.referralPerformance.useQuery({});

  const copyCode = async (code: string) => {
    await navigator.clipboard.writeText(code);
    toast.success(`추천인 코드 ${code}를 복사했어요.`);
  };

  const copyLink = async (code: string) => {
    await navigator.clipboard.writeText(`${window.location.origin}/?ref=${code}`);
    toast.success("파트너스 추천 링크를 복사했어요.");
  };

  const items = performance.data ?? [];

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
      {filteredItems.map((item) => {
        const isExpanded = expandedCode === item.code;
        return (
          <article className="performance-row" key={item.code}>
            <div className="performance-row-main">
              <div className="performance-code-info">
                <span className={`referral-state ${item.enabled ? "on" : "off"}`}>
                  {item.enabled ? "사용 중" : "중지"}
                </span>
                <div>
                  <div className="flex items-center gap-2">
                    <strong className="text-base text-slate-800">{item.code}</strong>
                    <button
                      type="button"
                      className="text-xs text-sky-600 hover:text-sky-700 inline-flex items-center gap-1 font-semibold"
                      onClick={() => copyCode(item.code)}
                      title="코드 복사"
                    >
                      <Copy size={12} /> 복사
                    </button>
                    <button
                      type="button"
                      className="text-xs text-slate-500 hover:text-slate-700 font-semibold"
                      onClick={() => copyLink(item.code)}
                      title="링크 복사"
                    >
                      링크 복사
                    </button>
                  </div>
                  <p className="text-xs text-slate-500 m-0 mt-0.5">
                    {item.label}
                    {item.ownerName ? ` · ${item.ownerName}` : ""}
                  </p>
                </div>
              </div>

              <div className="performance-stats">
                <div className="performance-stat-item">
                  <small>상담 유입 실적</small>
                  <strong>{item.usageCount.toLocaleString()}건</strong>
                </div>
                <div className="performance-stat-item">
                  <small>합산 월 렌탈료</small>
                  <strong className="highlight">{item.totalMonthly.toLocaleString()}원</strong>
                </div>
                {item.recentUsages.length > 0 && (
                  <button
                    type="button"
                    className="p-1 text-slate-400 hover:text-slate-600 rounded"
                    onClick={() => setExpandedCode(isExpanded ? null : item.code)}
                    aria-label={isExpanded ? "상세 접기" : "상세 펼치기"}
                  >
                    {isExpanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                  </button>
                )}
              </div>
            </div>

            {isExpanded && item.recentUsages.length > 0 && (
              <div className="performance-usages-preview">
                <p>최근 유입 상담 내역 ({item.recentUsages.length}건)</p>
                {item.recentUsages.map((usage) => (
                  <div className="performance-usage-item" key={usage.id}>
                    <span>{usage.customerName || "고객"}</span>
                    <strong>월 {Number(usage.monthlyTotal || 0).toLocaleString()}원</strong>
                    <time>
                      {usage.createdAt
                        ? new Date(usage.createdAt).toLocaleString("ko-KR", {
                            dateStyle: "short",
                            timeStyle: "short",
                          })
                        : "-"}
                    </time>
                  </div>
                ))}
              </div>
            )}
          </article>
        );
      })}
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

      <div className="performance-metric-grid">
        <article className="performance-metric-card">
          <small className="flex items-center gap-1.5"><Award size={14} /> 총 발급 코드</small>
          <strong>{metrics.totalCodes.toLocaleString()}개</strong>
        </article>
        <article className="performance-metric-card">
          <small className="flex items-center gap-1.5"><Users size={14} /> 총 유입 실적</small>
          <strong>{metrics.totalUsages.toLocaleString()}건</strong>
        </article>
        <article className="performance-metric-card">
          <small className="flex items-center gap-1.5"><DollarSign size={14} /> 합산 월 렌탈료</small>
          <strong className="text-sky-600">{metrics.totalMonthlyRevenue.toLocaleString()}원</strong>
        </article>
      </div>

      <section className="admin-section">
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

        <div className="admin-section-head">
          <div>
            <p>CODE PERFORMANCE LIST</p>
            <h2>추천인별 실적 목록</h2>
          </div>
        </div>

        {listContent}
      </section>
    </div>
  );
}

export default function AdminReferralPerformance() {
  return (
    <AdminShell>
      <PerformanceContent />
    </AdminShell>
  );
}

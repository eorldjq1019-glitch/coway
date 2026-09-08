import { useMemo, useState } from "react";
import { RefreshCw, Search, X, Users, Link2, Copy } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { ExperienceState } from "@/components/ExperienceState";
import AdminShell from "./AdminShell";
import { AdminReferralSettlementCard } from "@/components/admin/AdminReferralSettlementCard";
import { SettlementBoard } from "@/components/admin/SettlementBoard";
import { AdminCommissionTableCard } from "@/components/admin/AdminCommissionTableCard";
import { AdminPartnerCodeIssuer } from "@/components/admin/AdminPartnerCodeIssuer";
import { AttributionDisputes } from "@/components/admin/AttributionDisputes";
import { PerformanceRow, type PerformanceItem } from "@/components/admin/partner-referrals/PerformanceRow";
import "./AdminReferralPerformance.css";

function PerformanceContent() {
  const [query, setQuery] = useState("");
  const [expandedCodes, setExpandedCodes] = useState<Set<string>>(new Set());
  const performance = trpc.partnerAdmin.referralPerformance.useQuery({});

  const toggleExpand = (code: string) => {
    setExpandedCodes((prev) => {
      const next = new Set(prev);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });
  };

  const copyCode = async (code: string) => {
    await navigator.clipboard.writeText(code);
    toast.success(`추천인 코드 [${code}]를 복사했습니다.`);
  };

  const copyLink = async (code: string) => {
    await navigator.clipboard.writeText(`${window.location.origin}/?ref=${code}`);
    toast.success("공정위 고지 포함 파트너스 추천 링크를 복사했습니다.");
  };

  const items = (performance.data ?? []) as PerformanceItem[];
  const totalUsages = useMemo(() => items.reduce((sum, i) => sum + i.usageCount, 0), [items]);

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
          <p>REFERRAL SETTLEMENT & TAX</p>
          <h1>추천인 실적 & 3.3% 세무 정산</h1>
          <span>파트너스별 추천인 코드 유입 실적과 원천징수 세액, 실수령 정산금을 실시간으로 관제합니다.</span>
        </div>
        <button className="partner-refresh" onClick={() => performance.refetch()}><RefreshCw size={15} /> 새로고침</button>
      </div>

      {/* 0. 파트너스 코드 수동 발급 */}
      <AdminPartnerCodeIssuer onCreated={() => performance.refetch()} />

      {/* 0. 파트너스 건당 단가표 — 파트너 화면과 정산 금액을 함께 정한다 */}
      <AdminCommissionTableCard />

      {/* 1. 세무 표준 3.3% 정산 명세서 카드 */}
      <AdminReferralSettlementCard totalUsages={totalUsages} referrals={items} />

      {/* 2. 월별 정산 워크플로 마감 보드 */}
      <SettlementBoard />

      {/* 3. 추천인 기여 분쟁 관리 위젯 */}
      <AttributionDisputes />

      {/* 4. 검색 및 코드 목록 테이블 */}
      <div className="partner-panel">
        <div className="partner-search-bar" style={{ padding: "12px 16px" }}>
          <Search size={16} />
          <input
            placeholder="추천인 코드, 파트너스명 검색..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {query && <button onClick={() => setQuery("")}><X size={14} /></button>}
        </div>

        <div className="partner-table-wrap">
          <table className="partner-table">
            <thead>
              <tr>
                <th>추천인 코드</th>
                <th>파트너스명 / 소속</th>
                <th>유치 건수</th>
                <th>월 렌탈 매출</th>
                <th>상태</th>
                <th>발급일자</th>
                <th>공유 도구</th>
              </tr>
            </thead>
            <tbody>
              {filteredItems.map((item) => (
                <PerformanceRow
                  key={item.code}
                  item={item}
                  isExpanded={expandedCodes.has(item.code)}
                  onToggleExpand={() => toggleExpand(item.code)}
                  onCopyCode={copyCode}
                  onCopyLink={copyLink}
                />
              ))}
              {!filteredItems.length && (
                <tr>
                  <td colSpan={7} style={{ textAlign: "center", padding: "30px", color: "var(--admin-text-muted)" }}>
                    등록된 파트너스 추천인 코드가 없습니다.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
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

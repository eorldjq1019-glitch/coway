import { useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import { PerformanceRow, type PerformanceItem } from "@/components/admin/partner-referrals/PerformanceRow";
import { REFERRAL_UI_TEXT } from "@/lib/referralLink";

export interface ReferralPerformanceTableProps {
  items: PerformanceItem[];
  isLoading?: boolean;
  isError?: boolean;
  isPresidentOrAbove?: boolean;
  onCopyCode: (code: string) => void;
  onCopyLink: (code: string) => void;
  onSelectChangeCode?: (item: PerformanceItem) => void;
}

export function ReferralPerformanceTable({
  items,
  isLoading = false,
  isError = false,
  isPresidentOrAbove = false,
  onCopyCode,
  onCopyLink,
  onSelectChangeCode,
}: ReferralPerformanceTableProps) {
  const [query, setQuery] = useState("");
  const [expandedCodes, setExpandedCodes] = useState<Set<string>>(new Set());

  const toggleExpand = (code: string) => {
    setExpandedCodes((prev) => {
      const next = new Set(prev);
      next.has(code) ? next.delete(code) : next.add(code);
      return next;
    });
  };

  const filteredItems = useMemo(() => {
    if (!query.trim()) return items;
    const q = query.trim().toLowerCase();
    return items.filter(
      (i) => i.code.toLowerCase().includes(q) || i.label?.toLowerCase().includes(q) || i.ownerName?.toLowerCase().includes(q)
    );
  }, [items, query]);

  return (
    <div className="partner-panel">
      <div className="partner-search-bar" style={{ padding: "12px 16px" }}>
        <Search size={16} />
        <input placeholder="추천인 코드, 파트너명 검색..." value={query} onChange={(e) => setQuery(e.target.value)} />
        {query && <button type="button" onClick={() => setQuery("")}><X size={14} /></button>}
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
            {isLoading ? (
              <tr>
                <td colSpan={7} style={{ textAlign: "center", padding: "30px", color: "var(--admin-text-muted)" }}>
                  {REFERRAL_UI_TEXT.loadingList}
                </td>
              </tr>
            ) : isError ? (
              <tr>
                <td colSpan={7} style={{ textAlign: "center", padding: "30px", color: "var(--admin-danger-text, #ef4444)" }}>
                  {REFERRAL_UI_TEXT.loadErrorList}
                </td>
              </tr>
            ) : filteredItems.length > 0 ? (
              filteredItems.map((item) => (
                <tr key={item.code}>
                  <td colSpan={7} style={{ padding: 0, border: "none" }}>
                    <PerformanceRow
                      item={item}
                      isExpanded={expandedCodes.has(item.code)}
                      onToggleExpand={() => toggleExpand(item.code)}
                      onCopyCode={onCopyCode}
                      onCopyLink={onCopyLink}
                    />
                    {isPresidentOrAbove && onSelectChangeCode && (
                      <div style={{ display: "flex", justifyContent: "flex-end", padding: "4px 16px 12px", background: "var(--admin-bg)" }}>
                        <button
                          type="button"
                          style={{ fontSize: "12px", color: "var(--admin-accent-text)", fontWeight: 600, background: "none", border: "none", cursor: "pointer" }}
                          onClick={() => onSelectChangeCode(item)}
                        >
                          {REFERRAL_UI_TEXT.changeCodeBtn}
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={7} style={{ textAlign: "center", padding: "30px", color: "var(--admin-text-muted)" }}>
                  {REFERRAL_UI_TEXT.emptyList}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

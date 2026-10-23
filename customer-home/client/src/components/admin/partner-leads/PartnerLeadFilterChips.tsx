import React from "react";
import { Search, Ban, RotateCcw } from "lucide-react";
import { priorities } from "./leadFilterUtils";
import { CONSULTATION_RESULT_OPTIONS, PARTNER_LEAD_TEXTS, PARTNER_RESULT_LABELS } from "./partnerLeadTexts";
import type { StaffLike } from "./leadAssignee";

export interface PartnerLeadFilterChipsProps {
  staffList: StaffLike[];
  assigneeFilter: string;
  onAssigneeChange: (v: string) => void;
  priorityFilter: string;
  onPriorityChange: (v: string) => void;
  resultTypeFilter: string;
  onResultTypeChange: (v: string) => void;
  query: string;
  onQueryChange: (v: string) => void;
  sortOrder: "latest" | "oldest";
  onSortOrderChange: (v: "latest" | "oldest") => void;
  onReset: () => void;
  isFiltered: boolean;
}

export const PartnerLeadFilterChips: React.FC<PartnerLeadFilterChipsProps> = ({
  staffList,
  assigneeFilter,
  onAssigneeChange,
  priorityFilter,
  onPriorityChange,
  resultTypeFilter,
  onResultTypeChange,
  query,
  onQueryChange,
  sortOrder,
  onSortOrderChange,
  onReset,
  isFiltered,
}) => {
  return (
    <div className="partner-filter-section" style={{ display: "flex", flexDirection: "column", gap: "10px", marginBottom: "14px" }}>
      <div className="partner-toolbar" style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
        <div className="partner-search-box">
          <Search size={15} />
          <input
            type="text"
            placeholder={PARTNER_LEAD_TEXTS.searchPlaceholder}
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            aria-label={PARTNER_LEAD_TEXTS.searchPlaceholder}
          />
          {query && (
            <button type="button" onClick={() => onQueryChange("")} aria-label={PARTNER_LEAD_TEXTS.searchClear}>
              <Ban size={13} />
            </button>
          )}
        </div>

        <select
          className="admin-filter-select"
          value={sortOrder}
          onChange={(e) => onSortOrderChange(e.target.value as "latest" | "oldest")}
          aria-label={PARTNER_LEAD_TEXTS.sortLabel}
        >
          <option value="latest">{PARTNER_LEAD_TEXTS.sortLatest}</option>
          <option value="oldest">{PARTNER_LEAD_TEXTS.sortOldest}</option>
        </select>
      </div>

      <div className="partner-filter-chips-row" style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
        {/* 담당자 필터 */}
        <select
          className="admin-filter-select"
          value={assigneeFilter}
          onChange={(e) => onAssigneeChange(e.target.value)}
          aria-label="담당자 필터"
        >
          <option value="all">담당자: 전체</option>
          <option value="unassigned">미배정</option>
          {staffList.map((s) => (
            <option key={s.openId || s.id} value={s.openId || s.id}>
              {s.name || s.openId || s.id}
            </option>
          ))}
        </select>

        {/* 우선순위 필터 */}
        <select
          className="admin-filter-select"
          value={priorityFilter}
          onChange={(e) => onPriorityChange(e.target.value)}
          aria-label="우선순위 필터"
        >
          <option value="all">우선순위: 전체</option>
          {Object.entries(priorities).map(([k, label]) => (
            <option key={k} value={k}>
              {label}
            </option>
          ))}
        </select>

        {/* 지원 진행 결과 필터 */}
        <select
          className="admin-filter-select"
          value={resultTypeFilter}
          onChange={(e) => onResultTypeChange(e.target.value)}
          aria-label="지원 진행 결과 필터"
        >
          <option value="all">진행 결과: 전체</option>
          <option value="unspecified">진행 미정</option>
          {CONSULTATION_RESULT_OPTIONS.map((opt) => (
            <option key={opt} value={opt}>
              {PARTNER_RESULT_LABELS[opt] ?? opt}
            </option>
          ))}
        </select>

        {/* 필터 초기화 버튼 */}
        {isFiltered && (
          <button
            type="button"
            className="partner-filter-reset-btn"
            onClick={onReset}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "4px",
              padding: "6px 10px",
              borderRadius: "6px",
              border: "1px solid var(--admin-card-border)",
              background: "var(--admin-bg)",
              color: "var(--admin-text-main)",
              cursor: "pointer",
              fontSize: "12px",
            }}
          >
            <RotateCcw size={13} />
            필터 초기화
          </button>
        )}
      </div>
    </div>
  );
};

export const PartnerLeadTableHeader: React.FC = () => {
  return (
    <div className="lead-table-head lead-table-head-advanced" role="row">
      <div>이름·연락처</div>
      <div>희망 시간</div>
      <div>연락 방법</div>
      <div>우선순위 / 결과 / 담당</div>
      <div>추천 코드 / 유입</div>
      <div>진행 상태</div>
    </div>
  );
};

export interface PartnerLeadLoadMoreProps {
  hasMore: boolean;
  isLoadingMore: boolean;
  onLoadMore: () => void;
}

export const PartnerLeadLoadMore: React.FC<PartnerLeadLoadMoreProps> = ({
  hasMore,
  isLoadingMore,
  onLoadMore,
}) => {
  if (!hasMore) return null;
  return (
    <div style={{ display: "flex", justifyContent: "center", padding: "16px" }}>
      <button
        type="button"
        className="partner-load-more-btn"
        onClick={onLoadMore}
        disabled={isLoadingMore}
        style={{
          padding: "8px 20px",
          borderRadius: "8px",
          border: "1px solid var(--admin-card-border)",
          background: "var(--admin-card)",
          color: "var(--admin-accent-text)",
          fontWeight: 600,
          cursor: isLoadingMore ? "not-allowed" : "pointer",
          fontSize: "13px",
        }}
      >
        {isLoadingMore ? "불러오는 중..." : "더 보기"}
      </button>
    </div>
  );
};

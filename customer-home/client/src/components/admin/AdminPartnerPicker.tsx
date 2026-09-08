import React, { useState } from "react";
import { ChevronDown, Search, X, Users } from "lucide-react";
import { Input } from "@/components/ui/input";
import { trpc } from "@/lib/trpc";
import "./AdminPartnerPicker.css";

export interface PickedPartner {
  code: string;
  ownerName: string | null;
  displayLabel: string;
}

interface Props {
  value: PickedPartner | null;
  onChange: (partner: PickedPartner | null) => void;
}

/**
 * 수기등록에서 소개해 준 파트너를 고른다.
 * 이름으로도 코드로도 찾을 수 있고, 동명이인이면 `이름 · 코드`로 나열해 고르게 한다.
 * 접었다 펴는 형태라 소개 건이 아닐 때는 화면을 차지하지 않는다.
 */
export function AdminPartnerPicker({ value, onChange }: Props) {
  const [expanded, setExpanded] = useState(false);
  const [query, setQuery] = useState("");

  const trimmed = query.trim();
  const results = trpc.partnerAdmin.searchPartners.useQuery(
    { query: trimmed },
    { enabled: expanded && trimmed.length >= 1, retry: false, staleTime: 10_000 },
  );

  const rows = results.data ?? [];
  const hasAmbiguous = rows.some((r) => r.isAmbiguous);

  return (
    <div className={`partner-picker ${expanded ? "is-open" : ""}`}>
      <button
        type="button"
        className="partner-picker-toggle"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
      >
        <Users size={14} />
        <span className="partner-picker-title">추천인 파트너스 (소개 건)</span>
        {value ? <span className="partner-picker-chip">{value.displayLabel}</span> : <span className="partner-picker-muted">선택 안 함</span>}
        <ChevronDown size={14} className="partner-picker-caret" />
      </button>

      {expanded && (
        <div className="partner-picker-panel">
          <p className="partner-picker-hint">
            파트너가 번호만 넘긴 건이면 여기서 추천인을 지정하세요. 소개 단가로 정산됩니다.
          </p>

          {value && (
            <div className="partner-picker-selected">
              <span>{value.displayLabel}</span>
              <button type="button" onClick={() => onChange(null)} aria-label="추천인 선택 해제">
                <X size={13} />
              </button>
            </div>
          )}

          <div className="partner-picker-search">
            <Search size={14} />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="파트너 이름 또는 파트너스 코드"
              aria-label="추천인 파트너 검색"
            />
          </div>

          {hasAmbiguous && (
            <p className="partner-picker-warn">같은 이름의 파트너가 둘 이상입니다. 코드까지 확인하고 고르세요.</p>
          )}

          {trimmed.length >= 1 && (
            <div className="partner-picker-results">
              {results.isLoading && <p className="partner-picker-muted">찾는 중...</p>}
              {!results.isLoading && rows.length === 0 && <p className="partner-picker-muted">일치하는 파트너가 없습니다.</p>}
              {rows.map((row) => (
                <button
                  key={row.code}
                  type="button"
                  className={`partner-picker-row ${value?.code === row.code ? "is-active" : ""}`}
                  onClick={() => { onChange({ code: row.code, ownerName: row.ownerName, displayLabel: row.displayLabel }); setQuery(""); }}
                >
                  <strong>{row.ownerName?.trim() || "이름 없음"}</strong>
                  <code>{row.code}</code>
                  {row.label && <small>{row.label}</small>}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

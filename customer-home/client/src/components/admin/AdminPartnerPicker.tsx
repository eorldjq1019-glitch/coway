import React, { useState, useRef, useEffect, useId } from "react";
import { Search, X, Users } from "lucide-react";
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

export function AdminPartnerPicker({ value, onChange }: Props) {
  const [query, setQuery] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listboxId = useId();

  const trimmed = query.trim();
  const results = trpc.partnerAdmin.searchPartners.useQuery(
    { query: trimmed },
    { retry: false, staleTime: 10_000 },
  );

  const rows = results.data ?? [];
  const hasAmbiguous = rows.some((r) => r.isAmbiguous);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
        setActiveIndex(-1);
      }
    };
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  const handleSelect = (row: (typeof rows)[number]) => {
    onChange({ code: row.code, ownerName: row.ownerName, displayLabel: row.displayLabel });
    setQuery("");
    setIsOpen(false);
    setActiveIndex(-1);
  };

  const handleClear = () => {
    onChange(null);
    setQuery("");
    setIsOpen(false);
    setActiveIndex(-1);
    inputRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!isOpen) {
        setIsOpen(true);
        setActiveIndex(0);
      } else {
        setActiveIndex((prev) => (prev < rows.length - 1 ? prev + 1 : 0));
      }
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (isOpen) {
        setActiveIndex((prev) => (prev > 0 ? prev - 1 : rows.length - 1));
      }
    } else if (e.key === "Enter") {
      if (isOpen && activeIndex >= 0 && rows[activeIndex]) {
        e.preventDefault();
        handleSelect(rows[activeIndex]);
      }
    } else if (e.key === "Escape") {
      if (isOpen) {
        e.preventDefault();
        e.stopPropagation();
        setIsOpen(false);
        setActiveIndex(-1);
      }
    }
  };

  return (
    <div ref={containerRef} className="partner-picker">
      <div className="partner-picker-header">
        <div className="partner-picker-title-wrap">
          <Users size={14} />
          <span style={{ fontSize: "12px", fontWeight: 700 }}>추천인 파트너 (소개 건, 선택)</span>
        </div>
        {value ? (
          <span className="partner-picker-chip">{value.displayLabel}</span>
        ) : (
          <span className="partner-picker-muted">선택 안 함</span>
        )}
      </div>

      <div className="partner-picker-panel">
        <p className="partner-picker-hint">
          파트너가 번호만 넘긴 건이면 여기서 추천인을 지정하세요. 소개 단가로 정산됩니다.
        </p>

        {value && (
          <div className="partner-picker-selected">
            <span>{value.displayLabel}</span>
            <button type="button" onClick={handleClear} aria-label="추천인 선택 해제">
              <X size={13} />
            </button>
          </div>
        )}

        <div className="partner-picker-search">
          <Search size={14} />
          <Input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-expanded={isOpen}
            aria-haspopup="listbox"
            aria-controls={listboxId}
            aria-activedescendant={activeIndex >= 0 && rows[activeIndex] ? `${listboxId}-opt-${activeIndex}` : undefined}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setIsOpen(true);
              setActiveIndex(0);
            }}
            onFocus={() => {
              setIsOpen(true);
              setActiveIndex(0);
            }}
            onKeyDown={handleKeyDown}
            placeholder="파트너 이름 또는 추천인 코드"
            aria-label="추천인 파트너 검색"
          />
        </div>

        {hasAmbiguous && (
          <p className="partner-picker-warn">같은 이름의 파트너가 둘 이상입니다. 코드까지 확인하고 고르세요.</p>
        )}

        {isOpen && (
          <div id={listboxId} role="listbox" aria-label="추천인 파트너 목록" className="partner-picker-results">
            {results.isLoading && <p className="partner-picker-muted">찾는 중...</p>}
            {!results.isLoading && rows.length === 0 && (
              <p className="partner-picker-muted">
                {trimmed.length === 0
                  ? "등록된 파트너가 없습니다 — 파트너 승인 후 여기서 검색됩니다"
                  : "일치하는 파트너가 없습니다."}
              </p>
            )}
            {rows.map((row, idx) => {
              const isActive = value?.code === row.code || activeIndex === idx;
              return (
                <button
                  key={row.code}
                  id={`${listboxId}-opt-${idx}`}
                  role="option"
                  aria-selected={isActive}
                  type="button"
                  className={`partner-picker-row ${isActive ? "is-active" : ""}`}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => handleSelect(row)}
                >
                  <strong>{row.ownerName?.trim() || "이름 없음"}</strong>
                  <code>{row.code}</code>
                  {row.label && <small>{row.label}</small>}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

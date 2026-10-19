import React, { useState } from "react";
import { Search, X } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { fmtKst } from "@/lib/adminDate";
import { CUSTOMER_SEARCH_TEXTS, STAGE_LABELS } from "@/lib/customerSearchTexts";
import { AdminLeadDetailDrawer } from "./AdminLeadDetailDrawer";

export interface AdminCustomerQuickSearchProps {
  onSelectLead?: (lead: any) => void;
}

const dropdownStyle: React.CSSProperties = {
  position: "absolute",
  top: "calc(100% + 6px)",
  left: 0,
  right: 0,
  zIndex: 40,
  background: "var(--admin-card)",
  border: "1px solid var(--admin-card-border)",
  borderRadius: "10px",
  boxShadow: "0 8px 24px rgba(0,0,0,0.18)",
  padding: "12px",
  maxHeight: "360px",
  overflowY: "auto",
};

const rowStyle: React.CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  padding: "8px 12px",
  borderRadius: "6px",
  background: "var(--admin-bg)",
  border: "1px solid var(--admin-card-border)",
  cursor: "pointer",
};

export function AdminCustomerQuickSearch({ onSelectLead }: AdminCustomerQuickSearchProps) {
  const [inputVal, setInputVal] = useState("");
  const [submittedQ, setSubmittedQ] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [selectedLead, setSelectedLead] = useState<any | null>(null);

  const isEnabled = Boolean(submittedQ && submittedQ.length >= 2);
  const searchQuery = trpc.leadSearch.searchLeads.useQuery(
    { q: submittedQ, limit: 20 },
    { enabled: isEnabled }
  );

  const handleSearch = () => {
    const trimmed = inputVal.trim();
    if (trimmed.length < 2) {
      setValidationError(CUSTOMER_SEARCH_TEXTS.minCharsNotice);
      return;
    }
    setValidationError(null);
    setSubmittedQ(trimmed);
    setIsOpen(true);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleSearch();
    }
  };

  const handleSelectLead = (item: any) => {
    onSelectLead?.(item);
    setSelectedLead(item);
  };

  const items = searchQuery.data?.items ?? [];
  const is4Digits = /^\d{4}$/.test(submittedQ);

  return (
    <div style={{ position: "relative", marginBottom: "16px" }}>
      <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
        <div style={{ position: "relative", flex: 1 }}>
          <Search size={16} style={{ position: "absolute", left: "12px", top: "50%", transform: "translateY(-50%)", color: "var(--admin-text-muted)" }} />
          <input
            type="text"
            value={inputVal}
            onChange={(e) => {
              setInputVal(e.target.value);
              if (validationError) setValidationError(null);
            }}
            onKeyDown={handleKeyDown}
            placeholder={CUSTOMER_SEARCH_TEXTS.placeholder}
            style={{ width: "100%", padding: "9px 12px 9px 36px", borderRadius: "8px", border: "1px solid var(--admin-card-border)", background: "var(--admin-card)", color: "var(--admin-text-main)", fontSize: "13px", boxSizing: "border-box" }}
          />
        </div>
        <button
          type="button"
          onClick={handleSearch}
          style={{ padding: "9px 18px", borderRadius: "8px", border: "none", background: "var(--admin-accent-text)", color: "var(--admin-on-accent)", fontSize: "13px", fontWeight: 700, cursor: "pointer" }}
        >
          {CUSTOMER_SEARCH_TEXTS.searchBtn}
        </button>
      </div>

      {validationError && (
        <p style={{ margin: "6px 0 0 4px", fontSize: "12px", color: "var(--admin-danger, #ef4444)" }}>
          {validationError}
        </p>
      )}

      {isOpen && submittedQ && (
        <div data-testid="quick-search-results" style={dropdownStyle}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px", paddingBottom: "6px", borderBottom: "1px solid var(--admin-card-border)" }}>
            <span style={{ fontSize: "12px", fontWeight: 700, color: "var(--admin-text-muted)" }}>
              {submittedQ} ({items.length})
            </span>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              style={{ display: "inline-flex", alignItems: "center", gap: "4px", border: "none", background: "transparent", color: "var(--admin-text-muted)", fontSize: "12px", cursor: "pointer" }}
            >
              <X size={14} />
              {CUSTOMER_SEARCH_TEXTS.closeBtn}
            </button>
          </div>

          {searchQuery.isLoading ? (
            <p style={{ margin: "16px 0", textAlign: "center", fontSize: "12px", color: "var(--admin-text-muted)" }}>
              {CUSTOMER_SEARCH_TEXTS.searching}
            </p>
          ) : items.length === 0 ? (
            <div data-testid="no-results-msg" style={{ padding: "16px 8px", textAlign: "center", fontSize: "13px", color: "var(--admin-text-muted)" }}>
              <p style={{ margin: 0 }}>{CUSTOMER_SEARCH_TEXTS.noResults}</p>
              {is4Digits && (
                <p style={{ margin: "6px 0 0", fontSize: "11px", color: "var(--admin-warning-text)" }}>
                  {CUSTOMER_SEARCH_TEXTS.last4DigitsNotice}
                </p>
              )}
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
              {items.map((item: any) => {
                const stageLabel = STAGE_LABELS[item.leadStage || item.status] || item.leadStage || item.status || "-";
                const createdDate = fmtKst(item.createdAt, { year: "numeric", month: "2-digit", day: "2-digit" });
                return (
                  <div key={item.id} data-testid={`lead-row-${item.id}`} onClick={() => handleSelectLead(item)} style={rowStyle}>
                    <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                      <strong style={{ fontSize: "13px", color: "var(--admin-text-main)" }}>{item.customerName || item.name}</strong>
                      <span style={{ fontSize: "12px", color: "var(--admin-text-muted)" }}>{item.phone}</span>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                      <span style={{ fontSize: "11px", color: "var(--admin-text-muted)" }}>{createdDate}</span>
                      <span style={{ fontSize: "11px", fontWeight: 700, padding: "2px 6px", borderRadius: "4px", background: "var(--admin-card)", border: "1px solid var(--admin-card-border)", color: "var(--admin-accent-text)" }}>
                        {stageLabel}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {selectedLead && (
        <AdminLeadDetailDrawer
          consultation={{
            id: selectedLead.id,
            customerName: selectedLead.customerName || selectedLead.name,
            phone: selectedLead.phone,
            region: selectedLead.region,
            status: selectedLead.leadStage || selectedLead.status || "new",
            preferredTime: selectedLead.preferredAt ? String(selectedLead.preferredAt) : null,
            assigneeId: selectedLead.assigneeId,
            assigneeName: selectedLead.assigneeName,
            quoteSnapshot: selectedLead.quoteSnapshot,
          }}
          onClose={() => setSelectedLead(null)}
        />
      )}
    </div>
  );
}

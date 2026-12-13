import { useState, useEffect } from "react";
import { UserRound, LayoutGrid, ListFilter, Calendar } from "lucide-react";
import AdminShell from "./AdminShell";
import { AdminKanbanCRM } from "@/components/admin/AdminKanbanCRM";
import { AdminCustomerTable } from "@/components/admin/AdminCustomerTable";
import { AdminCustomerQuickSearch } from "@/components/admin/AdminCustomerQuickSearch";
import { AdminManualLeadModal } from "@/components/admin/AdminManualLeadModal";
import { LeadImportButton } from "@/components/admin/lead-import/LeadImportButton";
import { AppointmentCalendar } from "@/components/admin/AppointmentCalendar";
import { LeadSearchBar } from "@/components/admin/LeadSearchBar";
import { BulkActionBar } from "@/components/admin/BulkActionBar";
import { canBulkUpdate } from "@/lib/adminUiPerms";
import { trpc } from "@/lib/trpc";
import { useI18n } from "@/lib/i18n/useI18n";
import "./AdminCustomers.css";

type TabMode = "kanban" | "table" | "calendar";

export default function AdminCustomers() {
  const [activeTab, setActiveTab] = useState<TabMode>("kanban");
  const [manualModalOpen, setManualModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchStatus, setSearchStatus] = useState<string[]>([]);
  const [selectedLeadIds, setSelectedLeadIds] = useState<string[]>([]);
  const me = trpc.admin.me.useQuery();
  const userRole = me.data?.role ?? "agent";
  const { t } = useI18n();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && (e.key === "n" || e.key === "N" || e.key === "ㅜ")) {
        e.preventDefault();
        setManualModalOpen(true);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  return (
    <AdminShell eyebrow="CUSTOMER RELATIONSHIP" title="상담 관리">
      <main className="admin-customers-page">
        <header className="admin-customers-hero">
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px" }}>
              {me.data?.branchName ? (
                <span style={{ display: "inline-flex", alignItems: "center", gap: "4px", padding: "2px 8px", background: "var(--admin-bg)", border: "1px solid var(--admin-card-border)", borderRadius: "6px", fontSize: "11px", fontWeight: 700, color: "var(--admin-accent-text)" }}>🏛️ {me.data.branchName}</span>
              ) : null}
            </div>
            <h1>상담 관리</h1>
            <p>상담 진행 현황·고객 목록·방문 설치 일정을 관리합니다.</p>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <LeadImportButton />
            <button
              type="button"
              className="admin-chip-accent"
              onClick={() => setManualModalOpen(true)}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "6px",
                padding: "8px 14px",
                border: "none",
                borderRadius: "8px",
                fontSize: "13px",
                fontWeight: 700,
                cursor: "pointer",
                boxShadow: "0 2px 4px rgba(162, 85, 48, 0.2)",
              }}
            >
              + 신규 고객 등록
            </button>
            <UserRound size={28} />
          </div>
        </header>
        <AdminManualLeadModal open={manualModalOpen} onClose={() => setManualModalOpen(false)} />

        <AdminCustomerQuickSearch />

        {/* 3분할 탭 네비게이션: 칸반 / 고객 목록 / 운영 설정 */}
        <div style={{ display: "flex", gap: "8px", borderBottom: "1px solid var(--admin-card-border)", marginBottom: "20px", overflowX: "auto" }}>
          <button
            onClick={() => setActiveTab("kanban")}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "6px",
              padding: "10px 16px",
              border: "none",
              borderBottom: activeTab === "kanban" ? "2px solid var(--admin-accent-text)" : "2px solid transparent",
              background: "transparent",
              fontWeight: activeTab === "kanban" ? 700 : 500,
              color: activeTab === "kanban" ? "var(--admin-accent-text)" : "var(--admin-text-muted)",
              cursor: "pointer",
              fontSize: "14px",
              flexShrink: 0,
              whiteSpace: "nowrap",
            }}
          >
            <LayoutGrid size={16} /> 칸반 보드
          </button>
          <button
            onClick={() => setActiveTab("table")}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "6px",
              padding: "10px 16px",
              border: "none",
              borderBottom: activeTab === "table" ? "2px solid var(--admin-accent-text)" : "2px solid transparent",
              background: "transparent",
              fontWeight: activeTab === "table" ? 700 : 500,
              color: activeTab === "table" ? "var(--admin-accent-text)" : "var(--admin-text-muted)",
              cursor: "pointer",
              fontSize: "14px",
              flexShrink: 0,
              whiteSpace: "nowrap",
            }}
          >
            <ListFilter size={16} /> 고객 목록 (테이블)
          </button>
          <button
            onClick={() => setActiveTab("calendar")}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "6px",
              padding: "10px 16px",
              border: "none",
              borderBottom: activeTab === "calendar" ? "2px solid var(--admin-accent-text)" : "2px solid transparent",
              background: "transparent",
              fontWeight: activeTab === "calendar" ? 700 : 500,
              color: activeTab === "calendar" ? "var(--admin-accent-text)" : "var(--admin-text-muted)",
              cursor: "pointer",
              fontSize: "14px",
              flexShrink: 0,
              whiteSpace: "nowrap",
            }}
          >
            <Calendar size={16} /> 방문·설치 일정
          </button>
        </div>

        {/* Tab Content */}
        {activeTab === "kanban" && <AdminKanbanCRM />}
        {activeTab === "table" && (
          <div data-pii="true" style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            <LeadSearchBar
              query={searchQuery}
              onQueryChange={setSearchQuery}
              status={searchStatus}
              onStatusChange={setSearchStatus}
              onReset={() => {
                setSearchQuery("");
                setSearchStatus([]);
              }}
            />
            {canBulkUpdate(userRole) && (
              <BulkActionBar
                selectedIds={selectedLeadIds}
                onClearSelection={() => setSelectedLeadIds([])}
              />
            )}
            <AdminCustomerTable
              query={searchQuery}
              stages={searchStatus}
              selectedIds={selectedLeadIds}
              onToggleSelect={(id, checked) =>
                setSelectedLeadIds((prev) =>
                  checked ? (prev.includes(id) ? prev : [...prev, id]) : prev.filter((item) => item !== id)
                )
              }
            />
          </div>
        )}
        {activeTab === "calendar" && <AppointmentCalendar viewerRole={userRole} />}
      </main>
    </AdminShell>
  );
}

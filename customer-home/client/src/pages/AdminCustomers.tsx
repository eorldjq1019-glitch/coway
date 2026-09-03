import { useState, useEffect } from "react";
import { UserRound, LayoutGrid, ListFilter, Settings } from "lucide-react";
import AdminShell from "./AdminShell";
import { AdminKanbanCRM } from "@/components/admin/AdminKanbanCRM";
import { AdminCustomerTable } from "@/components/admin/AdminCustomerTable";
import { AdminCustomerSettingsTab } from "@/components/admin/AdminCustomerSettingsTab";
import { AdminManualLeadModal } from "@/components/admin/AdminManualLeadModal";
import { LeadSearchBar } from "@/components/admin/LeadSearchBar";
import { BulkActionBar } from "@/components/admin/BulkActionBar";
import { SystemConfigForm } from "@/components/admin/SystemConfigForm";
import { trpc } from "@/lib/trpc";
import "./AdminCustomers.css";

type TabMode = "kanban" | "table" | "settings";

export default function AdminCustomers() {
  const [activeTab, setActiveTab] = useState<TabMode>("kanban");
  const [manualModalOpen, setManualModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchStatus, setSearchStatus] = useState<string[]>([]);
  const [selectedLeadIds, setSelectedLeadIds] = useState<string[]>([]);
  const me = trpc.admin.me.useQuery();
  const userRole = me.data?.role ?? "agent";
  const isManagerOrAbove = userRole === "manager" || userRole === "president" || userRole === "developer" || userRole === "super_admin";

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
    <AdminShell eyebrow="CUSTOMER RELATIONSHIP" title="상담 관리 & 시스템 연동">
      <main className="admin-customers-page">
        <header className="admin-customers-hero crm-hero">
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px" }}>
              <span className="admin-section-label">LEAD PIPELINE · SYSTEM CONFIG</span>
              <span style={{ display: "inline-flex", alignItems: "center", gap: "4px", padding: "2px 8px", background: "#fdf8f5", border: "1px solid #e4d7cf", borderRadius: "6px", fontSize: "11px", fontWeight: 700, color: "#8a644c" }}>
                🏛️ {me.data?.branchName || "코웨이 Live Showroom"} (단일 지점)
              </span>
            </div>
            <h1>상담 전환 및 시스템 운영 관리</h1>
            <p>상담 리드 칸반/테이블 목록, 결합할인·제휴카드 CMS, 최고관리자 전용 API 연동을 관리합니다.</p>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <button
              type="button"
              onClick={() => setManualModalOpen(true)}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "6px",
                padding: "8px 14px",
                background: "#a25530",
                color: "#fff",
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

        {/* 3분할 탭 네비게이션: 칸반 / 고객 목록 / 운영 설정 */}
        <div style={{ display: "flex", gap: "8px", borderBottom: "1px solid #e5e7eb", marginBottom: "20px" }}>
          <button
            onClick={() => setActiveTab("kanban")}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "6px",
              padding: "10px 16px",
              border: "none",
              borderBottom: activeTab === "kanban" ? "2px solid #8a644c" : "2px solid transparent",
              background: "transparent",
              fontWeight: activeTab === "kanban" ? 700 : 500,
              color: activeTab === "kanban" ? "#8a644c" : "#6b7280",
              cursor: "pointer",
              fontSize: "14px",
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
              borderBottom: activeTab === "table" ? "2px solid #8a644c" : "2px solid transparent",
              background: "transparent",
              fontWeight: activeTab === "table" ? 700 : 500,
              color: activeTab === "table" ? "#8a644c" : "#6b7280",
              cursor: "pointer",
              fontSize: "14px",
            }}
          >
            <ListFilter size={16} /> 고객 목록 (테이블)
          </button>
          {isManagerOrAbove && (
            <button
              onClick={() => setActiveTab("settings")}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "6px",
                padding: "10px 16px",
                border: "none",
                borderBottom: activeTab === "settings" ? "2px solid #8a644c" : "2px solid transparent",
                background: "transparent",
                fontWeight: activeTab === "settings" ? 700 : 500,
                color: activeTab === "settings" ? "#8a644c" : "#6b7280",
                cursor: "pointer",
                fontSize: "14px",
              }}
            >
              <Settings size={16} /> 운영 설정 (지점장 전용)
            </button>
          )}
        </div>

        {/* Tab Content */}
        {activeTab === "kanban" && <AdminKanbanCRM />}
        {activeTab === "table" && (
          <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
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
            <BulkActionBar
              selectedIds={selectedLeadIds}
              onClearSelection={() => setSelectedLeadIds([])}
            />
            <AdminCustomerTable />
          </div>
        )}
        {isManagerOrAbove && activeTab === "settings" && (
          <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
            <SystemConfigForm />
            <AdminCustomerSettingsTab />
          </div>
        )}
      </main>
    </AdminShell>
  );
}

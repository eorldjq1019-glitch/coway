import { useState, useEffect } from "react";
import { UserRound, LayoutGrid, ListFilter, Settings, RefreshCw } from "lucide-react";
import AdminShell from "./AdminShell";
import { AdminKanbanCRM } from "@/components/admin/AdminKanbanCRM";
import { AdminCustomerTable } from "@/components/admin/AdminCustomerTable";
import { AdminCustomerSettingsTab } from "@/components/admin/AdminCustomerSettingsTab";
import { AdminManualLeadModal } from "@/components/admin/AdminManualLeadModal";
import { LeadSearchBar } from "@/components/admin/LeadSearchBar";
import { BulkActionBar } from "@/components/admin/BulkActionBar";
import { SystemConfigForm } from "@/components/admin/SystemConfigForm";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { useI18n } from "@/lib/i18n/useI18n";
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
  const { t } = useI18n();
  const [snapshotLoading, setSnapshotLoading] = useState(false);
  const exportSnapshotMut = trpc.systemConfigs.exportStaticSnapshot.useMutation();

  const handleRefreshSnapshot = async () => {
    setSnapshotLoading(true);
    try {
      await exportSnapshotMut.mutateAsync();
      toast.success(t("systemConfig.staticShellRefreshed", { defaultValue: "정적 셸 스냅샷이 갱신되었습니다." }));
    } catch (err: any) {
      toast.error(err?.message || t("systemConfig.staticShellFailed", { defaultValue: "정적 셸 스냅샷 갱신 실패" }));
    } finally {
      setSnapshotLoading(false);
    }
  };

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
            <p>상담 리드 칸반/테이블 목록, 결합할인·제휴카드 CMS, 개발자 전용 API 연동을 관리합니다.</p>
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
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", background: "#fff", padding: "14px 18px", borderRadius: "8px", border: "1px solid #e5e7eb" }}>
              <div>
                <h3 style={{ fontSize: "14px", fontWeight: 700, margin: 0, color: "#1f2937" }}>{t("systemConfig.staticShellTitle", { defaultValue: "SEO 정적 셸 스냅샷" })}</h3>
                <p style={{ fontSize: "12px", color: "#6b7280", margin: "2px 0 0" }}>{t("systemConfig.staticShellDesc", { defaultValue: "카테고리별 요금 및 FAQ 정보를 정적 HTML 셸로 내보냅니다." })}</p>
              </div>
              <button type="button" onClick={handleRefreshSnapshot} disabled={snapshotLoading} style={{ display: "flex", alignItems: "center", gap: "6px", padding: "8px 14px", background: "#1e40af", color: "#fff", border: "none", borderRadius: "6px", fontSize: "12px", fontWeight: 600, cursor: "pointer" }}>
                <RefreshCw size={14} className={snapshotLoading ? "animate-spin" : ""} />
                <span>{t("systemConfig.refreshStaticShellButton", { defaultValue: "정적 셸 스냅샷 갱신" })}</span>
              </button>
            </div>
            <SystemConfigForm />
            <AdminCustomerSettingsTab />
          </div>
        )}
      </main>
    </AdminShell>
  );
}

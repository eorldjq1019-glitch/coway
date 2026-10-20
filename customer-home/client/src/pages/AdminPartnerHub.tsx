import { useMemo, useState } from "react";
import { BookOpen, LayoutTemplate, Megaphone, MessageSquare, BarChart3, Sliders, Settings2 } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { isSmsSendActive } from "@/components/admin/partner-messages/messageLabels";
import { ROLE_RANK } from "@shared/roles";
import AdminShell from "./AdminShell";
import { AdminProtected } from "./AdminAuth";
import { AdminPartnerContentContent } from "./AdminPartnerContent";
import { AdminPartnerFrontendContent } from "./AdminPartnerFrontend";
import { AdminPartnerCampaignsContent } from "./AdminPartnerCampaigns";
import { AdminPartnerMessagesContent } from "./AdminPartnerMessages";
import { AdminPartnerAnalyticsContent } from "./AdminPartnerAnalytics";
import { AdminPartnerSiteSettingsContent } from "./AdminPartnerSiteSettings";
import "./AdminPartnerStyles.css";

const TABS = [
  { id: "analytics", label: "운영 분석", icon: BarChart3, minRole: "manager" },
  { id: "content", label: "콘텐츠 스튜디오", icon: BookOpen, minRole: "manager" },
  { id: "frontend", label: "세컨드잡 홈 화면", icon: LayoutTemplate, minRole: "president" },
  { id: "campaigns", label: "추천 캠페인", icon: Megaphone, minRole: "manager" },
  { id: "messages", label: "발송 준비 목록", icon: MessageSquare, minRole: "manager" },
  { id: "settings", label: "사이트 설정", icon: Sliders, minRole: "president" },
] as const;

type TabId = typeof TABS[number]["id"];

function PartnerHubContent() {
  const me = trpc.admin.me.useQuery();
  const flagsQuery = trpc.featureFlags.publicFlags.useQuery();
  const userRole = me.data?.role ?? "agent";
  const userRank = ROLE_RANK[userRole] ?? 0;
  const smsActive = isSmsSendActive(flagsQuery.data?.flags, flagsQuery.isLoading);

  const visibleTabs = useMemo(() => {
    return TABS.filter((tab) => {
      if (tab.id === "messages" && !smsActive) return false;
      return userRank >= (ROLE_RANK[tab.minRole] ?? 0);
    });
  }, [userRank, smsActive]);

  const [selectedTab, setSelectedTab] = useState<TabId | null>(() => {
    if (typeof window === "undefined") return null;
    const t = new URLSearchParams(window.location.search).get("tab");
    return TABS.some((x) => x.id === t) ? (t as TabId) : null;
  });
  const activeTab = (selectedTab && visibleTabs.some((t) => t.id === selectedTab))
    ? selectedTab
    : visibleTabs[0]?.id;

  return (
    <AdminShell eyebrow="PARTNERS" title="세컨드잡 운영 허브">
      <div className="partner-screen" style={{ padding: "0 0 24px" }}>
        <header className="partner-heading" style={{ marginBottom: "16px" }}>
          <div>
            <h1>세컨드잡 리크루팅 & 운영 설정 허브</h1>
            <span>유입 분석부터 랜딩페이지 콘텐츠, 캠페인, 알림 메시지 설정을 한 화면에서 전환 관리합니다.</span>
          </div>
          <Settings2 size={26} color="var(--admin-accent-text)" />
        </header>

        {/* 6대 파트너스 설정 탭 바 */}
        <div style={{ display: "flex", gap: "6px", overflowX: "auto", paddingBottom: "12px", marginBottom: "16px", borderBottom: "1px solid var(--admin-card-border)" }}>
          {visibleTabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                className={`product-category-tab ${isActive ? "is-active" : ""}`}
                onClick={() => setSelectedTab(tab.id)}
                style={{ padding: "8px 14px", fontSize: "12px" }}
              >
                <Icon size={14} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* 탭별 화면 렌더링 */}
        <div className="partner-tab-body">
          {activeTab === "analytics" && <AdminPartnerAnalyticsContent />}
          {activeTab === "content" && <AdminPartnerContentContent />}
          {activeTab === "frontend" && <AdminPartnerFrontendContent />}
          {activeTab === "campaigns" && <AdminPartnerCampaignsContent />}
          {activeTab === "messages" && <AdminPartnerMessagesContent />}
          {activeTab === "settings" && <AdminPartnerSiteSettingsContent />}
          {!activeTab && (
            <div className="partner-empty-state"><p>접근 가능한 메뉴가 없습니다.</p></div>
          )}
        </div>
      </div>
    </AdminShell>
  );
}

export default function AdminPartnerHub() {
  return (
    <AdminProtected minRole="manager">
      <PartnerHubContent />
    </AdminProtected>
  );
}

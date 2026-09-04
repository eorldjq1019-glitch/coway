import { useState } from "react";
import { BookOpen, LayoutTemplate, Megaphone, MessageSquare, BarChart3, Sliders, Settings2 } from "lucide-react";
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
  { id: "analytics", label: "유입 분석", icon: BarChart3 },
  { id: "content", label: "콘텐츠 관리", icon: BookOpen },
  { id: "frontend", label: "프론트 편집", icon: LayoutTemplate },
  { id: "campaigns", label: "캠페인", icon: Megaphone },
  { id: "messages", label: "자동 발송", icon: MessageSquare },
  { id: "settings", label: "채널 설정", icon: Sliders },
] as const;

type TabId = typeof TABS[number]["id"];

function PartnerHubContent() {
  const [activeTab, setActiveTab] = useState<TabId>("analytics");

  return (
    <AdminShell eyebrow="PARTNERS" title="파트너스 운영 허브">
      <div className="partner-screen" style={{ padding: "0 0 24px" }}>
        <header className="partner-heading" style={{ marginBottom: "16px" }}>
          <div>
            <p>OPERATIONAL HUB</p>
            <h1>파트너스 리크루팅 & 운영 설정 허브</h1>
            <span>유입 분석부터 랜딩페이지 콘텐츠, 캠페인, 알림 메시지 설정을 한 화면에서 전환 관리합니다.</span>
          </div>
          <Settings2 size={26} color="#a25530" />
        </header>

        {/* 6대 파트너스 설정 탭 바 */}
        <div style={{ display: "flex", gap: "6px", overflowX: "auto", paddingBottom: "12px", marginBottom: "16px", borderBottom: "1px solid #e7ded5" }}>
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                className={`product-category-tab ${isActive ? "is-active" : ""}`}
                onClick={() => setActiveTab(tab.id)}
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

import { useState } from "react";
import AdminShell from "./AdminShell";
import { AdminLandingTextsEditor } from "@/components/admin/AdminLandingTextsEditor";
import { AdminPartnerHeroSection } from "@/components/admin/AdminPartnerHeroSection";
import { AdminPartnerCareerSection } from "@/components/admin/AdminPartnerCareerSection";
import { TXT_LEGACY_HOME_DATA_SUMMARY } from "@/lib/adminLandingTexts";
import "./AdminPartnerContent.css";

type TabType = "hero" | "career";

function FrontendContentScreen() {
  const [tab, setTab] = useState<TabType>("hero");
  const [isLegacyOpen, setIsLegacyOpen] = useState(false);

  return (
    <div className="partner-content-page" style={{ display: "flex", flexDirection: "column", gap: "2rem" }}>
      <AdminLandingTextsEditor />

      <details
        open={isLegacyOpen}
        onToggle={(e) => {
          setIsLegacyOpen((e.currentTarget as HTMLDetailsElement).open);
        }}
        style={{
          border: "1px solid var(--admin-card-border)",
          borderRadius: "8px",
          padding: "1rem",
          background: "var(--admin-card)",
        }}
      >
        <summary
          style={{
            cursor: "pointer",
            fontWeight: 600,
            fontSize: "0.95rem",
            color: "var(--admin-text-muted)",
          }}
        >
          {TXT_LEGACY_HOME_DATA_SUMMARY}
        </summary>
        {isLegacyOpen && (
          <div style={{ marginTop: "1rem" }}>
            <div className="content-type-tabs">
              <button
                type="button"
                className={tab === "hero" ? "active" : ""}
                onClick={() => setTab("hero")}
              >
                히어로 슬라이드
              </button>
              <button
                type="button"
                className={tab === "career" ? "active" : ""}
                onClick={() => setTab("career")}
              >
                커리어 카드
              </button>
            </div>

            {tab === "hero" ? <AdminPartnerHeroSection /> : <AdminPartnerCareerSection />}
          </div>
        )}
      </details>
    </div>
  );
}

export function AdminPartnerFrontendContent() {
  return <FrontendContentScreen />;
}

export function AdminPartnerFrontendPage() {
  return (
    <AdminShell eyebrow="PARTNERS FRONTEND" title="장팀장렌탈 프론트엔드 콘텐츠 관리자">
      <AdminPartnerFrontendContent />
    </AdminShell>
  );
}

export { AdminPartnerFrontendContent as AdminPartnerFrontend };
export default AdminPartnerFrontendPage;

import { useState } from "react";
import AdminShell from "./AdminShell";
import { AdminPartnerHeroSection } from "@/components/admin/AdminPartnerHeroSection";
import { AdminPartnerCareerSection } from "@/components/admin/AdminPartnerCareerSection";
import "./AdminPartnerContent.css";

type TabType = "hero" | "career";

function FrontendContentScreen() {
  const [tab, setTab] = useState<TabType>("hero");

  return (
    <div className="partner-content-page">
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
  );
}

export function AdminPartnerFrontendContent() {
  return <FrontendContentScreen />;
}

export function AdminPartnerFrontendPage() {
  return (
    <AdminShell eyebrow="PARTNERS FRONTEND" title="파트너스 프론트엔드 콘텐츠 관리자">
      <AdminPartnerFrontendContent />
    </AdminShell>
  );
}

export { AdminPartnerFrontendContent as AdminPartnerFrontend };
export default AdminPartnerFrontendPage;


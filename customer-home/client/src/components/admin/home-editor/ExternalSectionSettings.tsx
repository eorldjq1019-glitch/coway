import React, { Suspense } from "react";
import type { SectionId } from "@shared/homeLayout";
import { Info, Loader2 } from "lucide-react";
import { HOME_EDITOR_TEXT } from "./homeEditorTexts";

const BannerManagerTab = React.lazy(() =>
  import("@/components/admin/store-site/BannerManagerTab").then((m) => ({
    default: m.BannerManagerTab,
  }))
);

const AdminHomeBenefitsCard = React.lazy(() =>
  import("@/components/admin/AdminHomeBenefitsCard").then((m) => ({
    default: m.AdminHomeBenefitsCard,
  }))
);

const AdminHomeVideoPanel = React.lazy(() =>
  import("@/components/admin/AdminHomeVideoPanel").then((m) => ({
    default: m.AdminHomeVideoPanel,
  }))
);

export interface ExternalSectionSettingsProps {
  sectionId: SectionId;
  isSuperAdmin?: boolean;
}

export function ExternalSectionSettings({
  sectionId,
  isSuperAdmin = false,
}: ExternalSectionSettingsProps) {
  return (
    <div className="home-editor-external-container" data-testid="external-section-settings">
      <div className="home-editor-external-notice" data-testid="external-settings-notice" role="alert">
        <Info className="w-4 h-4 shrink-0 text-[var(--admin-warning-text)]" />
        <span>{HOME_EDITOR_TEXT.externalNoticeBanner}</span>
      </div>

      <div className="p-4">
        <Suspense
          fallback={
            <div className="home-editor-external-loading" data-testid="external-settings-loading">
              <Loader2 className="w-5 h-5 animate-spin text-[var(--admin-text-muted)]" />
              <span>{HOME_EDITOR_TEXT.externalPanelLoading}</span>
            </div>
          }
        >
          {sectionId === "hero" && <BannerManagerTab />}
          {sectionId === "benefit" && <AdminHomeBenefitsCard isPresident={true} />}
          {sectionId === "video" &&
            (isSuperAdmin ? (
              <AdminHomeVideoPanel />
            ) : (
              <div className="home-editor-external-dev-only" data-testid="video-dev-only-notice">
                {HOME_EDITOR_TEXT.videoDevOnlyNotice}
              </div>
            ))}
        </Suspense>
      </div>
    </div>
  );
}

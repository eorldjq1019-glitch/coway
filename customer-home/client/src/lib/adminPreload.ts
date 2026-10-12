let preloaded = false;

export function preloadAdminPages(): void {
  if (preloaded) return;
  preloaded = true;

  const runPreload = () => {
    import("../pages/AdminSceneEditor").catch(() => {});
    import("../pages/AdminDashboard").catch(() => {});
    import("../pages/AdminAuditLogs").catch(() => {});
    import("../pages/AdminTagManager").catch(() => {});
    import("../pages/AdminOperationsMonitor").catch(() => {});
    import("../pages/AdminCustomers").catch(() => {});
    import("../pages/AdminGrowthStudio").catch(() => {});
    import("../pages/AdminAssetsGallery").catch(() => {});
    import("../pages/AdminProductCatalog").catch(() => {});
    import("../pages/AdminUserApproval").catch(() => {});
    import("../pages/AdminBranchManager").catch(() => {});
    import("../pages/AdminPartnerLeads").catch(() => {});
    import("../pages/AdminReferralPerformance").catch(() => {});
    import("../pages/AdminPartnerHub").catch(() => {});
    import("../pages/AdminPartnerContent").catch(() => {});
    import("../pages/AdminPartnerFrontend").catch(() => {});
    import("../pages/AdminPartnerCampaigns").catch(() => {});
    import("../pages/AdminPartnerMessages").catch(() => {});
    import("../pages/AdminPartnerAnalytics").catch(() => {});
    import("../pages/AdminPartnerSiteSettings").catch(() => {});
    import("../pages/AdminCallCenter").catch(() => {});
    import("../pages/AdminDeveloperConsole").catch(() => {});
    import("../pages/AdminVisitorAnalytics").catch(() => {});
    import("../pages/AdminInbox").catch(() => {});
    import("../pages/AdminReports").catch(() => {});
    import("../pages/AdminPricingRules").catch(() => {});
    import("../pages/AdminMarketingConsents").catch(() => {});
    import("../pages/AdminLegalDocs").catch(() => {});
    import("../pages/AdminSystem").catch(() => {});
  };

  if (typeof window !== "undefined" && "requestIdleCallback" in window) {
    (window as any).requestIdleCallback(runPreload);
  } else {
    setTimeout(runPreload, 1500);
  }
}

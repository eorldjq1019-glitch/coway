import { Suspense } from "react";
import { lazyWithReload as lazy } from "./lib/lazyWithReload";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Route, Switch, Redirect, useLocation } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import { FlagProvider } from "./contexts/FlagContext";
import { ADMIN_BASE, adminPath } from "@/lib/adminPath";
import { AdminLoadingScreen } from "./components/admin/AdminLoadingScreen";

const AdminStoreSite = lazy(() => import("./pages/AdminStoreSite"));
const AdminHomeEditor = lazy(() => import("./pages/AdminHomeEditor"));
const AdminDashboard = lazy(() => import("./pages/AdminDashboard"));
const AdminAuditLogs = lazy(() => import("./pages/AdminAuditLogs"));
const AdminTagManager = lazy(() => import("./pages/AdminTagManager"));
const AdminCustomers = lazy(() => import("./pages/AdminCustomers"));
const AdminGrowthStudio = lazy(() => import("./pages/AdminGrowthStudio"));
const AdminAssetsGallery = lazy(() => import("./pages/AdminAssetsGallery"));
const AdminProductCatalog = lazy(() => import("./pages/AdminProductCatalog"));
const AdminUserApproval = lazy(() => import("./pages/AdminUserApproval"));
const AdminBranchManager = lazy(() => import("./pages/AdminBranchManager"));
const AdminPartnerLeads = lazy(() => import("./pages/AdminPartnerLeads"));
const AdminReferralPerformance = lazy(() => import("./pages/AdminReferralPerformance"));
const AdminPartnerHub = lazy(() => import("./pages/AdminPartnerHub"));
const AdminPartnerContent = lazy(() => import("./pages/AdminPartnerContent"));
const AdminPartnerFrontend = lazy(() => import("./pages/AdminPartnerFrontend"));
const AdminPartnerCampaigns = lazy(() => import("./pages/AdminPartnerCampaigns"));
const AdminPartnerMessages = lazy(() => import("./pages/AdminPartnerMessages"));
const AdminPartnerAnalytics = lazy(() => import("./pages/AdminPartnerAnalytics"));
const AdminPartnerSiteSettings = lazy(() => import("./pages/AdminPartnerSiteSettings"));
const AdminCallCenter = lazy(() => import("./pages/AdminCallCenter"));
const AdminDeveloper = lazy(() => import("./pages/AdminDeveloper"));
const AdminOpsDashboard = lazy(() => import("./pages/AdminOpsDashboard"));
const AdminInbox = lazy(() => import("./pages/AdminInbox"));
const AdminPricingRules = lazy(() => import("./pages/AdminPricingRules"));
const AdminMarketingConsents = lazy(() => import("./pages/AdminMarketingConsents"));
const AdminLegalDocs = lazy(() => import("./pages/AdminLegalDocs"));
const AdminSystem = lazy(() => import("./pages/AdminSystem"));
const AdminOverview = lazy(() => import("./pages/AdminOverview"));
const AdminLoginPage = lazy(() => import("./pages/AdminAuth").then((m) => ({ default: m.AdminLoginPage })));
const AdminProtected = lazy(() => import("./pages/AdminAuth").then((m) => ({ default: m.AdminProtected })));
const NotFound = lazy(() => import("./pages/NotFound"));

function PageLoading() {
  const [location] = useLocation();
  if (location.startsWith(ADMIN_BASE)) {
    return <AdminLoadingScreen />;
  }
  return <AdminLoadingScreen />;
}

function Router() {
  return (
    <Suspense fallback={<PageLoading />}>
      <Switch>
        <Route path={adminPath("/login")} component={AdminLoginPage} />
        <Route path={ADMIN_BASE} component={() => <AdminProtected minRole="agent"><AdminDashboard /></AdminProtected>} />
        <Route path={adminPath("/products")} component={() => <AdminProtected minRole="manager"><AdminProductCatalog /></AdminProtected>} />
        <Route path={ADMIN_BASE + "/store-site/home-editor"} component={() => <AdminProtected minRole="president"><AdminHomeEditor /></AdminProtected>} />
        <Route path={adminPath("/store-site")} component={() => <AdminProtected minRole="manager"><AdminStoreSite /></AdminProtected>} />
        <Route path={adminPath("/assets")} component={() => <Redirect to={adminPath("/products")} replace />} />
        <Route path={adminPath("/audit")} component={() => <Redirect to={adminPath("/audit-logs")} replace />} />
        <Route path={adminPath("/audit-logs")} component={() => <AdminProtected minRole="president"><AdminAuditLogs /></AdminProtected>} />
        <Route path={adminPath("/developer-console")} component={() => <Redirect to={adminPath("/developer/home")} replace />} />
        <Route path={adminPath("/developer/:section")} component={() => <AdminProtected minRole="super_admin"><AdminDeveloper /></AdminProtected>} />
        <Route path={adminPath("/tags")} component={() => <Redirect to={adminPath("/products")} replace />} />
        <Route path={adminPath("/approvals")} component={() => <AdminProtected minRole="president"><AdminUserApproval /></AdminProtected>} />
        <Route
          path={adminPath("/branches")}
          component={() => <AdminProtected minRole="president"><AdminBranchManager /></AdminProtected>}
        />
        <Route path={ADMIN_BASE + "/operations"} component={() => <Redirect to={adminPath("/")} replace />} />
        <Route path={adminPath("/overview")} component={() => <AdminProtected minRole="president"><AdminOverview /></AdminProtected>} />
        <Route path={adminPath("/inbox")} component={() => <AdminProtected minRole="agent"><AdminInbox /></AdminProtected>} />
        <Route path={adminPath("/customers")} component={() => <AdminProtected minRole="agent"><AdminCustomers /></AdminProtected>} />
        <Route path={adminPath("/marketing-consents")} component={() => <AdminProtected minRole="president"><AdminMarketingConsents /></AdminProtected>} />
        <Route path={adminPath("/callcenter")} component={() => <AdminProtected minRole="super_admin"><AdminCallCenter /></AdminProtected>} />
        <Route path={adminPath("/growth")} component={() => <AdminProtected minRole="manager"><AdminGrowthStudio /></AdminProtected>} />
        <Route path={adminPath("/partner-leads")} component={() => <AdminProtected minRole="agent"><AdminPartnerLeads /></AdminProtected>} />
        <Route path={adminPath("/partner-referrals")} component={() => <AdminProtected minRole="agent"><AdminReferralPerformance /></AdminProtected>} />
        <Route path={adminPath("/partner-hub")} component={() => <AdminProtected minRole="manager"><AdminPartnerHub /></AdminProtected>} />
        <Route path={adminPath("/partner-content")} component={() => <AdminProtected minRole="manager"><AdminPartnerContent /></AdminProtected>} />
        <Route path={adminPath("/partner-frontend")} component={() => <AdminProtected minRole="president"><AdminPartnerFrontend /></AdminProtected>} />
        <Route path={adminPath("/partner-campaigns")} component={() => <AdminProtected minRole="manager"><AdminPartnerCampaigns /></AdminProtected>} />
        <Route path={adminPath("/partner-messages")} component={() => <AdminProtected minRole="manager"><AdminPartnerMessages /></AdminProtected>} />
        <Route path={adminPath("/partner-analytics")} component={() => <AdminProtected minRole="manager"><AdminPartnerAnalytics /></AdminProtected>} />
        <Route path={adminPath("/partner-settings")} component={() => <AdminProtected minRole="president"><AdminPartnerSiteSettings /></AdminProtected>} />
        <Route path={adminPath("/insights")} component={() => <AdminProtected minRole="manager"><AdminOpsDashboard /></AdminProtected>} />
        <Route path={ADMIN_BASE + "/visitors"} component={() => <Redirect to={adminPath("/insights")} replace />} />
        <Route path={ADMIN_BASE + "/reports"} component={() => <Redirect to={adminPath("/insights")} replace />} />
        <Route path={adminPath("/pricing-rules")} component={() => <AdminProtected minRole="president"><AdminPricingRules /></AdminProtected>} />
        <Route path={adminPath("/legal")} component={() => <AdminProtected minRole="president"><AdminLegalDocs /></AdminProtected>} />
        <Route path={adminPath("/system")} component={() => <AdminProtected minRole="president"><AdminSystem /></AdminProtected>} />
        <Route component={NotFound} />
      </Switch>
    </Suspense>
  );
}

function AdminApp() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="light" switchable>
        <TooltipProvider>
          <Toaster />
          <FlagProvider>
            <Router />
          </FlagProvider>
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default AdminApp;

import { Suspense } from "react";
import { lazyWithReload as lazy } from "./lib/lazyWithReload";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Route, Switch, Redirect, useLocation } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import { FlagProvider } from "./contexts/FlagContext";
import { useFeatureFlags } from "./hooks/useFeatureFlags";
import { trpc } from "@/lib/trpc";
import MaintenanceScreen from "./components/MaintenanceScreen";
import { ADMIN_BASE, adminPath } from "@/lib/adminPath";
import { AdminLoadingScreen } from "./components/admin/AdminLoadingScreen";

const AdminStoreSite = lazy(() => import("./pages/AdminStoreSite"));
const AdminHomeEditor = lazy(() => import("./pages/AdminHomeEditor"));
const AdminDashboard = lazy(() => import("./pages/AdminDashboard"));
const AdminAuditLogs = lazy(() => import("./pages/AdminAuditLogs"));
const AdminCustomers = lazy(() => import("./pages/AdminCustomers"));
const AdminGrowthStudio = lazy(() => import("./pages/AdminGrowthStudio"));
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

export function Router() {
  return (
    <Suspense fallback={<PageLoading />}>
      <Switch>
        <Route path={adminPath("/login")} component={AdminLoginPage} />
        <Route path={ADMIN_BASE}><AdminProtected minRole="agent"><AdminDashboard /></AdminProtected></Route>
        <Route path={adminPath("/products")}><AdminProtected minRole="manager"><AdminProductCatalog /></AdminProtected></Route>
        <Route path={ADMIN_BASE + "/store-site/home-editor"}><AdminProtected minRole="president"><AdminHomeEditor /></AdminProtected></Route>
        <Route path={adminPath("/store-site")}><AdminProtected minRole="manager"><AdminStoreSite /></AdminProtected></Route>
        <Route path={adminPath("/assets")}><Redirect to={adminPath("/products")} replace /></Route>
        <Route path={adminPath("/audit")}><Redirect to={adminPath("/audit-logs")} replace /></Route>
        <Route path={adminPath("/audit-logs")}><AdminProtected minRole="president"><AdminAuditLogs /></AdminProtected></Route>
        <Route path={adminPath("/developer-console")} component={() => <Redirect to={adminPath("/developer/home")} replace />} />
        <Route path={adminPath("/developer/:section")} component={() => <AdminProtected minRole="super_admin"><AdminDeveloper /></AdminProtected>} />
        <Route path={adminPath("/tags")}><Redirect to={adminPath("/products")} replace /></Route>
        <Route path={adminPath("/approvals")}><AdminProtected minRole="president"><AdminUserApproval /></AdminProtected></Route>
        <Route
          path={adminPath("/branches")}
        ><AdminProtected minRole="president"><AdminBranchManager /></AdminProtected></Route>
        <Route path={ADMIN_BASE + "/operations"} component={() => <Redirect to={adminPath("/")} replace />} />
        <Route path={adminPath("/overview")}><AdminProtected minRole="president"><AdminOverview /></AdminProtected></Route>
        <Route path={adminPath("/inbox")}><AdminProtected minRole="agent"><AdminInbox /></AdminProtected></Route>
        <Route path={adminPath("/customers")}><AdminProtected minRole="agent"><AdminCustomers /></AdminProtected></Route>
        <Route path={adminPath("/marketing-consents")}><AdminProtected minRole="president"><AdminMarketingConsents /></AdminProtected></Route>
        <Route path={adminPath("/callcenter")}><AdminProtected minRole="super_admin"><AdminCallCenter /></AdminProtected></Route>
        <Route path={adminPath("/growth")}><AdminProtected minRole="manager"><AdminGrowthStudio /></AdminProtected></Route>
        <Route path={adminPath("/partner-leads")}><AdminProtected minRole="agent"><AdminPartnerLeads /></AdminProtected></Route>
        <Route path={adminPath("/partner-referrals")}><AdminProtected minRole="agent"><AdminReferralPerformance /></AdminProtected></Route>
        <Route path={adminPath("/partner-hub")}><AdminProtected minRole="manager"><AdminPartnerHub /></AdminProtected></Route>
        <Route path={adminPath("/partner-content")}><AdminProtected minRole="manager"><AdminPartnerContent /></AdminProtected></Route>
        <Route path={adminPath("/partner-frontend")}><AdminProtected minRole="president"><AdminPartnerFrontend /></AdminProtected></Route>
        <Route path={adminPath("/partner-campaigns")}><AdminProtected minRole="manager"><AdminPartnerCampaigns /></AdminProtected></Route>
        <Route path={adminPath("/partner-messages")}><AdminProtected minRole="manager"><AdminPartnerMessages /></AdminProtected></Route>
        <Route path={adminPath("/partner-analytics")}><AdminProtected minRole="manager"><AdminPartnerAnalytics /></AdminProtected></Route>
        <Route path={adminPath("/partner-settings")}><AdminProtected minRole="president"><AdminPartnerSiteSettings /></AdminProtected></Route>
        <Route path={adminPath("/insights")} component={() => <AdminProtected minRole="manager"><AdminOpsDashboard /></AdminProtected>} />
        <Route path={ADMIN_BASE + "/visitors"} component={() => <Redirect to={adminPath("/insights")} replace />} />
        <Route path={ADMIN_BASE + "/reports"} component={() => <Redirect to={adminPath("/insights")} replace />} />
        <Route path={adminPath("/pricing-rules")}><AdminProtected minRole="president"><AdminPricingRules /></AdminProtected></Route>
        <Route path={adminPath("/legal")}><AdminProtected minRole="president"><AdminLegalDocs /></AdminProtected></Route>
        <Route path={adminPath("/system")}><AdminProtected minRole="president"><AdminSystem /></AdminProtected></Route>
        <Route component={NotFound} />
      </Switch>
    </Suspense>
  );
}

export function AdminAppContent() {
  const { isEmergency } = useFeatureFlags();
  const [location] = useLocation();
  const meQuery = trpc.auth.me.useQuery(undefined, { enabled: Boolean(isEmergency), retry: 1 });
  const isSuperAdmin = meQuery.data?.role === "super_admin";
  const isLoginPage = location === adminPath("/login");

  if (isEmergency && !isSuperAdmin && !isLoginPage) {
    return <MaintenanceScreen role={meQuery.data?.role} isAdmin={true} />;
  }

  return (
    <>
      {isEmergency && isSuperAdmin && (
        <div
          role="alert"
          className="bg-red-600 text-white px-4 py-2 text-center text-sm font-medium sticky top-0 z-[9999] flex items-center justify-center gap-2"
        >
          <span>비상 점검 중 — 고객 사이트와 관리자 기능이 멈춰 있습니다.</span>
          <a
            href={adminPath("/developer/home")}
            className="underline font-bold hover:text-red-100"
          >
            개발자 → 개발자 홈에서 해제
          </a>
        </div>
      )}
      <Router />
    </>
  );
}

function AdminApp() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="light" switchable>
        <TooltipProvider>
          <Toaster />
          <FlagProvider>
            <AdminAppContent />
          </FlagProvider>
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default AdminApp;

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
import { isNavVisible } from "@shared/adminNavFlags";

const AdminStoreSite = lazy(() => import("./pages/AdminStoreSite"));
const AdminHomeEditor = lazy(() => import("./pages/AdminHomeEditor"));
const AdminDashboard = lazy(() => import("./pages/AdminDashboard"));
const AdminAuditLogs = lazy(() => import("./pages/AdminAuditLogs"));
const AdminCustomers = lazy(() => import("./pages/AdminCustomers"));
const AdminGrowthStudio = lazy(() => import("./pages/AdminGrowthStudio"));
const AdminProductCatalog = lazy(() => import("./pages/AdminProductCatalog"));
const AdminUserApproval = lazy(() => import("./pages/AdminUserApproval"));
const AdminBranchManager = lazy(() => import("./pages/AdminBranchManager"));
const AdminPartnerDashboard = lazy(() => import("./pages/AdminPartnerDashboard"));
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
const AdminRoleMenuPerms = lazy(() => import("@/pages/AdminRoleMenuPerms"));
const AdminLoginPage = lazy(() => import("./pages/AdminAuth").then((m) => ({ default: m.AdminLoginPage })));
const AdminProtected = lazy(() => import("./pages/AdminAuth").then((m) => ({ default: m.AdminProtected })));
const AdminFeatureOffNotice = lazy(() => import("./components/admin/AdminFeatureOffNotice").then((m) => ({ default: m.AdminFeatureOffNotice })));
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
        <Route path={ADMIN_BASE}><AdminProtected menuId="dashboard"><AdminDashboard /></AdminProtected></Route>
        <Route path={adminPath("/products")}><AdminProtected menuId="products"><AdminProductCatalog /></AdminProtected></Route>
        <Route path={ADMIN_BASE + "/store-site/home-editor"}><AdminProtected menuId="storeSite" minRole="president"><AdminHomeEditor /></AdminProtected></Route>
        <Route path={adminPath("/store-site")}><AdminProtected menuId="storeSite"><AdminStoreSite /></AdminProtected></Route>
        <Route path={adminPath("/assets")}><Redirect to={adminPath("/products")} replace /></Route>
        <Route path={adminPath("/audit")}><Redirect to={adminPath("/audit-logs")} replace /></Route>
        <Route path={adminPath("/audit-logs")}><AdminProtected menuId="auditLogs"><AdminAuditLogs /></AdminProtected></Route>
        <Route path={adminPath("/developer-console")}><Redirect to={adminPath("/developer/home")} replace /></Route>
        <Route path={adminPath("/developer/:section")}><AdminProtected minRole="super_admin"><AdminDeveloper /></AdminProtected></Route>
        <Route path={adminPath("/tags")}><Redirect to={adminPath("/products")} replace /></Route>
        <Route path={adminPath("/approvals")}><AdminProtected menuId="approvals"><AdminUserApproval /></AdminProtected></Route>
        <Route
          path={adminPath("/branches")}
        ><AdminProtected menuId="branches"><AdminBranchManager /></AdminProtected></Route>
        <Route path={ADMIN_BASE + "/operations"}><Redirect to={adminPath("/")} replace /></Route>
        <Route path={adminPath("/overview")}><AdminProtected menuId="overview"><AdminOverview /></AdminProtected></Route>
        <Route path={adminPath("/inbox")}><AdminProtected menuId="inbox"><AdminInbox /></AdminProtected></Route>
        <Route path={adminPath("/customers")}><AdminProtected menuId="customers"><AdminCustomers /></AdminProtected></Route>
        <Route path={adminPath("/marketing-consents")}><AdminProtected menuId="marketingConsents"><AdminMarketingConsents /></AdminProtected></Route>
        <Route path={adminPath("/callcenter")}><AdminProtected minRole="super_admin"><AdminCallCenter /></AdminProtected></Route>
        <Route path={adminPath("/growth")}><AdminProtected menuId="growth"><AdminGrowthStudio /></AdminProtected></Route>
        <Route path={adminPath("/partner-dashboard")}><AdminProtected menuId="partnerDashboard"><AdminPartnerDashboard /></AdminProtected></Route>
        <Route path={adminPath("/partner-leads")}><AdminProtected menuId="partnerLeads"><AdminPartnerLeads /></AdminProtected></Route>
        <Route path={adminPath("/partner-referrals")}><AdminProtected menuId="partnerReferrals"><AdminReferralPerformance /></AdminProtected></Route>
        <Route path={adminPath("/partner-hub")}><AdminProtected menuId="partnerHub"><AdminPartnerHub /></AdminProtected></Route>
        <Route path={adminPath("/partner-content")}><AdminProtected menuId="partnerHub"><AdminPartnerContent /></AdminProtected></Route>
        <Route path={adminPath("/partner-frontend")}><AdminProtected menuId="partnerHub" minRole="president"><AdminPartnerFrontend /></AdminProtected></Route>
        <Route path={adminPath("/partner-campaigns")}><AdminProtected menuId="partnerHub"><AdminPartnerCampaigns /></AdminProtected></Route>
        <Route path={adminPath("/partner-messages")}><AdminProtected menuId="partnerHub" minRole="manager"><AdminPartnerMessages /></AdminProtected></Route>
        <Route path={adminPath("/partner-analytics")}><AdminProtected menuId="partnerHub"><AdminPartnerAnalytics /></AdminProtected></Route>
        <Route path={adminPath("/partner-settings")}><AdminProtected menuId="partnerHub" minRole="president"><AdminPartnerSiteSettings /></AdminProtected></Route>
        <Route path={adminPath("/insights")}><AdminProtected menuId="insights"><AdminOpsDashboard /></AdminProtected></Route>
        <Route path={ADMIN_BASE + "/visitors"}><Redirect to={adminPath("/insights")} replace /></Route>
        <Route path={ADMIN_BASE + "/reports"}><Redirect to={adminPath("/insights")} replace /></Route>
        <Route path={adminPath("/pricing-rules")}><AdminProtected menuId="pricingRules"><AdminPricingRules /></AdminProtected></Route>
        <Route path={adminPath("/legal")}><AdminProtected menuId="legal"><AdminLegalDocs /></AdminProtected></Route>
        <Route path={adminPath("/system")}><AdminProtected menuId="system"><AdminSystem /></AdminProtected></Route>
        <Route path={adminPath("/role-permissions")}><AdminProtected minRole="president"><AdminRoleMenuPerms /></AdminProtected></Route>
        <Route component={NotFound} />
      </Switch>
    </Suspense>
  );
}

export function AdminAppContent() {
  const { isEmergency, flags } = useFeatureFlags();
  const [location] = useLocation();
  const meQuery = trpc.auth.me.useQuery(undefined, { enabled: Boolean(isEmergency), retry: 1 });
  const isSuperAdmin = meQuery.data?.role === "super_admin";
  const isLoginPage = location === adminPath("/login");
  const subPath = location.startsWith(ADMIN_BASE) ? location.slice(ADMIN_BASE.length) || "/" : location;
  const featureOff = !isNavVisible(subPath, Object.fromEntries(flags.map((f) => [f.key, f.isEnabled])));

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
      {featureOff ? <Suspense fallback={<AdminLoadingScreen />}><AdminFeatureOffNotice /></Suspense> : <Router />}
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

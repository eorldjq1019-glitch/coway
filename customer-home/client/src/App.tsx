import { Suspense, useEffect } from "react";
import { lazyWithReload as lazy } from "./lib/lazyWithReload";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Route, Switch, Redirect, useLocation } from "wouter";
import { track } from "./lib/track";
import { maskTokenPath } from "../../shared/tokenPath";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import { useI18n } from "@/lib/i18n/useI18n";
import { ADMIN_BASE, adminPath } from "@/lib/adminPath";
import { AdminLoadingScreen } from "./components/admin/AdminLoadingScreen";

const Home = lazy(() => import("./pages/Home"));
const CustomerPortal = lazy(() => import("./pages/CustomerPortal"));
const PartnerPortal = lazy(() => import("./pages/PartnerPortal"));
const SharedPlanPage = lazy(() => import("./pages/SharedPlanPage"));
const Promo = lazy(() => import("./pages/Promo"));
const NotFound = lazy(() => import("./pages/NotFound"));
const AdminSceneEditor = lazy(() => import("./pages/AdminSceneEditor"));
const AdminDashboard = lazy(() => import("./pages/AdminDashboard"));
const AdminAuditLogs = lazy(() => import("./pages/AdminAuditLogs"));
const AdminTagManager = lazy(() => import("./pages/AdminTagManager"));
const AdminOperationsMonitor = lazy(() => import("./pages/AdminOperationsMonitor"));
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
const AdminDeveloperConsole = lazy(() => import("./pages/AdminDeveloperConsole"));
const AdminVisitorAnalytics = lazy(() => import("./pages/AdminVisitorAnalytics"));
const AdminInbox = lazy(() => import("./pages/AdminInbox"));
const AdminReports = lazy(() => import("./pages/AdminReports"));
const AdminPricingRules = lazy(() => import("./pages/AdminPricingRules"));
const AdminMarketingConsents = lazy(() => import("./pages/AdminMarketingConsents"));
const LegalPage = lazy(() => import("./pages/LegalPage"));
const ConfirmIntake = lazy(() => import("./pages/ConfirmIntake"));
const AdminLegalDocs = lazy(() => import("./pages/AdminLegalDocs"));
const AdminSystem = lazy(() => import("./pages/AdminSystem"));
const AdminLoginPage = lazy(() => import("./pages/AdminAuth").then((m) => ({ default: m.AdminLoginPage })));
const AdminProtected = lazy(() => import("./pages/AdminAuth").then((m) => ({ default: m.AdminProtected })));

function PageLoading() {
  const { t } = useI18n();
  const [location] = useLocation();

  if (location.startsWith(ADMIN_BASE)) {
    return <AdminLoadingScreen />;
  }

  return (
    <div className="flex h-screen w-screen items-center justify-center bg-[#f7f2ea] text-sm text-[#7a6452]">
      {t("common.loadingScreen")}
    </div>
  );
}

/** Design reminder: the application enters through an editorial Korean home tour. */
function Router() {
  return (
    <Suspense fallback={<PageLoading />}>
      <Switch>
        <Route path={"/"} component={Home} />
        <Route path={"/r/:token"} component={Home} />
        <Route path={"/plan/:token"} component={SharedPlanPage} />
        <Route path={"/confirm/:token"} component={ConfirmIntake} />
        <Route path={"/confirm"} component={ConfirmIntake} />
        <Route path={"/my-consultation/:token"} component={CustomerPortal} />
        <Route path={"/partner/p/:token"} component={PartnerPortal} />
        <Route path={adminPath("/login")} component={AdminLoginPage} />
        <Route path={ADMIN_BASE} component={() => <AdminProtected minRole="agent"><AdminDashboard /></AdminProtected>} />
        <Route path={adminPath("/products")} component={() => <AdminProtected minRole="manager"><AdminProductCatalog /></AdminProtected>} />
        <Route path={adminPath("/scenes")} component={() => <AdminProtected minRole="manager"><AdminSceneEditor /></AdminProtected>} />
        <Route path={adminPath("/assets")} component={() => <AdminProtected minRole="manager"><AdminAssetsGallery /></AdminProtected>} />
        <Route path={adminPath("/audit")} component={() => <Redirect to={adminPath("/audit-logs")} replace />} />
        <Route path={adminPath("/audit-logs")} component={() => <AdminProtected minRole="president"><AdminAuditLogs /></AdminProtected>} />
        <Route path={adminPath("/developer-console")} component={() => <AdminProtected minRole="super_admin"><AdminDeveloperConsole /></AdminProtected>} />
        <Route path={adminPath("/tags")} component={() => <AdminProtected minRole="manager"><AdminTagManager /></AdminProtected>} />
        <Route path={adminPath("/approvals")} component={() => <AdminProtected minRole="president"><AdminUserApproval /></AdminProtected>} />
        <Route
          path={adminPath("/branches")}
          component={() => <AdminProtected minRole="president"><AdminBranchManager /></AdminProtected>}
        />
        <Route path={adminPath("/operations")} component={() => <AdminProtected minRole="manager"><AdminOperationsMonitor /></AdminProtected>} />
        <Route path={adminPath("/inbox")} component={() => <AdminProtected minRole="agent"><AdminInbox /></AdminProtected>} />
        <Route path={adminPath("/customers")} component={() => <AdminProtected minRole="agent"><AdminCustomers /></AdminProtected>} />
        <Route path={adminPath("/marketing-consents")} component={() => <AdminProtected minRole="manager"><AdminMarketingConsents /></AdminProtected>} />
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
        <Route path={adminPath("/visitors")} component={() => <AdminProtected minRole="manager"><AdminVisitorAnalytics /></AdminProtected>} />
        <Route path={adminPath("/reports")} component={() => <AdminProtected minRole="manager"><AdminReports /></AdminProtected>} />
        <Route path={adminPath("/pricing-rules")} component={() => <AdminProtected minRole="president"><AdminPricingRules /></AdminProtected>} />
        <Route path={adminPath("/legal")} component={() => <AdminProtected minRole="president"><AdminLegalDocs /></AdminProtected>} />
        <Route path={adminPath("/system")} component={() => <AdminProtected minRole="president"><AdminSystem /></AdminProtected>} />
        <Route path={"/privacy"} component={LegalPage} />
        <Route path={"/terms"} component={LegalPage} />
        <Route path={"/:lang/privacy"} component={LegalPage} />
        <Route path={"/:lang/terms"} component={LegalPage} />
        <Route path={"/promo"} component={Promo} />
        <Route path={"/:lang/promo"} component={Promo} />
        <Route path={"/p/:slug"} component={Promo} />
        <Route path={"/:lang/p/:slug"} component={Promo} />
        <Route path={"/:lang/r/:token"} component={Home} />
        <Route path={"/:lang/my-consultation/:token"} component={CustomerPortal} />
        <Route path={"/:lang/partner/p/:token"} component={PartnerPortal} />
        <Route path={"/:lang"} component={Home} />
        <Route path={"/404"} component={NotFound} />
        {/* Final fallback route */}
        <Route component={NotFound} />
      </Switch>
    </Suspense>
  );
}

// NOTE: About Theme
// - First choose a default theme according to your design style (dark or light bg), than change color palette in index.css
//   to keep consistent foreground/background color across components
// - If you want to make theme switchable, pass `switchable` ThemeProvider and use `useTheme` hook

import { useReferralAttribution } from "./hooks/useReferralAttribution";
import { FlagProvider } from "./contexts/FlagContext";

function App() {
  useReferralAttribution();
  const [location] = useLocation();

  useEffect(() => {
    if (!location.startsWith(ADMIN_BASE)) {
      track("page_view", maskTokenPath(location));
    }
  }, [location]);

  return (
    <ErrorBoundary>
      <ThemeProvider
        defaultTheme="light"
        switchable
      >
        <TooltipProvider>
          <Toaster />
          <FlagProvider><Router /></FlagProvider>
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;

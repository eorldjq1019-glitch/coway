import { lazy, Suspense } from "react";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";

const Home = lazy(() => import("./pages/Home"));
const CustomerPortal = lazy(() => import("./pages/CustomerPortal"));
const NotFound = lazy(() => import("./pages/NotFound"));
const AdminSceneEditor = lazy(() => import("./pages/AdminSceneEditor"));
const AdminDashboard = lazy(() => import("./pages/AdminDashboard"));
const AdminAuditLog = lazy(() => import("./pages/AdminAuditLog"));
const AdminTagManager = lazy(() => import("./pages/AdminTagManager"));
const AdminOperationsMonitor = lazy(() => import("./pages/AdminOperationsMonitor"));
const AdminEnterpriseCenter = lazy(() => import("./pages/AdminEnterpriseCenter"));
const AdminCustomers = lazy(() => import("./pages/AdminCustomers"));
const AdminGrowthStudio = lazy(() => import("./pages/AdminGrowthStudio"));
const AdminProductCatalog = lazy(() => import("./pages/AdminProductCatalog"));
const AdminUserApproval = lazy(() => import("./pages/AdminUserApproval"));
const AdminPartnerLeads = lazy(() => import("./pages/AdminPartnerLeads"));
const AdminReferralPerformance = lazy(() => import("./pages/AdminReferralPerformance"));
const AdminPartnerContent = lazy(() => import("./pages/AdminPartnerContent"));
const AdminPartnerFrontend = lazy(() => import("./pages/AdminPartnerFrontend"));
const AdminPartnerCampaigns = lazy(() => import("./pages/AdminPartnerCampaigns"));
const AdminPartnerMessages = lazy(() => import("./pages/AdminPartnerMessages"));
const AdminPartnerAnalytics = lazy(() => import("./pages/AdminPartnerAnalytics"));
const AdminPartnerSiteSettings = lazy(() => import("./pages/AdminPartnerSiteSettings"));
const AdminLoginPage = lazy(() => import("./pages/AdminAuth").then((m) => ({ default: m.AdminLoginPage })));
const AdminProtected = lazy(() => import("./pages/AdminAuth").then((m) => ({ default: m.AdminProtected })));

function PageLoading() {
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: "100vh", backgroundColor: "#f8f5f0" }}>
      <div style={{ width: "32px", height: "32px", border: "2px solid #8a644c", borderTopColor: "transparent", borderRadius: "50%", animation: "spin 0.8s linear infinite" }} />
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
        <Route path={"/my-consultation/:token"} component={CustomerPortal} />
        <Route path={"/admin/login"} component={AdminLoginPage} />
        <Route path={"/admin"} component={() => <AdminProtected minRole="agent"><AdminDashboard /></AdminProtected>} />
        <Route path={"/admin/products"} component={() => <AdminProtected minRole="manager"><AdminProductCatalog /></AdminProtected>} />
        <Route path={"/admin/scenes"} component={() => <AdminProtected minRole="manager"><AdminSceneEditor /></AdminProtected>} />
        <Route path={"/admin/assets"} component={() => <AdminProtected minRole="manager"><AdminDashboard /></AdminProtected>} />
        <Route path={"/admin/audit"} component={() => <AdminProtected minRole="president"><AdminAuditLog /></AdminProtected>} />
        <Route path={"/admin/tags"} component={() => <AdminProtected minRole="manager"><AdminTagManager /></AdminProtected>} />
        <Route path={"/admin/approvals"} component={() => <AdminProtected minRole="president"><AdminUserApproval /></AdminProtected>} />
        <Route path={"/admin/operations"} component={() => <AdminProtected minRole="manager"><AdminOperationsMonitor /></AdminProtected>} />
        <Route path={"/admin/enterprise"} component={() => <AdminProtected minRole="president"><AdminEnterpriseCenter /></AdminProtected>} />
        <Route path={"/admin/customers"} component={() => <AdminProtected minRole="agent"><AdminCustomers /></AdminProtected>} />
        <Route path={"/admin/growth"} component={() => <AdminProtected minRole="manager"><AdminGrowthStudio /></AdminProtected>} />
        <Route path={"/admin/partner-leads"} component={() => <AdminProtected minRole="agent"><AdminPartnerLeads /></AdminProtected>} />
        <Route path={"/admin/partner-referrals"} component={() => <AdminProtected minRole="agent"><AdminReferralPerformance /></AdminProtected>} />
        <Route path={"/admin/partner-content"} component={() => <AdminProtected minRole="manager"><AdminPartnerContent /></AdminProtected>} />
        <Route path={"/admin/partner-frontend"} component={() => <AdminProtected minRole="president"><AdminPartnerFrontend /></AdminProtected>} />
        <Route path={"/admin/partner-campaigns"} component={() => <AdminProtected minRole="manager"><AdminPartnerCampaigns /></AdminProtected>} />
        <Route path={"/admin/partner-messages"} component={() => <AdminProtected minRole="manager"><AdminPartnerMessages /></AdminProtected>} />
        <Route path={"/admin/partner-analytics"} component={() => <AdminProtected minRole="manager"><AdminPartnerAnalytics /></AdminProtected>} />
        <Route path={"/admin/partner-settings"} component={() => <AdminProtected minRole="president"><AdminPartnerSiteSettings /></AdminProtected>} />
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

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider
        defaultTheme="light"
        // switchable
      >
        <TooltipProvider>
          <Toaster />
          <Router />
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;

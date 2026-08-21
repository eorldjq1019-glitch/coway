import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import Home from "./pages/Home";
import AdminSceneEditor from "./pages/AdminSceneEditor";
import { AdminLoginPage, AdminProtected } from "./pages/AdminAuth";
import AdminDashboard from "./pages/AdminDashboard";
import AdminAuditLog from "./pages/AdminAuditLog";
import AdminTagManager from "./pages/AdminTagManager";
import AdminOperationsMonitor from "./pages/AdminOperationsMonitor";
import AdminEnterpriseCenter from "./pages/AdminEnterpriseCenter";
import AdminCustomers from "./pages/AdminCustomers";
import CustomerPortal from "./pages/CustomerPortal";
import AdminGrowthStudio from "./pages/AdminGrowthStudio";

/** Design reminder: the application enters through an editorial Korean home tour. */
function Router() {
  // make sure to consider if you need authentication for certain routes
  return (
    <Switch>
      <Route path={"/"} component={Home} />
      <Route path={"/r/:token"} component={Home} />
      <Route path={"/my-consultation/:token"} component={CustomerPortal} />
      <Route path={"/admin/login"} component={AdminLoginPage} />
      <Route path={"/admin"} component={AdminDashboard} />
      <Route path={"/admin/scenes"} component={() => <AdminProtected><AdminSceneEditor /></AdminProtected>} />
      <Route path={"/admin/assets"} component={AdminDashboard} />
      <Route path={"/admin/audit"} component={AdminAuditLog} />
      <Route path={"/admin/tags"} component={AdminTagManager} />
      <Route path={"/admin/operations"} component={() => <AdminProtected><AdminOperationsMonitor /></AdminProtected>} />
      <Route path={"/admin/enterprise"} component={() => <AdminProtected><AdminEnterpriseCenter /></AdminProtected>} />
      <Route path={"/admin/customers"} component={() => <AdminProtected><AdminCustomers /></AdminProtected>} />
      <Route path={"/admin/growth"} component={() => <AdminProtected><AdminGrowthStudio /></AdminProtected>} />
      <Route path={"/404"} component={NotFound} />
      {/* Final fallback route */}
      <Route component={NotFound} />
    </Switch>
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

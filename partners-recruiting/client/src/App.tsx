import { lazy, Suspense } from "react";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { LoadingSkeleton } from "./components/LoadingSkeleton";
import { ThemeProvider } from "./contexts/ThemeContext";

const NotFound = lazy(() => import("@/pages/NotFound"));
const Home = lazy(() => import("@/pages/Home"));
const Strength = lazy(() => import("@/pages/Strength"));
const Apply = lazy(() => import("@/pages/Apply"));
const ApplyComplete = lazy(() => import("@/pages/ApplyComplete"));
const PartnerTools = lazy(() => import("@/pages/PartnerTools"));
const CustomerPortal = lazy(() => import("@/pages/CustomerPortal"));
const CampaignLanding = lazy(() => import("@/pages/CampaignLanding"));
const LeadSurvey = lazy(() => import("@/pages/LeadSurvey"));
const PartnerHome = lazy(() => import("@/pages/partner/PartnerHome"));
const PartnerInbox = lazy(() => import("@/pages/partner/PartnerInbox"));
const PartnerDocs = lazy(() => import("@/pages/partner/PartnerDocs"));
const PartnerSettlement = lazy(() => import("@/pages/partner/PartnerSettlement"));

function RouteLoading() {
  return (
    <main className="route-loading" aria-live="polite">
      <LoadingSkeleton lines={4} />
      <span>페이지를 준비하고 있어요.</span>
    </main>
  );
}

function Router() {
  return (
    <>
      <a className="skip-link" href="#app-main">본문으로 바로가기</a>
      <div id="app-main" tabIndex={-1}>
        <Switch>
          <Route path="/" component={Home} />
          <Route path="/strength" component={Strength} />
          <Route path="/tools" component={PartnerTools} />
          <Route path="/customer" component={CustomerPortal} />
          <Route path="/campaign/:slug" component={CampaignLanding} />
          <Route path="/survey" component={LeadSurvey} />
          <Route path="/partner/p/:token" component={PartnerHome} />
          <Route path="/partner/p/:token/inbox" component={PartnerInbox} />
          <Route path="/partner/p/:token/docs" component={PartnerDocs} />
          <Route path="/partner/p/:token/settlement" component={PartnerSettlement} />
          <Route path="/apply" component={Apply} />
          <Route path="/apply/complete" component={ApplyComplete} />
          <Route path="/404" component={NotFound} />
          <Route component={NotFound} />
        </Switch>
      </div>
    </>
  );
}
export default function App() { return <ErrorBoundary><ThemeProvider defaultTheme="light"><TooltipProvider><Toaster /><Suspense fallback={<RouteLoading />}><Router /></Suspense></TooltipProvider></ThemeProvider></ErrorBoundary>; }

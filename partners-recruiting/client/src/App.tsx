import React, { lazy, Suspense, useEffect, useState } from "react";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Route, Switch, useLocation } from "wouter";
import { gaPageView } from "./lib/ga4";
import ErrorBoundary from "./components/ErrorBoundary";
import { LoadingSkeleton } from "./components/LoadingSkeleton";
import { ThemeProvider } from "./contexts/ThemeContext";
import { SiteHeader } from "./components/SiteHeader";
import { ConsultBar } from "./components/ConsultBar";
import { ReferralVerifier } from "./components/ReferralVerifier";
import MaintenanceScreen from "./components/MaintenanceScreen";

const NotFound = lazy(() => import("@/pages/NotFound"));
const Home = lazy(() => import("@/pages/Home"));
const V2Home = lazy(() => import("@/pages/V2Home"));
const V3Home = lazy(() => import("@/pages/V3Home"));
const Strength = lazy(() => import("@/pages/Strength"));
const Apply = lazy(() => import("@/pages/Apply"));
const ApplyComplete = lazy(() => import("@/pages/ApplyComplete"));
const PartnerTools = lazy(() => import("@/pages/PartnerTools"));
const CustomerPortal = lazy(() => import("@/pages/CustomerPortal"));
const CampaignLanding = lazy(() => import("@/pages/CampaignLanding"));
const LeadSurvey = lazy(() => import("@/pages/LeadSurvey"));
const LegalPage = lazy(() => import("@/pages/LegalPage"));

function RouteLoading() {
  return (
    <main className="route-loading" aria-live="polite">
      <LoadingSkeleton lines={4} />
      <span>페이지를 준비하고 있어요.</span>
    </main>
  );
}

function Router() {
  const [location] = useLocation();
  const isApply = location.startsWith("/apply");
  const isHome = location === "/" || location === "/v2" || location === "/v3";
  const isLegal = location === "/privacy" || location === "/terms";

  useEffect(() => {
    gaPageView(location);
  }, [location]);

  return (
    <>
      <a className="skip-link" href="#app-main">본문으로 바로가기</a>
      {!isApply && !isHome && !isLegal && <SiteHeader />}
      <div id="app-main" tabIndex={-1}>
        <Switch>
          <Route path="/" component={Home} />
          <Route path="/v2" component={V2Home} />
          <Route path="/v3" component={V3Home} />
          <Route path="/strength" component={Strength} />
          <Route path="/tools" component={PartnerTools} />
          <Route path="/customer" component={CustomerPortal} />
          <Route path="/campaign/:slug" component={CampaignLanding} />
          <Route path="/survey" component={LeadSurvey} />
          <Route path="/apply" component={Apply} />
          <Route path="/apply/complete" component={ApplyComplete} />
          <Route path="/privacy" component={LegalPage} />
          <Route path="/terms" component={LegalPage} />
          <Route path="/404" component={NotFound} />
          <Route component={NotFound} />
        </Switch>
      </div>
      {!isApply && !isHome && !isLegal && <ConsultBar />}
    </>
  );
}
export default function App() {
  const [isMaintenance, setIsMaintenance] = useState(false);

  useEffect(() => {
    fetch("/api/maintenance")
      .then((res) => {
        if (res.status === 503) {
          setIsMaintenance(true);
          return null;
        }
        return res.json();
      })
      .then((data) => {
        if (data?.active) {
          setIsMaintenance(true);
        }
      })
      .catch(() => {});

    const origFetch = window.fetch;
    window.fetch = async (...args) => {
      const res = await origFetch(...args);
      if (res.status === 503) {
        try {
          const clone = res.clone();
          const json = await clone.json();
          if (json?.error === "MAINTENANCE") {
            setIsMaintenance(true);
          }
        } catch {}
      }
      return res;
    };

    return () => {
      window.fetch = origFetch;
    };
  }, []);

  if (isMaintenance) {
    return (
      <ErrorBoundary>
        <ThemeProvider defaultTheme="light" switchable>
          <MaintenanceScreen />
        </ThemeProvider>
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="light" switchable>
        <TooltipProvider>
          <Toaster />
          <ReferralVerifier />
          <Suspense fallback={<RouteLoading />}>
            <Router />
          </Suspense>
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

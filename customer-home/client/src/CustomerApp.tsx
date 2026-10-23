import React, { Suspense, useEffect } from "react";
import { lazyWithReload as lazy } from "./lib/lazyWithReload";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Redirect, Route, Switch, useLocation } from "wouter";
import { track } from "./lib/track";
import { gaPageView } from "./lib/ga4";
import { maskTokenPath } from "../../shared/tokenPath";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import { useI18n } from "@/lib/i18n/useI18n";
import { useReferralAttribution } from "./hooks/useReferralAttribution";
import { FlagProvider } from "./contexts/FlagContext";
import { useFeatureFlags } from "./hooks/useFeatureFlags";
import MaintenanceScreen from "./components/MaintenanceScreen";
import { LEGACY_SHOWROOM_PATH } from "./store/legacyPath";
import { LANGUAGES } from "./lib/i18n/languages";
import "./components/home/HomeDialogs.css";
import "./components/home/common/LanguageSelector.css";
import "./components/home/ui/PrimaryCta.css";


const CustomerPortal = lazy(() => import("./pages/CustomerPortal"));
const PartnerPortal = lazy(() => import("./pages/PartnerPortal"));
const SharedPlanPage = lazy(() => import("./pages/SharedPlanPage"));
const Promo = lazy(() => import("./pages/Promo"));
const NotFound = lazy(() => import("./pages/NotFound"));
const LegalPage = lazy(() => import("./pages/LegalPage"));
const ConfirmIntake = lazy(() => import("./pages/ConfirmIntake"));

const StoreHome = lazy(() => import("./store/pages/StoreHome"));
const StoreCategory = lazy(() => import("./store/pages/StoreCategory"));
const StoreProduct = lazy(() => import("./store/pages/StoreProduct"));
const StoreBenefits = lazy(() => import("./store/pages/StoreBenefits"));
const StoreReviews = lazy(() => import("./store/pages/StoreReviews"));
const StoreSearch = lazy(() => import("./store/pages/StoreSearch"));
const StoreMemberLanding = lazy(() => import("./store/pages/StoreMemberLanding"));
const StoreGuide = lazy(() => import("./store/pages/StoreGuide"));
const StoreHomePreview = lazy(() => import("./store/pages/StoreHomePreview"));

function PageLoading() {
  const { t } = useI18n();
  return (
    <div className="flex h-screen w-screen items-center justify-center bg-[#f7f2ea] text-sm text-[#7a6452]">
      {t("common.loadingScreen")}
    </div>
  );
}

const VALID_LANG_CODES = new Set<string>(LANGUAGES.map((l) => l.code));

function StoreLangHome({ params }: { params: { lang?: string } }) {
  if (params?.lang && VALID_LANG_CODES.has(params.lang)) {
    return <StoreHome />;
  }
  return <NotFound />;
}

function Router() {
  const { isEmergency } = useFeatureFlags();
  if (isEmergency) {
    return <MaintenanceScreen />;
  }
  return (
    <Suspense fallback={<PageLoading />}>
      <Switch>
        <Route path={"/"} component={StoreHome} />
        <Route path={"/r/:token"}>{({ token }) => <Redirect to={"/plan/" + token} />}</Route>
        <Route path={"/plan/:token"} component={SharedPlanPage} />
        <Route path={"/confirm/:token"} component={ConfirmIntake} />
        <Route path={"/confirm"} component={ConfirmIntake} />
        <Route path={"/my-consultation/:token"} component={CustomerPortal} />
        <Route path={"/partner/p/:token"} component={PartnerPortal} />
        <Route path={"/privacy"} component={LegalPage} />
        <Route path={"/terms"} component={LegalPage} />
        <Route path={"/store"}>{() => <Redirect to="/" />}</Route>
        <Route path={"/c/:slug"} component={StoreCategory} />
        <Route path={"/product/:id"} component={StoreProduct} />
        <Route path={"/benefits/:tab"} component={StoreBenefits} />
        <Route path={"/benefits"} component={StoreBenefits} />
        <Route path={"/reviews"} component={StoreReviews} />
        <Route path={"/search"} component={StoreSearch} />
        <Route path={"/m/:code"} component={StoreMemberLanding} />
        <Route path={"/guide/:slug"} component={StoreGuide} />
        <Route path={"/guide"} component={StoreGuide} />
        <Route path={LEGACY_SHOWROOM_PATH}>{() => <Redirect to="/" />}</Route>
        <Route path={"/:lang/privacy"} component={LegalPage} />
        <Route path={"/:lang/terms"} component={LegalPage} />
        <Route path={"/promo"} component={Promo} />
        <Route path={"/:lang/promo"} component={Promo} />
        <Route path={"/p/:slug"} component={Promo} />
        <Route path={"/:lang/p/:slug"} component={Promo} />
        <Route path={"/:lang/r/:token"}>{({ token }) => <Redirect to={"/plan/" + token} />}</Route>
        <Route path={"/:lang/my-consultation/:token"} component={CustomerPortal} />
        <Route path={"/:lang/partner/p/:token"} component={PartnerPortal} />
        <Route path={"/home-preview"} component={StoreHomePreview} />
        <Route path={"/404"} component={NotFound} />
        {/* 언어 작업 전까지 새 홈(한국어). 검색 제외는 vercel.json */}
        <Route path={"/:lang"} component={StoreLangHome} />
        {/* Final fallback route */}
        <Route component={NotFound} />
      </Switch>
    </Suspense>
  );
}

function CustomerApp() {
  useReferralAttribution();
  const [location] = useLocation();

  useEffect(() => {
    track("page_view", maskTokenPath(location));
    gaPageView(location);
  }, [location]);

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

export default CustomerApp;

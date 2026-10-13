import React, { useState, useMemo } from "react";
import { useHomeProducts } from "@/hooks/useHomeProducts";
import { useFeatureFlags } from "@/hooks/useFeatureFlags";
import { ShowroomListMode } from "@/components/home/ShowroomListMode";
import { useHomePlan } from "@/hooks/useHomePlan";
import { useSharedPlan } from "@/hooks/useSharedPlan";
import { useHomeNavigation } from "@/hooks/useHomeNavigation";
import { useHomeDialogs } from "@/hooks/useHomeDialogs";
import { HousingSelectionScreen, HousingTypeId } from "@/components/home/1an/HousingSelectionScreen";
import { HybridShowroom1An } from "@/components/home/1an/HybridShowroom1An";
import { CatalogUnavailable } from "@/components/home/CatalogUnavailable";
import { Product, SummaryRoom } from "@/components/home/types";
import { ReferralBanner } from "@/components/home/ReferralBanner";
import { SpecialCodeEntry } from "@/components/home/SpecialCodeEntry";
import { ProductJsonLd } from "@/components/home/ProductJsonLd";
import { QuizEntryCard } from "@/components/home/QuizEntryCard";
import { ResumeCard } from "@/components/home/ResumeCard";
import { handleSpecialCodeSearch } from "@/lib/specialChannel";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { useI18n } from "@/lib/i18n/useI18n";
import { SiteFooter } from "@/components/home/SiteFooter";
import { useShowroomSnapEffect } from "@/lib/snapResistance";
import "./HomeUx.css";

const HomeDialogHub = React.lazy(() => import("@/components/home/HomeDialogHub").then((m) => ({ default: m.HomeDialogHub })));
const HomeQuiz = React.lazy(() => import("@/components/home/HomeQuiz").then((m) => ({ default: m.HomeQuiz })));
const ProductCompareSheet = React.lazy(() => import("@/components/home/ProductCompareSheet").then((m) => ({ default: m.ProductCompareSheet })));
const ShowroomTourMode = React.lazy(() => import("@/components/home/1an/ShowroomTourMode").then((m) => ({ default: m.ShowroomTourMode })));

export default function Home() {
  const { t } = useI18n();
  const [selectedHousingType, setSelectedHousingType] = useState<HousingTypeId | null>(null);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isCompareOpen, setIsCompareOpen] = useState(false);
  const [isQuizOpen, setIsQuizOpen] = useState(false);
  const [isTourOpen, setIsTourOpen] = useState(false);

  const utils = trpc.useUtils();
  const publicConfigs = trpc.systemConfigs.public.useQuery(undefined, { staleTime: 300_000 });
  const { products, status, refetch } = useHomeProducts();
  const { isEnabled: isFlagOn, isLoading: flagsLoading } = useFeatureFlags();

  React.useEffect(() => {
    if (typeof window !== "undefined") {
      handleSpecialCodeSearch(
        window.location.search,
        async (code) => {
          return await utils.client.pricingRules.validateSpecialCode.query({ code });
        },
        {
          onValid: (info) => {
            toast.success(t("home.specialCode.applied", { label: info.label }) || `${info.label} 특판이 적용되었습니다.`);
          },
          onInvalid: () => {
            toast.error(t("home.specialCode.invalid") || "유효하지 않거나 기간이 만료된 특판 코드입니다.");
          },
          onError: () => {
            toast.error(t("home.specialCode.error") || "특판 코드를 확인하지 못했습니다. 잠시 후 다시 시도해 주세요.");
          },
        }
      );
    }
  }, []);
  const { token, sharedPlan } = useSharedPlan();
  // 3번째 인자 false -> 모바일 1안 쇼룸에서는 옛날 로컬스토리지 팝업 완전 차단
  const plan = useHomePlan(products, token, false, sharedPlan);
  const nav = useHomeNavigation();

  const dlg = useHomeDialogs({
    products,
    selectedProducts: plan.selectedProducts,
    selectedIds: plan.selectedIds,
    totalMonthlyFee: plan.totalMonthlyFee,
    formattedTotalMonthlyFee: plan.formattedTotalMonthlyFee,
    term: plan.term,
    budget: plan.budget,
    sharedToken: token,
    onSetSelectedIds: plan.setSelectedIds,
    onSetTerm: plan.setTerm,
    onSetBudget: plan.setBudget,
    analyticsSessionId: "hybrid-1an-session",
  });

  const summaryTabs = useMemo(
    () => (["all", "living", "kitchen", "bathroom", "bedroom"] as SummaryRoom[]),
    []
  );

  const summaryProducts = useMemo(
    () => plan.selectedProducts.filter((p) => dlg.summaryRoom === "all" || p.room === dlg.summaryRoom),
    [plan.selectedProducts, dlg.summaryRoom]
  );

  const bookingDateLabel =
    dlg.bookingDate?.toLocaleDateString("ko-KR", { month: "long", day: "numeric", weekday: "short" }) ??
    "날짜 선택";

  const handleToggleProduct = (product: Product) => {
    plan.toggleProduct(product);
  };

  const hasAnyDialogOpen = dlg.shareOpen || dlg.bookingOpen || dlg.bookingManageOpen || dlg.bookingCancelConfirmOpen || dlg.mobileGuideOpen || dlg.roomSheetOpen || dlg.consultOpen || dlg.recommendedPlanOpen || dlg.expiredShareOpen;
  const isSheetOpen = Boolean(isCartOpen || isCompareOpen || isQuizOpen || isTourOpen || hasAnyDialogOpen);
  const { snapContainerRef, footerRef, scrollToFooter } = useShowroomSnapEffect(isSheetOpen);

  const dialogHub = hasAnyDialogOpen ? (<React.Suspense fallback={null}><HomeDialogHub dlg={dlg} plan={plan} nav={nav} products={products} summaryTabs={summaryTabs} summaryProducts={summaryProducts} bookingDateLabel={bookingDateLabel} onBackToCart={() => { dlg.setBookingOpen(false); setIsCartOpen(true); }} /></React.Suspense>) : null;

  if (!flagsLoading && !isFlagOn("showroom_3d")) return (
    <>
      <ReferralBanner />
      <ShowroomListMode products={products} status={status} onRetry={() => refetch()} selectedIds={plan.selectedIds} onToggleProduct={handleToggleProduct} onConsult={() => dlg.setConsultOpen(true)} />
      {dialogHub}
      <SiteFooter configs={publicConfigs.data} />
    </>
  );

  // 1단계: 주거 형태 3종 선택 진입
  if (!selectedHousingType) {
    return (
      <>
        <ReferralBanner />
        <ResumeCard
          onResume={(st) => {
            setSelectedHousingType(st.housingId as any);
            if (st.cartProductIds?.length) plan.setSelectedIds(st.cartProductIds);
          }}
          onReset={() => plan.setSelectedIds([])}
        />
        <QuizEntryCard onStartQuiz={() => setIsQuizOpen(true)} />
        {isQuizOpen && (
          <React.Suspense fallback={null}>
            <HomeQuiz open={isQuizOpen} onClose={() => setIsQuizOpen(false)} onComplete={(res) => { setIsQuizOpen(false); setSelectedHousingType(res.housingId as any); plan.setSelectedIds(res.recommendedProductIds); }} />
          </React.Suspense>
        )}
        {status === "error" && <CatalogUnavailable onRetry={() => refetch()} />}
        <HousingSelectionScreen onSelect={(typeId) => setSelectedHousingType(typeId)} selectedId="apt84" />
        <SiteFooter configs={publicConfigs.data} />
      </>
    );
  }

  // 2단계 & 3단계: 1안 하이브리드 쇼룸 (3D 도면 ↔ 센터 쇼룸)
  return (
    <div className="showroom-snap-container" ref={snapContainerRef}>
      <main className="home-tour hybrid-1an-tour">
        <ProductJsonLd products={products} />
        <ReferralBanner />
        {status === "error" && <CatalogUnavailable onRetry={() => refetch()} />}
        <HybridShowroom1An
          housingTypeId={selectedHousingType}
          onChangeHousingType={() => setSelectedHousingType(null)}
          products={products}
          selectedProducts={plan.selectedProducts}
          selectedIds={plan.selectedIds}
          onToggleProduct={handleToggleProduct}
          term={plan.term}
          onSelectTerm={plan.setTerm}
          onRemoveProduct={(id) => plan.setSelectedIds(plan.selectedIds.filter((i) => i !== id))}
          onClearPlan={() => plan.setSelectedIds([])}
          isCartOpen={isCartOpen}
          onOpenCart={() => setIsCartOpen(true)}
          onCloseCart={() => setIsCartOpen(false)}
          onProceedToBooking={() => {
            setIsCartOpen(false);
            dlg.setBookingPurpose("initial");
            dlg.setBookingOpen(true);
          }}
          onOpenShareDialog={() => dlg.setShareOpen(true)}
          onScrollToFooter={scrollToFooter}
        />

        <div className="flex justify-center py-3">
          <SpecialCodeEntry />
        </div>

        {isCompareOpen && (
          <React.Suspense fallback={null}>
            <ProductCompareSheet open={isCompareOpen} onClose={() => setIsCompareOpen(false)} onAddToCart={handleToggleProduct} />
          </React.Suspense>
        )}

        {isTourOpen && (
          <React.Suspense fallback={null}>
            <ShowroomTourMode open={isTourOpen} onClose={() => setIsTourOpen(false)} currentSceneId={dlg.summaryRoom === "all" ? "living" : dlg.summaryRoom} onChangeScene={(scene) => dlg.setSummaryRoom(scene as any)} products={products} onStartWithHousing={() => setIsTourOpen(false)} />
          </React.Suspense>
        )}

        {/* 4단계: 상시 연결 다이얼로그 허브 */}
        {dialogHub}
      </main>

      <section className="showroom-snap-footer" ref={footerRef}>
        <SiteFooter configs={publicConfigs.data} />
      </section>
    </div>
  );
}

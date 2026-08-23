import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, MapPin, LayoutGrid } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { useRoute } from "wouter";
import { Product, SummaryRoom, budgetRanges, getRentalFee, scenes } from "@/components/home/types";
import { useHomeProducts } from "@/hooks/useHomeProducts";
import { useWishlist } from "@/hooks/useWishlist";
import { useHomePlan } from "@/hooks/useHomePlan";
import { useHomeNavigation } from "@/hooks/useHomeNavigation";
import { useHomeDialogs } from "@/hooks/useHomeDialogs";
import { ProductDetailPanel } from "@/components/home/ProductDetailPanel";
import { RoomSheet } from "@/components/home/RoomSheet";
import { PlannerBar } from "@/components/home/PlannerBar";
import { HomeTourStage } from "@/components/home/HomeTourStage";
import { HomeMinimap } from "@/components/home/HomeMinimap";
import { TextSizeControl } from "@/components/home/TextSizeControl";
import { AllProductsDialog } from "@/components/home/AllProductsDialog";
import { HomeDialogHub } from "@/components/home/HomeDialogHub";
import "./HomeUx.css";
import "./MarkerCropAlignment.css";

export default function Home() {
  const [, sharedRouteParams] = useRoute("/r/:token");
  const sharedToken = sharedRouteParams?.token;
  const isAdminPreview = new URLSearchParams(window.location.search).get("adminPreview") === "1";

  const { products } = useHomeProducts(isAdminPreview);
  const { wishlistIds, toggleWishlist } = useWishlist();
  const plan = useHomePlan(products, sharedToken);
  const nav = useHomeNavigation();

  const analyticsSessionId = useMemo(() => {
    try {
      const key = "rental-home-analytics-session";
      const existing = window.sessionStorage.getItem(key);
      if (existing) return existing;
      const created = crypto.randomUUID();
      window.sessionStorage.setItem(key, created);
      return created;
    } catch { return "anonymous-session"; }
  }, []);

  const dlg = useHomeDialogs({
    products,
    selectedProducts: plan.selectedProducts,
    selectedIds: plan.selectedIds,
    totalMonthlyFee: plan.totalMonthlyFee,
    formattedTotalMonthlyFee: plan.formattedTotalMonthlyFee,
    term: plan.term,
    budget: plan.budget,
    sharedToken,
    onSetSelectedIds: plan.setSelectedIds,
    onSetTerm: plan.setTerm,
    onSetBudget: plan.setBudget,
    analyticsSessionId,
  });

  const [focusProductId, setFocusProductId] = useState<string | null>(null);
  const [allProductsOpen, setAllProductsOpen] = useState(false);
  const [compareSort, setCompareSort] = useState<"default" | "price-asc" | "price-desc" | "power-asc" | "power-desc">("default");
  const [badgeFilter, setBadgeFilter] = useState<"all" | "추천" | "베스트">("all");
  const [showExteriorHints, setShowExteriorHints] = useState(false);
  const [panelOffset, setPanelOffset] = useState({ x: 0, y: 0 });
  const [panelScale, setPanelScale] = useState(1);
  const [panelSize, setPanelSize] = useState({ width: 312, height: 0 });
  const [isPanelDragging, setIsPanelDragging] = useState(false);
  const panelInteractionRef = useRef<{ mode: "drag" | "resize"; startX: number; startY: number; originX: number; originY: number; originWidth: number; originHeight: number; bounds?: { left: number; right: number; top: number; bottom: number } } | null>(null);

  const beginPanelDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || (event.target instanceof HTMLElement && event.target.closest("button"))) return;
    const panel = event.currentTarget.closest(".rental-panel");
    const bounds = panel instanceof HTMLElement ? panel.getBoundingClientRect() : undefined;
    panelInteractionRef.current = { mode: "drag", startX: event.clientX, startY: event.clientY, originX: panelOffset.x, originY: panelOffset.y, originWidth: panelSize.width, originHeight: panelSize.height, bounds: bounds ? { left: bounds.left, right: bounds.right, top: bounds.top, bottom: bounds.bottom } : undefined };
    setIsPanelDragging(true);
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const beginPanelResize = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    const currentHeight = panelSize.height || Math.max(420, window.innerHeight - 192);
    panelInteractionRef.current = { mode: "resize", startX: event.clientX, startY: event.clientY, originX: panelOffset.x, originY: panelOffset.y, originWidth: panelSize.width, originHeight: currentHeight };
    setIsPanelDragging(true);
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const updatePanelDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    const interaction = panelInteractionRef.current;
    if (!interaction) return;
    if (interaction.mode === "resize") {
      const maxWidth = Math.max(320, Math.min(560, window.innerWidth - 24));
      const maxHeight = Math.max(500, Math.min(820, window.innerHeight - 92));
      setPanelSize({
        width: Math.max(260, Math.min(maxWidth, interaction.originWidth + event.clientX - interaction.startX)),
        height: Math.max(390, Math.min(maxHeight, interaction.originHeight + event.clientY - interaction.startY)),
      });
      return;
    }
    const bounds = interaction.bounds;
    const rawDeltaX = event.clientX - interaction.startX;
    const rawDeltaY = event.clientY - interaction.startY;
    const keepVisible = window.innerWidth < 700 ? 16 : 24;
    const deltaX = bounds ? Math.max(keepVisible - bounds.left, Math.min(window.innerWidth - keepVisible - bounds.right, rawDeltaX)) : rawDeltaX;
    const deltaY = bounds ? Math.max(keepVisible - bounds.top, Math.min(window.innerHeight - keepVisible - bounds.bottom, rawDeltaY)) : rawDeltaY;
    setPanelOffset({ x: interaction.originX + deltaX, y: interaction.originY + deltaY });
  };

  const endPanelDrag = () => { panelInteractionRef.current = null; setIsPanelDragging(false); };

  const resetPanelLayout = () => {
    setPanelOffset({ x: 0, y: 0 });
    setPanelSize({ width: 312, height: 0 });
    setPanelScale(1);
  };

  const sharedPlanQuery = trpc.sharePlan.resolve.useQuery({ token: sharedToken ?? "" }, { enabled: Boolean(sharedToken), retry: false });
  const recordMarkerClick = trpc.analytics.markerClick.useMutation();

  useEffect(() => {
    if (!sharedPlanQuery.data) return;
    plan.setSelectedIds(sharedPlanQuery.data.productIds.filter((id) => products.some((p) => p.id === id)));
    plan.setTerm(sharedPlanQuery.data.term);
    plan.setBudget(sharedPlanQuery.data.budget);
    dlg.setShortLinkExpiry(new Date(sharedPlanQuery.data.expiresAt));
    dlg.setRecommendedPlanOpen(true);
  }, [sharedPlanQuery.data]);

  useEffect(() => {
    if (sharedToken && sharedPlanQuery.isFetched && !sharedPlanQuery.data) dlg.setExpiredShareOpen(true);
  }, [sharedToken, sharedPlanQuery.data, sharedPlanQuery.isFetched]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && /^(input|textarea|select)$/i.test(target.tagName)) return;
      if (target?.isContentEditable) return;
      if (e.key === "ArrowLeft") { e.preventDefault(); nav.moveSpatially("left"); }
      else if (e.key === "ArrowRight") { e.preventDefault(); nav.moveSpatially("right"); }
      else if (e.key === "ArrowUp") { e.preventDefault(); nav.moveSpatially("up"); }
      else if (e.key === "ArrowDown") { e.preventDefault(); nav.moveSpatially("down"); }
      else if (e.key === "Home") { e.preventDefault(); nav.changeScene(0, "fade", "up"); }
      else if (e.key === "Escape") {
        if (focusProductId) setFocusProductId(null);
        else if (dlg.roomSheetOpen) dlg.setRoomSheetOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [nav.moveSpatially, nav.changeScene, focusProductId, dlg.roomSheetOpen]);

  const wheelCooldownRef = useRef(false);
  useEffect(() => {
    const onWheel = (e: WheelEvent) => {
      if (focusProductId || dlg.roomSheetOpen) return;
      if (e.target instanceof Element && e.target.closest(".rental-panel, .room-sheet, button")) return;
      if (wheelCooldownRef.current) return;
      const absX = Math.abs(e.deltaX);
      const absY = Math.abs(e.deltaY);
      if (Math.max(absX, absY) < 24) return;
      wheelCooldownRef.current = true;
      window.setTimeout(() => { wheelCooldownRef.current = false; }, 650);
      if (absX >= absY) nav.moveSpatially(e.deltaX > 0 ? "right" : "left");
      else nav.moveSpatially(e.deltaY > 0 ? "down" : "up");
    };
    window.addEventListener("wheel", onWheel, { passive: true });
    return () => window.removeEventListener("wheel", onWheel);
  }, [nav.moveSpatially, focusProductId, dlg.roomSheetOpen]);

  const roomProducts = products.filter((p) => p.room === nav.currentScene.id);
  const summaryTabs = useMemo(() => (["all", "living", "kitchen", "bathroom", "bedroom"] as SummaryRoom[]).filter((r) => r === "all" || plan.selectedProducts.some((p) => p.room === r)), [plan.selectedProducts]);
  const summaryProducts = useMemo(() => plan.selectedProducts.filter((p) => dlg.summaryRoom === "all" || p.room === dlg.summaryRoom), [plan.selectedProducts, dlg.summaryRoom]);
  const bookingDateLabel = dlg.bookingDate?.toLocaleDateString("ko-KR", { month: "long", day: "numeric", weekday: "short" }) ?? "날짜 선택";
  const focusedProduct = useMemo(() => products.find((p) => p.id === focusProductId) ?? null, [products, focusProductId]);

  const correctPanelPosition = useCallback(() => {
    if (!focusedProduct || isPanelDragging) return;
    setPanelSize((current) => {
      if (!current.width && !current.height) return current;
      const maxWidth = Math.max(260, Math.min(560, window.innerWidth - 24));
      const maxHeight = Math.max(390, Math.min(820, window.innerHeight - 92));
      const width = current.width ? Math.min(current.width, maxWidth) : current.width;
      const height = current.height ? Math.min(current.height, maxHeight) : current.height;
      return width === current.width && height === current.height ? current : { width, height };
    });
    const panel = document.querySelector(".rental-panel");
    if (!(panel instanceof HTMLElement)) return;
    const margin = window.innerWidth < 700 ? 12 : 20;
    const rect = panel.getBoundingClientRect();
    const correctionX = Math.max(margin - rect.left, Math.min(window.innerWidth - margin - rect.right, 0));
    const correctionY = Math.max(margin - rect.top, Math.min(window.innerHeight - margin - rect.bottom, 0));
    if (correctionX || correctionY) setPanelOffset((current) => ({ x: current.x + correctionX, y: current.y + correctionY }));
  }, [focusedProduct, isPanelDragging]);

  useEffect(() => {
    const frame = window.requestAnimationFrame(correctPanelPosition);
    return () => window.cancelAnimationFrame(frame);
  }, [correctPanelPosition, panelScale, panelSize.height, panelSize.width]);

  useEffect(() => {
    window.addEventListener("resize", correctPanelPosition);
    return () => window.removeEventListener("resize", correctPanelPosition);
  }, [correctPanelPosition]);
  const comparableProducts = useMemo(() => focusedProduct ? products.filter((p) => p.category === focusedProduct.category) : [], [focusedProduct, products]);

  const budgetFilteredComparableProducts = useMemo(() => {
    const [min, max] = budgetRanges[plan.budget] ?? [0, Number.POSITIVE_INFINITY];
    const filtered = comparableProducts.filter((p) => {
      const fee = getRentalFee(p, plan.term);
      return fee >= min && fee <= max;
    });
    return filtered.length > 0 ? filtered : comparableProducts;
  }, [comparableProducts, plan.budget, plan.term]);

  const sortedComparableProducts = useMemo(() => {
    const powerValue = (p: Product) => p.powerValue ?? (Number.parseFloat(p.powerConsumption?.replace(/,/g, ".") ?? "") || Number.POSITIVE_INFINITY);
    return budgetFilteredComparableProducts.filter((p) => badgeFilter === "all" || p.badge === badgeFilter).sort((a, b) => {
      if (compareSort === "price-asc") return (a.rentalPlans?.[plan.term] ?? a.monthlyFee) - (b.rentalPlans?.[plan.term] ?? b.monthlyFee);
      if (compareSort === "price-desc") return (b.rentalPlans?.[plan.term] ?? b.monthlyFee) - (a.rentalPlans?.[plan.term] ?? a.monthlyFee);
      if (compareSort === "power-asc") return powerValue(a) - powerValue(b);
      if (compareSort === "power-desc") return powerValue(b) - powerValue(a);
      return 0;
    });
  }, [budgetFilteredComparableProducts, compareSort, plan.term, badgeFilter]);

  const toggleProduct = (product: Product) => {
    plan.toggleProduct(product);
    setFocusProductId(product.id);
    recordMarkerClick.mutate({ productId: product.id, sceneId: nav.currentScene.id, sessionId: analyticsSessionId });
  };

  const openProduct = (product: Product) => {
    setFocusProductId(product.id);
    recordMarkerClick.mutate({ productId: product.id, sceneId: nav.currentScene.id, sessionId: analyticsSessionId });
  };

  return (
    <main className={`home-tour scene-is-${nav.currentScene.id}`}>
      <div className="paper-noise" aria-hidden="true" />
      <header className="tour-header">
        {isAdminPreview && <span className="admin-preview-chip"><span /> 관리자 초안 미리보기</span>}
        <button className="brand-lockup" onClick={() => nav.changeScene(0, "fade", "up")} aria-label="처음으로 이동">
          <img src="/manus-storage/rental-guide-logo.webp" alt="우리집 렌탈 가이드" className="brand-mark" />
          <span><strong>우리집</strong><em>RENTAL GUIDE</em></span>
        </button>
        <div className="header-actions">
          <span className="visit-label"><MapPin size={14} /> TOUR {nav.currentScene.number} / {String(scenes.length).padStart(2, "0")} · {nav.currentScene.label}</span>
          <HomeMinimap
            scenes={scenes}
            currentSceneId={nav.currentScene.id}
            visitedSceneIds={nav.visitedSceneIds}
            roomSelectionCounts={plan.roomSelectionCounts}
            onSelectScene={(index) => nav.changeScene(index, "fade", index >= nav.sceneIndex ? "down" : "up")}
          />
          <TextSizeControl />
          <button type="button" className="all-products-trigger" onClick={() => setAllProductsOpen(true)} aria-label="전체 제품 보기">
            <LayoutGrid size={15} />
          </button>
          <button className="help-button" onClick={() => nav.currentScene.id === "exterior" ? setShowExteriorHints((s) => !s) : nav.moveRoom("living")} aria-label="이동"><ArrowRight size={18} /></button>
        </div>
      </header>

      <div className="scene-meter" aria-label="공간 탐색 진행도">
        <span>{nav.currentScene.number}</span>
        <div><i style={{ width: nav.progress }} /></div>
        <span>03</span>
      </div>

      <HomeTourStage
        currentScene={nav.currentScene}
        roomProducts={roomProducts}
        selectedIds={plan.selectedIds}
        focusProductId={focusProductId}
        term={plan.term}
        scenePan={nav.scenePan}
        scenePanLimits={nav.scenePanLimits}
        sceneImageReady={nav.sceneImageReady}
        isScenePanning={nav.isScenePanning}
        markerFrame={nav.markerFrame}
        isMobileViewport={nav.isMobileViewport}
        sceneMotion={nav.sceneMotion}
        nextConnection={nav.nextConnection}
        showExteriorHints={showExteriorHints}
        onBeginScenePan={(e) => { if (e.button === 0 && !(e.target as HTMLElement).closest("button")) { nav.scenePanRef.current = { startX: e.clientX, startY: e.clientY, originX: nav.scenePan.x, originY: nav.scenePan.y, lastX: e.clientX, lastY: e.clientY }; nav.setIsScenePanning(true); e.currentTarget.setPointerCapture(e.pointerId); } }}
        onUpdateScenePan={(e) => { const ref = nav.scenePanRef.current; if (ref) { ref.lastX = e.clientX; ref.lastY = e.clientY; nav.setScenePan({ x: Math.max(-nav.scenePanLimits.x, Math.min(nav.scenePanLimits.x, ref.originX + e.clientX - ref.startX)), y: Math.max(-nav.scenePanLimits.y, Math.min(nav.scenePanLimits.y, ref.originY + e.clientY - ref.startY)) }); } }}
        onEndScenePan={() => {
          const ref = nav.scenePanRef.current;
          nav.scenePanRef.current = null;
          nav.setIsScenePanning(false);
          if (!ref) return;
          const dx = ref.lastX - ref.startX;
          const dy = ref.lastY - ref.startY;
          const SWIPE_THRESHOLD = nav.isMobileViewport ? 120 : 70;
          const OVERSHOOT_THRESHOLD = nav.isMobileViewport ? 64 : 40;
          const limits = nav.scenePanLimits;
          const rawX = ref.originX + dx;
          const rawY = ref.originY + dy;

          if (Math.abs(dx) >= Math.abs(dy)) {
            if (limits.x <= 0) {
              if (Math.abs(dx) >= SWIPE_THRESHOLD) nav.moveSpatially(dx < 0 ? "right" : "left");
            } else {
              if (dx < 0 && rawX <= -limits.x - OVERSHOOT_THRESHOLD && Math.abs(nav.scenePan.x) >= limits.x - 2) {
                nav.moveSpatially("right");
              } else if (dx > 0 && rawX >= limits.x + OVERSHOOT_THRESHOLD && Math.abs(nav.scenePan.x) >= limits.x - 2) {
                nav.moveSpatially("left");
              }
            }
          } else {
            if (limits.y <= 0) {
              if (Math.abs(dy) >= SWIPE_THRESHOLD) nav.moveSpatially(dy < 0 ? "down" : "up");
            } else {
              if (dy < 0 && rawY <= -limits.y - OVERSHOOT_THRESHOLD && Math.abs(nav.scenePan.y) >= limits.y - 2) {
                nav.moveSpatially("down");
              } else if (dy > 0 && rawY >= limits.y + OVERSHOOT_THRESHOLD && Math.abs(nav.scenePan.y) >= limits.y - 2) {
                nav.moveSpatially("up");
              }
            }
          }
        }}
        onOpenProduct={openProduct}
        onFocusProduct={setFocusProductId}
        onMoveRoom={nav.moveRoom}
        onMoveSpatially={nav.moveSpatially}
        onOpenRoomSheet={() => dlg.setRoomSheetOpen(true)}
      />

      <ProductDetailPanel
        focusedProduct={focusedProduct}
        isWishlisted={focusedProduct ? wishlistIds.includes(focusedProduct.id) : false}
        onToggleWishlist={() => focusedProduct && toggleWishlist(focusedProduct.id)}
        selectedIds={plan.selectedIds}
        term={plan.term}
        budget={plan.budget}
        onTermChange={plan.setTerm}
        onBudgetChange={plan.setBudget}
        products={products}
        onSelectCompareProduct={setFocusProductId}
        badgeFilter={badgeFilter}
        onBadgeFilterChange={setBadgeFilter}
        compareSort={compareSort}
        onCompareSortChange={setCompareSort}
        sortedComparableProducts={sortedComparableProducts}
        panelOffset={panelOffset}
        panelScale={panelScale}
        panelSize={panelSize}
        isPanelDragging={isPanelDragging}
        onBeginPanelDrag={beginPanelDrag}
        onUpdatePanelDrag={updatePanelDrag}
        onEndPanelDrag={endPanelDrag}
        onBeginPanelResize={beginPanelResize}
        onZoomOut={() => setPanelScale((value) => Math.max(.88, Number((value - .06).toFixed(2))))}
        onZoomIn={() => setPanelScale((value) => Math.min(1.16, Number((value + .06).toFixed(2))))}
        onResetPanel={resetPanelLayout}
        onToggleProduct={toggleProduct}
        onClosePanel={() => setFocusProductId(null)}
      />

      <PlannerBar
        selectedProductCount={plan.selectedProductCount}
        selectedProducts={plan.selectedProducts}
        formattedTotalMonthlyFee={plan.formattedTotalMonthlyFee}
        onOpenSummary={() => dlg.setSummaryOpen(true)}
        planNotice={plan.planNotice}
      />

      <RoomSheet
        open={dlg.roomSheetOpen}
        onOpenChange={dlg.setRoomSheetOpen}
        currentScene={nav.currentScene}
        roomProducts={roomProducts}
        selectedIds={plan.selectedIds}
        onToggleProduct={toggleProduct}
      />

      <HomeDialogHub
        dlg={dlg}
        plan={plan}
        nav={nav}
        products={products}
        summaryTabs={summaryTabs}
        summaryProducts={summaryProducts}
        bookingDateLabel={bookingDateLabel}
      />
      <AllProductsDialog
        open={allProductsOpen}
        onOpenChange={setAllProductsOpen}
        products={products}
        wishlistIds={wishlistIds}
        onToggleWishlist={toggleWishlist}
        onSelectProduct={(product) => {
          setAllProductsOpen(false);
          const sceneIdx = scenes.findIndex((s) => s.id === product.room);
          if (sceneIdx >= 0) nav.changeScene(sceneIdx, "fade", sceneIdx >= nav.sceneIndex ? "down" : "up");
          setFocusProductId(product.id);
        }}
      />
    </main>
  );
}

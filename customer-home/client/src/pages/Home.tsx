import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, MapPin } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { useRoute } from "wouter";
import { Product, SummaryRoom, scenes } from "@/components/home/types";
import { useHomeProducts } from "@/hooks/useHomeProducts";
import { useHomePlan } from "@/hooks/useHomePlan";
import { useHomeNavigation } from "@/hooks/useHomeNavigation";
import { useHomeDialogs } from "@/hooks/useHomeDialogs";
import { ProductDetailPanel } from "@/components/home/ProductDetailPanel";
import { RoomSheet } from "@/components/home/RoomSheet";
import { PlannerBar } from "@/components/home/PlannerBar";
import { HomeTourStage } from "@/components/home/HomeTourStage";
import { HomeDialogHub } from "@/components/home/HomeDialogHub";
import "./HomeUx.css";
import "./MarkerCropAlignment.css";

export default function Home() {
  const [, sharedRouteParams] = useRoute("/r/:token");
  const sharedToken = sharedRouteParams?.token;
  const isAdminPreview = new URLSearchParams(window.location.search).get("adminPreview") === "1";

  const { products } = useHomeProducts();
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
  const [compareSort, setCompareSort] = useState<"default" | "price-asc" | "price-desc" | "power-asc" | "power-desc">("default");
  const [badgeFilter, setBadgeFilter] = useState<"all" | "추천" | "베스트">("all");
  const [showExteriorHints, setShowExteriorHints] = useState(false);
  const [panelOffset, setPanelOffset] = useState({ x: 0, y: 0 });
  const [panelScale] = useState(1);
  const [panelSize] = useState({ width: 312, height: 0 });
  const [isPanelDragging, setIsPanelDragging] = useState(false);
  const panelInteractionRef = useRef<{ mode: "drag" | "resize"; startX: number; startY: number; originX: number; originY: number; originWidth: number; originHeight: number } | null>(null);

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
  const comparableProducts = useMemo(() => focusedProduct ? products.filter((p) => p.category === focusedProduct.category) : [], [focusedProduct, products]);

  const sortedComparableProducts = useMemo(() => {
    const powerValue = (p: Product) => p.powerValue ?? (Number.parseFloat(p.powerConsumption?.replace(/,/g, ".") ?? "") || Number.POSITIVE_INFINITY);
    return comparableProducts.filter((p) => badgeFilter === "all" || p.badge === badgeFilter).sort((a, b) => {
      if (compareSort === "price-asc") return (a.rentalPlans?.[plan.term] ?? a.monthlyFee) - (b.rentalPlans?.[plan.term] ?? b.monthlyFee);
      if (compareSort === "price-desc") return (b.rentalPlans?.[plan.term] ?? b.monthlyFee) - (a.rentalPlans?.[plan.term] ?? a.monthlyFee);
      if (compareSort === "power-asc") return powerValue(a) - powerValue(b);
      if (compareSort === "power-desc") return powerValue(b) - powerValue(a);
      return 0;
    });
  }, [comparableProducts, compareSort, plan.term, badgeFilter]);

  const toggleProduct = (product: Product) => {
    plan.toggleProduct(product);
    setFocusProductId(product.id);
    recordMarkerClick.mutate({ productId: product.id, sceneId: nav.currentScene.id, sessionId: analyticsSessionId });
  };

  return (
    <main className={`home-tour scene-is-${nav.currentScene.id}`}>
      <div className="paper-noise" aria-hidden="true" />
      <header className="tour-header">
        {isAdminPreview && <span className="admin-preview-chip"><span /> 관리자 초안 미리보기</span>}
        <button className="brand-lockup" onClick={() => nav.changeScene(0, "fade", "up")} aria-label="처음으로 이동">
          <img src="/manus-storage/rental-logo_40f77fff.png" alt="우리집 렌탈 가이드" className="brand-mark" />
          <span><strong>우리집</strong><em>RENTAL GUIDE</em></span>
        </button>
        <div className="header-actions">
          <span className="visit-label"><MapPin size={14} /> TOUR {nav.currentScene.number} / {String(scenes.length).padStart(2, "0")} · {nav.currentScene.label}</span>
          <button className="help-button" onClick={() => nav.currentScene.id === "exterior" ? setShowExteriorHints((s) => !s) : nav.moveRoom("living")} aria-label="이동"><ArrowRight size={18} /></button>
        </div>
      </header>

      <div className="scene-meter" aria-label="공간 탐색 진행도">
        <span>{nav.currentScene.number}</span>
        <div><i style={{ width: nav.progress }} /></div>
        <span>03</span>
      </div>

      <nav className="tour-map" aria-label="집 공간 탐색 지도">
        {scenes.map((scene, index) => (
          <button key={scene.id} className={scene.id === nav.currentScene.id ? "active" : ""} onClick={() => nav.changeScene(index, "fade", index >= nav.sceneIndex ? "down" : "up")}>
            <span>{scene.number}</span><b>{scene.label}</b>
            {scene.id in plan.roomSelectionCounts && plan.roomSelectionCounts[scene.id as Product["room"]] > 0 && <i>{plan.roomSelectionCounts[scene.id as Product["room"]]}</i>}
          </button>
        ))}
      </nav>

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
          const SWIPE_THRESHOLD = 70;
          const OVERSHOOT_THRESHOLD = 40;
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
        onToggleProduct={toggleProduct}
        onFocusProduct={setFocusProductId}
        onMoveRoom={nav.moveRoom}
        onMoveSpatially={nav.moveSpatially}
        onOpenRoomSheet={() => dlg.setRoomSheetOpen(true)}
      />

      <ProductDetailPanel
        focusedProduct={focusedProduct}
        selectedIds={plan.selectedIds}
        term={plan.term}
        badgeFilter={badgeFilter}
        onBadgeFilterChange={setBadgeFilter}
        compareSort={compareSort}
        onCompareSortChange={setCompareSort}
        sortedComparableProducts={sortedComparableProducts}
        panelOffset={panelOffset}
        panelScale={panelScale}
        panelSize={panelSize}
        isPanelDragging={isPanelDragging}
        onBeginPanelDrag={(e) => { if (e.button === 0) { panelInteractionRef.current = { mode: "drag", startX: e.clientX, startY: e.clientY, originX: panelOffset.x, originY: panelOffset.y, originWidth: panelSize.width, originHeight: panelSize.height }; setIsPanelDragging(true); e.currentTarget.setPointerCapture(e.pointerId); } }}
        onUpdatePanelDrag={(e) => { if (panelInteractionRef.current?.mode === "drag") { setPanelOffset({ x: panelInteractionRef.current.originX + e.clientX - panelInteractionRef.current.startX, y: panelInteractionRef.current.originY + e.clientY - panelInteractionRef.current.startY }); } }}
        onEndPanelDrag={() => { panelInteractionRef.current = null; setIsPanelDragging(false); }}
        onBeginPanelResize={(e) => { if (e.button === 0) { panelInteractionRef.current = { mode: "resize", startX: e.clientX, startY: e.clientY, originX: panelOffset.x, originY: panelOffset.y, originWidth: panelSize.width || 312, originHeight: panelSize.height || 420 }; e.currentTarget.setPointerCapture(e.pointerId); } }}
        onToggleProduct={toggleProduct}
        onClosePanel={() => setFocusProductId(null)}
      />

      <PlannerBar
        selectedProductCount={plan.selectedProductCount}
        formattedTotalMonthlyFee={plan.formattedTotalMonthlyFee}
        term={plan.term}
        onTermChange={plan.setTerm}
        budget={plan.budget}
        onBudgetChange={plan.setBudget}
        onOpenSummary={() => dlg.setSummaryOpen(true)}
        onOpenShare={() => dlg.setShareOpen(true)}
        onClearPlan={() => plan.setSelectedIds([])}
        planNotice={plan.planNotice}
      />

      <RoomSheet
        open={dlg.roomSheetOpen}
        onOpenChange={dlg.setRoomSheetOpen}
        currentScene={nav.currentScene}
        roomProducts={roomProducts}
        selectedIds={plan.selectedIds}
        term={plan.term}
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
    </main>
  );
}

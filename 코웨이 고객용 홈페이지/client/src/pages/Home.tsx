/**
 * Design reminder — '문턱 너머의 하루': a warm editorial home tour where Threshold Amber
 * denotes a discoverable or selected rental item. Keep the space immersive; UI should feel
 * like quiet architectural wayfinding rather than an e-commerce product grid.
 */
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  Check,
  Copy,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  Clock3,
  House,
  MapPin,
  Plus,
  Share2,
  Sparkles,
  RotateCcw,
  X,
  Maximize2,
  Minimize2,
} from "lucide-react";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Calendar } from "@/components/ui/calendar";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { trpc } from "@/lib/trpc";
import { parseStoredRentalPlan, type StoredRentalPlan } from "@/lib/planStorage";
import { getStoredCatalog } from "@/lib/adminCatalog";
import { getCoverFrame } from "@/lib/coverMarkerPosition";
import { getSpatialDirectionForKey, getSpatialTarget, type SpatialDirection } from "@/lib/spatialNavigation";
import { useIsMobile } from "@/hooks/useMobile";
import { useLocation, useRoute } from "wouter";
import "./HomeUx.css";
import "./MarkerCropAlignment.css";

type SceneId = "exterior" | "entry" | "living" | "bedroom" | "bathroom" | "kitchen";
type TransitionMode = "slide" | "fade";
type TransitionDirection = "left" | "right" | "up" | "down" | "none";

type Scene = {
  id: SceneId;
  number: string;
  label: string;
  title: string;
  description: string;
  image: string;
  direction: "vertical" | "side";
};

type Product = {
  id: string;
  room: "living" | "kitchen" | "bathroom" | "bedroom";
  name: string;
  category: string;
  model: string;
  manufacturerModelNumber?: string;
  powerConsumption?: string;
  powerValue?: number;
  powerUnit?: "W" | "kWh/월" | "kWh/년";
  installationConditions?: string;
  badge?: "추천" | "베스트";
  image: string;
  specs: [string, string];
  description?: string;
  price: string;
  monthlyFee: number;
  rentalPlans?: Record<string, number>;
  position: { left: string; top: string; mobileLeft?: string; mobileTop?: string };
  placementLabel?: string;
  size: string;
};

type SummaryRoom = "all" | Product["room"];
const getRentalFee = (product: Product, selectedTerm: string) => product.rentalPlans?.[selectedTerm] ?? product.monthlyFee;
const formatRentalPrice = (product: Product, selectedTerm: string) => `월 ${getRentalFee(product, selectedTerm).toLocaleString("ko-KR")}원~`;
const formatPower = (product: Product) => product.powerValue !== undefined && product.powerUnit ? `${product.powerValue.toLocaleString("ko-KR")}${product.powerUnit}` : product.powerConsumption;
const scenes: Scene[] = [
  {
    id: "exterior", number: "01", label: "외관", title: "문을 열면,\n필요한 생활이 보입니다.",
    description: "문을 지나, 다음 공간에서 발견할 렌탈 가전을 한 장면씩 만나보세요.",
    image: "/manus-storage/rental-exterior_bb502fb8.jpg", direction: "vertical",
  },
  {
    id: "entry", number: "02", label: "현관", title: "오늘의 생활은\n이 문턱에서 시작됩니다.",
    description: "집으로 들어오는 첫 순간, 생활의 기준을 가볍게 정해 보세요.",
    image: "/manus-storage/rental-entry_407351a2.jpg", direction: "vertical",
  },
  {
    id: "living", number: "03", label: "확장 거실", title: "가전이 머무는 자리까지,\n생활을 미리 걸어봅니다.",
    description: "제품 위로 마우스를 올려 주요 스펙과 예상 월 렌탈료를 확인해 보세요.",
    image: "/manus-storage/coway-living-expanded_24f70988.jpg", direction: "side",
  },
  {
    id: "bedroom", number: "04", label: "큰방", title: "나에게 맞춰\n쉬는 밤을 고릅니다.",
    description: "매트리스와 의류관리기로 내일의 컨디션을 준비해 보세요.",
    image: "/manus-storage/rental-bedroom_2f55b638.jpg", direction: "side",
  },
  {
    id: "bathroom", number: "05", label: "욕실", title: "정돈된 아침은\n작은 기준에서 시작됩니다.",
    description: "욕실 위생과 물 관리에 어울리는 제품을 둘러보세요.",
    image: "/manus-storage/bathroom-water-softener-composited_ed701cbd.png", direction: "side",
  },
  {
    id: "kitchen", number: "06", label: "주방", title: "매일의 식탁에\n필요한 선택을 더합니다.",
    description: "깨끗한 물과 간결한 조리 환경을 한 공간에서 살펴보세요.",
    image: "/manus-storage/kitchen-water-purifier-composited_25dd5814.png", direction: "side",
  },
];

const defaultProducts: Product[] = [
  {
    id: "air-purifier", room: "living", name: "노블 공기청정기", category: "공기청정기", model: "Coway Air Care · 화이트",
    // Reference alignment: desktop 36.5% / 59% is the body centre of the purifier immediately left of the massage chair; mobile 10% / 63% follows the cropped body centre while retaining a visible tap target.
    image: "/manus-storage/air-purifier_7015fd9d.png", specs: ["360° 순환 관리", "거실용 케어"], price: "월 18,900원~", monthlyFee: 18900, position: { left: "36.5%", top: "59%", mobileLeft: "10%", mobileTop: "63%" }, size: "clamp(130px, 17vw, 260px)",
  },
  {
    id: "massage-chair", room: "living", name: "리클라이닝 안마의자", category: "안마의자", model: "Coway Relax · 그레이", image: "/manus-storage/massage-chair_f201ba04.png",
    specs: ["전신 릴랙싱", "무중력 리클라이닝"], price: "월 59,900원~", monthlyFee: 59900, position: { left: "46%", top: "58%" }, size: "clamp(170px, 23vw, 345px)",
  },
  {
    id: "dehumidifier", room: "living", name: "프리미엄 제습기", category: "제습기", model: "Coway Dry Care · 화이트", image: "/manus-storage/dehumidifier_a4afb4d0.png",
    // Reference alignment: desktop 83.5% / 61.5% is the body centre of the right-hand dehumidifier; mobile 88% / 68% follows its visible body centre without clipping the tap target.
    specs: ["사계절 습도 케어", "컴팩트 바디"], price: "월 14,900원~", monthlyFee: 14900, position: { left: "83.5%", top: "61.5%", mobileLeft: "88%", mobileTop: "68%" }, size: "clamp(105px, 13vw, 205px)",
  },
  {
    id: "water-purifier", room: "kitchen", name: "아이콘 정수기", category: "정수기", model: "Coway Icon · 화이트", image: "/manus-storage/water-purifier_5bcf60f9.png",
    specs: ["냉·온·정수", "슬림 스탠드형"], price: "월 24,900원~", monthlyFee: 24900, position: { left: "86%", top: "43%", mobileLeft: "86%", mobileTop: "43%" }, size: "clamp(125px, 15vw, 235px)",
  },
  {
    id: "induction", room: "kitchen", name: "프라임 인덕션", category: "인덕션", model: "Coway Prime · 블랙", image: "/manus-storage/induction_5a4af1a7.png",
    specs: ["빌트인 조리", "간결한 터치 제어"], price: "월 16,900원~", monthlyFee: 16900, position: { left: "47%", top: "70%" }, size: "clamp(170px, 26vw, 385px)",
  },
  {
    id: "bidet", room: "bathroom", name: "스마트 비데", category: "비데", model: "Coway Care Seat · 화이트", image: "/manus-storage/bidet_7d051871.png",
    // Reference alignment: desktop 83.5% / 72% places the marker at the centre of the visible toilet seat. Mobile hides this cropped marker and uses the room product list as the explicit entry point.
    specs: ["세정·건조 케어", "리모컨 조작"], price: "월 12,900원~", monthlyFee: 12900, position: { left: "83.5%", top: "72%", mobileLeft: "83.5%", mobileTop: "72%" }, size: "clamp(170px, 25vw, 360px)",
  },
  {
    id: "water-softener", room: "bathroom", name: "프리미엄 연수기", category: "연수기", model: "Coway Soft Care · 화이트", image: "/manus-storage/water-softener_07fccdf4.png",
    specs: ["생활수 연수 관리", "슬림 설치"], price: "월 19,900원~", monthlyFee: 19900, position: { left: "7.5%", top: "77%", mobileLeft: "7.5%", mobileTop: "77%" }, placementLabel: "연수기 설치 제안", size: "clamp(115px, 14vw, 215px)",
  },
  {
    id: "mattress", room: "bedroom", name: "BEREX 매트리스", category: "매트리스", model: "Coway BEREX · 베이지", image: "/manus-storage/mattress_93b7e058.png",
    specs: ["분리형 매트리스", "안정적인 지지감"], price: "월 39,900원~", monthlyFee: 39900, position: { left: "35%", top: "74%" }, size: "clamp(205px, 31vw, 480px)",
  },
  {
    id: "style-care", room: "bedroom", name: "의류관리기", category: "의류관리기", model: "Coway Style Care · 실버", image: "/manus-storage/style-care_d58792b6.png",
    specs: ["의류 컨디션 케어", "슬림 수납형"], price: "월 29,900원~", monthlyFee: 29900, position: { left: "82%", top: "61%" }, size: "clamp(110px, 13vw, 205px)",
  },
];

const terms = ["3년", "5년", "7년", "9년"];
const budgets = ["1만원대", "2만원대", "3만원대", "4만원대+"];
const bookingTimes = ["09:30", "10:00", "10:30", "11:00", "13:00", "13:30", "14:00", "14:30", "15:00", "16:00", "16:30", "17:00"];
const verticalScenes = 3;
const summaryRoomLabels: Record<SummaryRoom, string> = { all: "전체", living: "거실", kitchen: "주방", bathroom: "욕실", bedroom: "큰방" };
const SHARE_BRAND_MESSAGE = "문턱 너머의 하루, 함께 살펴보는 우리집 렌탈 가이드";
const planRecommendations = [
  { id: "living-refresh", title: "거실 공기 케어", description: "매일 머무는 거실의 공기와 습도를 함께 관리해요.", productIds: ["air-purifier", "dehumidifier"], term: "5년", budget: "3만원대" },
  { id: "daily-water", title: "주방·욕실 물 케어", description: "식수와 생활수를 한 번에 정돈하는 기본 구성입니다.", productIds: ["water-purifier", "water-softener"], term: "5년", budget: "4만원대+" },
  { id: "rest-kit", title: "휴식 준비 플랜", description: "침실의 휴식과 옷의 컨디션을 함께 준비해요.", productIds: ["mattress", "style-care"], term: "7년", budget: "4만원대+" },
];
const totalBudgetGuides: Record<string, number> = { "1만원대": 49900, "2만원대": 99900, "3만원대": 149900, "4만원대+": Number.POSITIVE_INFINITY };

export default function Home() {
  const [, navigate] = useLocation();
  const [, sharedRouteParams] = useRoute("/r/:token");
  const sharedToken = sharedRouteParams?.token;
  const isAdminPreview = new URLSearchParams(window.location.search).get("adminPreview") === "1";
  const [sceneIndex, setSceneIndex] = useState(() => {
    const requestedScene = new URLSearchParams(window.location.search).get("scene");
    const requestedIndex = scenes.findIndex((scene) => scene.id === requestedScene);
    return requestedIndex >= 0 ? requestedIndex : 0;
  });
  const publishedOrders = trpc.adminOps.sceneOrders.useQuery({}, { staleTime: 30_000, retry: false });
  const dbProductsQuery = trpc.products.published.useQuery(undefined, { staleTime: 30_000, retry: false });
  const publishedRank = useMemo(() => new Map((publishedOrders.data ?? []).map((item) => [`${item.sceneId}:${item.productId}`, item.sortOrder])), [publishedOrders.data]);
  const products = useMemo<Product[]>(() => {
    if (dbProductsQuery.data && dbProductsQuery.data.length > 0) {
      const ordered = [...dbProductsQuery.data].sort((a, b) => (publishedRank.get(`${a.sceneId}:${a.id}`) ?? Number.MAX_SAFE_INTEGER) - (publishedRank.get(`${b.sceneId}:${b.id}`) ?? Number.MAX_SAFE_INTEGER));
      return ordered.map((product) => ({
        id: product.id,
        room: product.sceneId as Product["room"],
        name: product.name,
        category: product.category,
        model: product.model,
        manufacturerModelNumber: product.manufacturerModelNumber,
        powerConsumption: product.powerConsumption,
        powerValue: product.powerValue,
        powerUnit: product.powerUnit,
        installationConditions: product.installationConditions,
        badge: product.badge,
        image: product.image,
        specs: product.specs,
        description: product.description,
        price: `월 ${product.monthlyFee.toLocaleString("ko-KR")}원~`,
        monthlyFee: product.monthlyFee,
        rentalPlans: product.rentalPlans,
        position: { left: `${product.positions.desktop.left}%`, top: `${product.positions.desktop.top}%`, mobileLeft: `${product.positions.mobile.left}%`, mobileTop: `${product.positions.mobile.top}%` },
        placementLabel: product.placementLabel,
        size: product.size,
      }));
    }

    const stored = getStoredCatalog();
    if (!stored) return defaultProducts;
    const ordered = stored.products.filter((product) => product.visible).sort((a, b) => (publishedRank.get(`${a.sceneId}:${a.id}`) ?? Number.MAX_SAFE_INTEGER) - (publishedRank.get(`${b.sceneId}:${b.id}`) ?? Number.MAX_SAFE_INTEGER));
    return ordered.map((product) => ({
      id: product.id,
      room: product.sceneId as Product["room"],
      name: product.name,
      category: product.category,
      model: product.model,
      manufacturerModelNumber: product.manufacturerModelNumber,
      powerConsumption: product.powerConsumption,
      powerValue: product.powerValue,
      powerUnit: product.powerUnit,
      installationConditions: product.installationConditions,
      badge: product.badge,
      image: product.image,
      specs: product.specs,
      description: product.description,
      price: `월 ${product.monthlyFee.toLocaleString("ko-KR")}원~`,
      monthlyFee: product.monthlyFee,
      rentalPlans: product.rentalPlans,
      position: { left: `${product.positions.desktop.left}%`, top: `${product.positions.desktop.top}%`, mobileLeft: `${product.positions.mobile.left}%`, mobileTop: `${product.positions.mobile.top}%` },
      placementLabel: product.placementLabel,
      size: product.size,
    }));
  }, [dbProductsQuery.data, publishedRank]);
  const [transitionMode, setTransitionMode] = useState<TransitionMode>("fade");
  const [transitionDirection, setTransitionDirection] = useState<TransitionDirection>("none");
  const prefersReducedMotion = useReducedMotion();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [focusProductId, setFocusProductId] = useState<string | null>(() => {
    const requestedProduct = new URLSearchParams(window.location.search).get("product");
    return products.some((product) => product.id === requestedProduct) ? requestedProduct : null;
  });
  const [term, setTerm] = useState("5년");
  const [budget, setBudget] = useState("2만원대");
  const [compareSort, setCompareSort] = useState<"default" | "price-asc" | "price-desc" | "power-asc" | "power-desc">("default");
  const [badgeFilter, setBadgeFilter] = useState<"all" | "추천" | "베스트">("all");
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [summaryRoom, setSummaryRoom] = useState<SummaryRoom>("all");
  const [shareOpen, setShareOpen] = useState(false);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const [savedPlan, setSavedPlan] = useState<StoredRentalPlan | null>(null);
  const [resumePlanOpen, setResumePlanOpen] = useState(false);
  const [planPersistenceActive, setPlanPersistenceActive] = useState(false);
  const [shortShareUrl, setShortShareUrl] = useState<string | null>(null);
  const [shortLinkExpiry, setShortLinkExpiry] = useState<Date | null>(null);
  const [recommendedPlanOpen, setRecommendedPlanOpen] = useState(false);
  const [expiredShareOpen, setExpiredShareOpen] = useState(false);
  const [bookingOpen, setBookingOpen] = useState(false);
  const [bookingDate, setBookingDate] = useState<Date | undefined>(() => { const date = new Date(); date.setDate(date.getDate() + 1); return date; });
  const [bookingTime, setBookingTime] = useState("10:00");
  const [bookingPurpose, setBookingPurpose] = useState<"initial" | "reschedule">("initial");
  const [bookingManageOpen, setBookingManageOpen] = useState(false);
  const [bookingCancelConfirmOpen, setBookingCancelConfirmOpen] = useState(false);
  const [bookingCancelled, setBookingCancelled] = useState(false);
  const [bookingManageNotice, setBookingManageNotice] = useState<string | null>(null);
  const [mobileGuideOpen, setMobileGuideOpen] = useState(false);
  const [roomSheetOpen, setRoomSheetOpen] = useState(false);
  const [planNotice, setPlanNotice] = useState<string | null>(null);
  const [consultOpen, setConsultOpen] = useState(false);
  const [consultSent, setConsultSent] = useState(false);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [consentAgreed, setConsentAgreed] = useState(false);
  const [marketingConsent, setMarketingConsent] = useState(false);
  const [portalToken, setPortalToken] = useState<string | null>(null);
  const [copiedPortalLink, setCopiedPortalLink] = useState(false);
  const [showExteriorHints, setShowExteriorHints] = useState(false);
  const [sceneImageReady, setSceneImageReady] = useState(false);
  const [sceneImageSize, setSceneImageSize] = useState({ width: 0, height: 0 });
  const [sceneViewport, setSceneViewport] = useState(() => ({ width: window.innerWidth, height: window.innerHeight }));
  const [scenePan, setScenePan] = useState({ x: 0, y: 0 });
  const [isScenePanning, setIsScenePanning] = useState(false);
  const [panelOffset, setPanelOffset] = useState({ x: 0, y: 0 });
  const [panelScale, setPanelScale] = useState(1);
  const [panelSize, setPanelSize] = useState({ width: 312, height: 0 });
  const [isPanelDragging, setIsPanelDragging] = useState(false);
  const panelInteractionRef = useRef<{ mode: "drag" | "resize"; startX: number; startY: number; originX: number; originY: number; originWidth: number; originHeight: number; bounds?: { left: number; right: number; top: number; bottom: number } } | null>(null);
  const scenePanRef = useRef<{ startX: number; startY: number; originX: number; originY: number } | null>(null);
  const isMobileViewport = useIsMobile();
  const wheelLock = useRef(false);
  const touchStartRef = useRef<{ x: number; y: number; target: EventTarget | null } | null>(null);
  const sharedPlanInput = useMemo(() => ({ token: sharedToken ?? "" }), [sharedToken]);
  const sharedPlanQuery = trpc.sharePlan.resolve.useQuery(sharedPlanInput, { enabled: Boolean(sharedToken), retry: false });
  const createConsultation = trpc.consultations.create.useMutation({
    onSuccess: (data) => {
      setPortalToken(data.portalToken);
      setConsultSent(true);
    },
  });
  const createShortLink = trpc.sharePlan.create.useMutation();
  const recordMarkerClick = trpc.analytics.markerClick.useMutation();
  const analyticsSessionId = useMemo(() => {
    try {
      const key = "rental-home-analytics-session";
      const existing = window.sessionStorage.getItem(key);
      if (existing) return existing;
      const created = crypto.randomUUID();
      window.sessionStorage.setItem(key, created);
      return created;
    } catch {
      return "anonymous-session";
    }
  }, []);

  useEffect(() => {
    if (sharedToken) {
      setPlanPersistenceActive(true);
      return;
    }
    try {
      const rawPlan = window.localStorage.getItem("rental-home-plan");
      if (!rawPlan) {
        setPlanPersistenceActive(true);
        return;
      }
      const parsedPlan = parseStoredRentalPlan(rawPlan, products.map((product) => product.id), terms, budgets);
      if (parsedPlan) {
        setSavedPlan(parsedPlan);
        setResumePlanOpen(true);
      } else {
        window.localStorage.removeItem("rental-home-plan");
        setPlanPersistenceActive(true);
      }
    } catch {
      window.localStorage.removeItem("rental-home-plan");
      setPlanPersistenceActive(true);
    }
  }, [sharedToken]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sharedIds = params.get("plan")?.split(",").filter((id) => products.some((product) => product.id === id)) ?? [];
    if (!sharedIds.length) return;
    const sharedTerm = params.get("term");
    const sharedBudget = params.get("budget");
    setSelectedIds(sharedIds);
    if (sharedTerm && terms.includes(sharedTerm)) setTerm(sharedTerm);
    if (sharedBudget && budgets.includes(sharedBudget)) setBudget(sharedBudget);
    setPlanNotice("공유받은 렌탈 플랜을 불러왔어요.");
    window.setTimeout(() => setPlanNotice(null), 2600);
  }, []);

  useEffect(() => {
    if (!sharedPlanQuery.data) return;
    setSelectedIds(sharedPlanQuery.data.productIds.filter((id) => products.some((product) => product.id === id)));
    setTerm(sharedPlanQuery.data.term);
    setBudget(sharedPlanQuery.data.budget);
    setShortLinkExpiry(new Date(sharedPlanQuery.data.expiresAt));
    setRecommendedPlanOpen(true);
  }, [sharedPlanQuery.data]);

  useEffect(() => {
    if (sharedToken && sharedPlanQuery.isFetched && !sharedPlanQuery.data) setExpiredShareOpen(true);
  }, [sharedToken, sharedPlanQuery.data, sharedPlanQuery.isFetched]);

  useEffect(() => {
    setShortShareUrl(null);
    setShortLinkExpiry(null);
  }, [selectedIds, term, budget]);

  useEffect(() => {
    if (!planPersistenceActive) return;
    if (!selectedIds.length) {
      window.localStorage.removeItem("rental-home-plan");
      return;
    }
    window.localStorage.setItem("rental-home-plan", JSON.stringify({ productIds: selectedIds, term, budget, savedAt: new Date().toISOString() } satisfies StoredRentalPlan));
  }, [selectedIds, term, budget, planPersistenceActive]);

  const currentScene = scenes[sceneIndex];
  const roomProducts = products.filter((product) => product.room === currentScene.id);
  const markerFrame = useMemo(
    () => getCoverFrame(sceneImageSize.width, sceneImageSize.height, sceneViewport.width, sceneViewport.height),
    [sceneImageSize.height, sceneImageSize.width, sceneViewport.height, sceneViewport.width],
  );
  const scenePanLimits = useMemo(() => ({
    x: Math.max(0, (markerFrame.width - sceneViewport.width) / 2),
    y: Math.max(0, (markerFrame.height - sceneViewport.height) / 2),
  }), [markerFrame.height, markerFrame.width, sceneViewport.height, sceneViewport.width]);

  useEffect(() => {
    let cancelled = false;
    setSceneImageReady(false);
    const image = new Image();
    const markReady = () => {
      if (cancelled) return;
      setSceneImageSize({ width: image.naturalWidth, height: image.naturalHeight });
      setSceneImageReady(true);
    };
    image.onload = markReady;
    image.onerror = markReady;
    image.src = currentScene.image;
    if (image.complete) markReady();
    return () => { cancelled = true; };
  }, [currentScene.image]);

  useEffect(() => {
    const updateViewport = () => setSceneViewport({ width: window.innerWidth, height: window.innerHeight });
    window.addEventListener("resize", updateViewport);
    return () => window.removeEventListener("resize", updateViewport);
  }, []);

  useEffect(() => {
    setScenePan({ x: 0, y: 0 });
  }, [currentScene.id]);

  const beginScenePan = (event: React.PointerEvent<HTMLElement>) => {
    if (event.button !== 0 || !scenePanLimits.x && !scenePanLimits.y) return;
    if (event.target instanceof Element && event.target.closest("button, input, select, textarea, a, .rental-panel, .rental-planner")) return;
    scenePanRef.current = { startX: event.clientX, startY: event.clientY, originX: scenePan.x, originY: scenePan.y };
    setIsScenePanning(true);
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const updateScenePan = (event: React.PointerEvent<HTMLElement>) => {
    const interaction = scenePanRef.current;
    if (!interaction) return;
    setScenePan({
      x: Math.max(-scenePanLimits.x, Math.min(scenePanLimits.x, interaction.originX + event.clientX - interaction.startX)),
      y: Math.max(-scenePanLimits.y, Math.min(scenePanLimits.y, interaction.originY + event.clientY - interaction.startY)),
    });
  };

  const endScenePan = () => {
    scenePanRef.current = null;
    setIsScenePanning(false);
  };

  useEffect(() => {
    scenes.forEach((scene) => {
      const image = new Image();
      image.src = scene.image;
    });
  }, []);
  const isProductBackdropScene = false;
  const selectedProducts = useMemo(() => products.filter((product) => selectedIds.includes(product.id)), [selectedIds]);
  const selectedProductCount = selectedProducts.length;
  const summaryTabs = useMemo(() => (["all", "living", "kitchen", "bathroom", "bedroom"] as SummaryRoom[]).filter((room) => room === "all" || selectedProducts.some((product) => product.room === room)), [selectedProducts]);
  const summaryProducts = useMemo(() => selectedProducts.filter((product) => summaryRoom === "all" || product.room === summaryRoom), [selectedProducts, summaryRoom]);
  const totalMonthlyFee = useMemo(() => selectedProducts.reduce((total, product) => total + getRentalFee(product, term), 0), [selectedProducts, term]);
  const formattedTotalMonthlyFee = new Intl.NumberFormat("ko-KR").format(totalMonthlyFee);
  const roomSelectionCounts = useMemo(() => (Object.fromEntries(["living", "kitchen", "bathroom", "bedroom"].map((room) => [room, selectedProducts.filter((product) => product.room === room).length])) as Record<Product["room"], number>), [selectedProducts]);
  const budgetGuide = totalBudgetGuides[budget];
  const budgetFit = selectedProducts.length === 0 ? { label: "제품을 담아 플랜을 시작해 보세요.", state: "empty" } : totalMonthlyFee <= budgetGuide ? { label: "희망 가격대의 플랜 총액 가이드 안에 있어요.", state: "good" } : { label: `플랜 총액 가이드보다 ${new Intl.NumberFormat("ko-KR").format(totalMonthlyFee - budgetGuide)}원 높아요.`, state: "over" };
  const bookingDateLabel = bookingDate?.toLocaleDateString("ko-KR", { month: "long", day: "numeric", weekday: "short" }) ?? "날짜 선택";
  const focusedProduct = useMemo(
    () => products.find((product) => product.id === focusProductId) ?? null,
    [focusProductId]
  );
  const comparableProducts = useMemo(() => focusedProduct ? products.filter((product) => product.category === focusedProduct.category) : [], [focusedProduct, products]);
  const sortedComparableProducts = useMemo(() => {
    const powerValue = (product: Product) => product.powerValue ?? (Number.parseFloat(product.powerConsumption?.replace(/,/g, ".") ?? "") || Number.POSITIVE_INFINITY);
    return comparableProducts.filter((product) => badgeFilter === "all" || product.badge === badgeFilter).sort((a, b) => {
      if (compareSort === "price-asc") return getRentalFee(a, term) - getRentalFee(b, term);
      if (compareSort === "price-desc") return getRentalFee(b, term) - getRentalFee(a, term);
      if (compareSort === "power-asc") return powerValue(a) - powerValue(b);
      if (compareSort === "power-desc") return powerValue(b) - powerValue(a);
      return 0;
    });
  }, [comparableProducts, compareSort, term, badgeFilter]);
  const progress = `${(Math.min(sceneIndex + 1, verticalScenes) / verticalScenes) * 100}%`;
  const nextConnection = currentScene.id === "living"
    ? "큰방 · 주방 · 욕실"
    : scenes[Math.min(sceneIndex + 1, scenes.length - 1)].label;

  const changeScene = (nextIndex: number, mode: TransitionMode = "fade", direction: TransitionDirection = "none") => {
    setTransitionMode(mode);
    setTransitionDirection(direction);
    setSceneIndex(nextIndex);
  };

  const moveSequentially = (step: number) => {
    const nextIndex = Math.min(Math.max(sceneIndex + step, 0), verticalScenes - 1);
    if (nextIndex !== sceneIndex) changeScene(nextIndex, "fade", step > 0 ? "down" : "up");
  };

  const moveRoom = (target: "bedroom" | "bathroom" | "kitchen" | "living") => {
    const nextIndex = scenes.findIndex((scene) => scene.id === target);
    if (nextIndex >= 0) changeScene(nextIndex, "fade", nextIndex >= sceneIndex ? "right" : "left");
  };

  const moveSpatially = (direction: SpatialDirection) => {
    const target = getSpatialTarget(currentScene.id, direction);
    if (!target) return;
    const targetIndex = scenes.findIndex((scene) => scene.id === target);
    changeScene(targetIndex, "fade", direction);
  };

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

  useEffect(() => {
    if (!focusedProduct || isPanelDragging) return;
    const frame = window.requestAnimationFrame(() => {
      const panel = document.querySelector(".rental-panel");
      if (!(panel instanceof HTMLElement)) return;
      const margin = window.innerWidth < 700 ? 12 : 20;
      const rect = panel.getBoundingClientRect();
      const correctionX = Math.max(margin - rect.left, Math.min(window.innerWidth - margin - rect.right, 0));
      const correctionY = Math.max(margin - rect.top, Math.min(window.innerHeight - margin - rect.bottom, 0));
      if (correctionX || correctionY) setPanelOffset((current) => ({ x: current.x + correctionX, y: current.y + correctionY }));
    });
    return () => window.cancelAnimationFrame(frame);
  }, [focusedProduct, isPanelDragging, panelScale, panelSize.height, panelSize.width]);

  const toggleProduct = (product: Product) => {
    recordMarkerClick.mutate({ productId: product.id, sceneId: product.room, sessionId: analyticsSessionId });
    setPlanPersistenceActive(true);
    const isAdding = !selectedIds.includes(product.id);
    setFocusProductId(product.id);
    setSelectedIds((current) => current.includes(product.id) ? current.filter((id) => id !== product.id) : [...current, product.id]);
    setConsultSent(false);
    setPlanNotice(isAdding ? `${product.category}을(를) 플랜에 담았어요.` : `${product.category}을(를) 플랜에서 뺐어요.`);
    window.setTimeout(() => setPlanNotice(null), 2200);
  };

  const removeProduct = (productId: string) => {
    setSelectedIds((current) => current.filter((id) => id !== productId));
    if (focusProductId === productId) setFocusProductId(null);
  };

  const selectRoomSheetProduct = (product: Product) => {
    // Mobile product sheets are the access path for room products outside the visible background crop. Closing the sheet moves the user directly into the matching detail board.
    const isAdding = !selectedIds.includes(product.id);
    setPlanPersistenceActive(true);
    setSelectedIds((current) => current.includes(product.id) ? current.filter((id) => id !== product.id) : [...current, product.id]);
    setFocusProductId(product.id);
    setConsultSent(false);
    setRoomSheetOpen(false);
    setPlanNotice(isAdding ? `${summaryRoomLabels[product.room]} · ${product.category} 상세 보드를 열었어요.` : `${product.category} 선택을 해제했어요.`);
    window.setTimeout(() => setPlanNotice(null), 2200);
  };

  const visitSelectedProduct = (product: Product) => {
    moveRoom(product.room);
    setFocusProductId(product.id);
  };

  const applyRecommendation = (recommendation: typeof planRecommendations[number]) => {
    setPlanPersistenceActive(true);
    setSelectedIds(recommendation.productIds);
    setTerm(recommendation.term);
    setBudget(recommendation.budget);
    const firstProduct = products.find((product) => product.id === recommendation.productIds[0]);
    if (firstProduct) {
      moveRoom(firstProduct.room);
      setFocusProductId(firstProduct.id);
    }
    setPlanNotice(`${recommendation.title}을(를) 플랜에 담았어요.`);
    window.setTimeout(() => setPlanNotice(null), 2200);
  };

  const clearPlan = () => {
    setPlanPersistenceActive(true);
    setSelectedIds([]);
    setFocusProductId(null);
    setPlanNotice("선택한 제품을 비우고 새 플랜을 시작해요.");
    window.setTimeout(() => setPlanNotice(null), 2200);
  };

  const resumeSavedPlan = () => {
    if (!savedPlan) return;
    setSelectedIds(savedPlan.productIds);
    setTerm(savedPlan.term);
    setBudget(savedPlan.budget);
    setPlanPersistenceActive(true);
    setResumePlanOpen(false);
    setPlanNotice("저장해 둔 렌탈 플랜을 이어보고 있어요.");
  };

  const discardSavedPlan = () => {
    window.localStorage.removeItem("rental-home-plan");
    setSavedPlan(null);
    setPlanPersistenceActive(true);
    setResumePlanOpen(false);
  };

  const planShareUrl = shortShareUrl ?? "";
  const shareText = `${selectedProducts.map((product) => product.category).join(" · ")} / ${term} / 월 합산 ${formattedTotalMonthlyFee}원~`;

  const createPlanShareLink = async () => {
    if (shortShareUrl) return shortShareUrl;
    const result = await createShortLink.mutateAsync({
      productIds: selectedIds,
      term,
      budget,
      monthlyTotal: totalMonthlyFee,
      brandMessage: SHARE_BRAND_MESSAGE,
      expiresInDays: 7,
    });
    const url = new URL(window.location.origin);
    url.pathname = `/r/${result.token}`;
    const generatedUrl = url.toString();
    setShortShareUrl(generatedUrl);
    setShortLinkExpiry(new Date(result.expiresAt));
    return generatedUrl;
  };

  const openShareDialog = () => {
    setShareFeedback(null);
    setShareOpen(true);
    void createPlanShareLink().catch(() => setShareFeedback("단축 링크를 준비하지 못했습니다. 잠시 후 다시 시도해 주세요."));
  };

  const copyShareLink = async () => {
    try {
      const url = await createPlanShareLink();
      await navigator.clipboard.writeText(url);
      setShareFeedback("공유 링크를 복사했어요.");
    } catch {
      setShareFeedback("링크 복사가 어려워요. 주소를 길게 눌러 복사해 주세요.");
    }
  };

  const shareToKakao = async () => {
    const url = await createPlanShareLink();
    if (navigator.share) {
      try {
        await navigator.share({ title: "우리집 렌탈 가이드 · 추천 플랜", text: `${SHARE_BRAND_MESSAGE}\n${shareText}`, url });
        setShareFeedback("공유 대상을 선택해 카카오톡으로 보낼 수 있어요.");
      } catch {
        setShareFeedback(null);
      }
      return;
    }
    await copyShareLink();
  };

  const startNewPlan = () => {
    setSelectedIds([]);
    setFocusProductId(null);
    setRecommendedPlanOpen(false);
    setExpiredShareOpen(false);
    navigate("/");
    setPlanNotice("새 렌탈 플랜을 구성해 보세요.");
  };

  const handleWheel = (event: React.WheelEvent<HTMLDivElement>) => {
    if (event.target instanceof Element && event.target.closest(".rental-panel")) return;
    if (sceneIndex > verticalScenes - 1 || wheelLock.current || Math.abs(event.deltaY) < 8) return;
    wheelLock.current = true;
    moveSequentially(event.deltaY > 0 ? 1 : -1);
    window.setTimeout(() => { wheelLock.current = false; }, 620);
  };

  useEffect(() => {
    const closeTopmostOverlay = () => {
      if (bookingCancelConfirmOpen) { setBookingCancelConfirmOpen(false); return true; }
      if (bookingManageOpen) { setBookingManageOpen(false); return true; }
      if (bookingOpen) { setBookingOpen(false); return true; }
      if (consultOpen) { setConsultOpen(false); return true; }
      if (summaryOpen) { setSummaryOpen(false); return true; }
      if (shareOpen) { setShareOpen(false); return true; }
      if (recommendedPlanOpen) { setRecommendedPlanOpen(false); return true; }
      if (expiredShareOpen) { setExpiredShareOpen(false); return true; }
      if (resumePlanOpen) { setResumePlanOpen(false); return true; }
      if (roomSheetOpen) { setRoomSheetOpen(false); return true; }
      if (mobileGuideOpen) { setMobileGuideOpen(false); return true; }
      if (focusProductId) { setFocusProductId(null); return true; }
      return false;
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const isEditableTarget = target?.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target?.tagName ?? "");

      if (event.key === "Escape") {
        if (closeTopmostOverlay()) event.preventDefault();
        return;
      }
      if (isEditableTarget || target?.tagName === "BUTTON" || target?.closest("[role='dialog']")) return;
      if (event.key === "Home") {
        if (sceneIndex !== 0) {
          event.preventDefault();
          changeScene(0, "fade", "up");
        }
        return;
      }
      const direction = getSpatialDirectionForKey(event.key);
      if (!direction || !getSpatialTarget(currentScene.id, direction)) return;
      event.preventDefault();
      moveSpatially(direction);
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [bookingCancelConfirmOpen, bookingManageOpen, bookingOpen, consultOpen, currentScene.id, expiredShareOpen, focusProductId, mobileGuideOpen, moveSpatially, recommendedPlanOpen, resumePlanOpen, roomSheetOpen, sceneIndex, shareOpen, summaryOpen]);

  const handleTouchStart = (event: React.TouchEvent<HTMLElement>) => {
    if (event.target instanceof Element && event.target.closest(".rental-panel")) {
      touchStartRef.current = null;
      return;
    }
    if (event.touches.length !== 1) return;
    const touch = event.touches[0];
    touchStartRef.current = { x: touch.clientX, y: touch.clientY, target: event.target };
  };

  const handleTouchEnd = (event: React.TouchEvent<HTMLElement>) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start || !event.changedTouches.length) return;
    if (start.target instanceof Element && start.target.closest(".rental-panel, button, input, [role='tab']")) return;
    const touch = event.changedTouches[0];
    const deltaX = touch.clientX - start.x;
    const deltaY = touch.clientY - start.y;
    const threshold = 46;
    if (Math.max(Math.abs(deltaX), Math.abs(deltaY)) < threshold) return;

    if (Math.abs(deltaX) > Math.abs(deltaY) && sceneIndex >= verticalScenes - 1) {
      moveSpatially(deltaX < 0 ? "left" : "right");
      return;
    }
    if (sceneIndex <= verticalScenes - 1) moveSpatially(deltaY < 0 ? "down" : "up");
  };

  const submitConsultation = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!bookingDate || !bookingTime || !consentAgreed || createConsultation.isPending) return;
    const [hour, minute] = bookingTime.split(":").map(Number);
    const preferredAt = new Date(bookingDate);
    preferredAt.setHours(hour, minute, 0, 0);
    createConsultation.mutate({
      name: customerName.trim(),
      phone: customerPhone.trim(),
      preferredAt: preferredAt.toISOString(),
      timezone: "Asia/Seoul",
      planJson: {
        productIds: selectedProducts.map((product) => product.id),
        monthlyTotal: totalMonthlyFee,
        term,
        budget,
      },
      sourceToken: sharedToken || undefined,
      preferredChannel: "phone",
      marketingConsent,
      consent: true,
    });
  };

  const transitionDuration = prefersReducedMotion ? 0 : isMobileViewport ? 0.36 : 0.56;
  const motionOffset = prefersReducedMotion ? { x: 0, y: 0 } : {
    x: transitionDirection === "left" ? -26 : transitionDirection === "right" ? 26 : 0,
    y: transitionDirection === "up" ? -20 : transitionDirection === "down" ? 20 : 0,
  };
  const sceneMotion = transitionMode === "fade"
    ? { initial: { opacity: 0, x: motionOffset.x, y: motionOffset.y }, animate: { opacity: 1, x: 0, y: 0 }, exit: { opacity: 0, x: -motionOffset.x * 0.55, y: -motionOffset.y * 0.55 }, transition: { duration: transitionDuration, ease: [0.23, 1, 0.32, 1] as const } }
    : {
        initial: { opacity: 0, y: currentScene.direction === "vertical" ? 30 : 0, x: currentScene.direction === "side" ? 36 : 0 },
        animate: { opacity: 1, y: 0, x: 0 },
        exit: { opacity: 0, y: currentScene.direction === "vertical" ? -24 : 0, x: currentScene.direction === "side" ? -30 : 0 },
        transition: { duration: transitionDuration, ease: [0.23, 1, 0.32, 1] as const },
      };

  const spatialActions = (() => {
    const actions: Array<{ direction: SpatialDirection; label: string; hint: string }> = [];
    if (currentScene.id === "exterior") actions.push({ direction: "down", label: "현관", hint: "문 안으로" });
    if (currentScene.id === "entry") actions.push({ direction: "up", label: "외관", hint: "다시 보기" }, { direction: "down", label: "확장 거실", hint: "다음 공간" });
    if (currentScene.id === "living") actions.push({ direction: "left", label: "큰방", hint: "휴식 공간" }, { direction: "right", label: "욕실", hint: "케어 공간" }, { direction: "down", label: "주방", hint: "물·조리" });
    if (currentScene.id === "bedroom") actions.push({ direction: "right", label: "확장 거실", hint: "거실로" });
    if (currentScene.id === "bathroom") actions.push({ direction: "left", label: "확장 거실", hint: "거실로" }, { direction: "right", label: "주방", hint: "물·조리" });
    if (currentScene.id === "kitchen") actions.push({ direction: "left", label: "욕실", hint: "케어 공간" }, { direction: "up", label: "확장 거실", hint: "거실로" });
    return actions;
  })();

  const spatialIcon = (direction: SpatialDirection) => {
    if (direction === "left") return <ArrowLeft size={19} />;
    if (direction === "right") return <ArrowRight size={19} />;
    if (direction === "up") return <ArrowUp size={19} />;
    return <ArrowDown size={19} />;
  };

  return (
    <main className={`home-tour scene-is-${currentScene.id}`} onWheel={handleWheel} onTouchStart={handleTouchStart} onTouchEnd={handleTouchEnd}>
      <div className="paper-noise" aria-hidden="true" />

      <header className="tour-header">
        {isAdminPreview && <span className="admin-preview-chip"><span /> 관리자 초안 미리보기</span>}
        <button className="brand-lockup" onClick={() => changeScene(0, "fade", "up")} aria-label="처음 장면으로 이동">
          <img src="/manus-storage/rental-logo_40f77fff.png" alt="우리집 렌탈 가이드" className="brand-mark" />
          <span><strong>우리집</strong><em>RENTAL GUIDE</em></span>
        </button>
        <div className="header-actions">
          <span className="visit-label"><MapPin size={14} /> TOUR {currentScene.number} / {String(scenes.length).padStart(2, "0")} · {currentScene.label}</span>
          <button className="help-button" onClick={() => currentScene.id === "exterior" ? setShowExteriorHints((shown) => !shown) : moveRoom("living")} aria-label={currentScene.id === "exterior" ? "외관 장면의 발견 힌트 보기" : "확장 거실로 바로가기"}><ArrowRight size={18} /></button>
        </div>
      </header>

      <div className="scene-meter" aria-label="공간 탐색 진행도"><span>{currentScene.number}</span><div><i style={{ width: progress }} /></div><span>{String(verticalScenes).padStart(2, "0")}</span></div>
      <nav className="tour-map" aria-label="집 공간 탐색 지도">
        {scenes.map((scene, index) => <button key={scene.id} className={scene.id === currentScene.id ? "active" : ""} onClick={() => changeScene(index, "fade", index >= sceneIndex ? "down" : "up")}><span>{scene.number}</span><b>{scene.label}</b>{scene.id in roomSelectionCounts && roomSelectionCounts[scene.id as Product["room"]] > 0 && <i>{roomSelectionCounts[scene.id as Product["room"]]}</i>}</button>)}
      </nav>

      <AnimatePresence mode="wait" initial={false}>
        <motion.section key={currentScene.id} className={`scene-frame scene-${currentScene.id} ${isProductBackdropScene ? "has-product-backdrop" : ""} ${roomProducts.length ? "has-markers" : ""} ${isScenePanning ? "is-scene-panning" : ""}`} initial={sceneMotion.initial} animate={sceneMotion.animate} exit={sceneMotion.exit} transition={sceneMotion.transition} onPointerDown={beginScenePan} onPointerMove={updateScenePan} onPointerUp={endScenePan} onPointerCancel={endScenePan} onLostPointerCapture={endScenePan}>
          <div className="scene-image" style={{ backgroundImage: `url(${currentScene.image})`, backgroundPosition: `calc(50% + ${scenePan.x}px) calc(50% + ${scenePan.y}px)` }} />
          {(scenePanLimits.x > 2 || scenePanLimits.y > 2) && <span className="scene-pan-hint" aria-hidden="true"><b>↔</b> 빈 곳을 드래그해 주변 보기</span>}
          {!sceneImageReady && (
            <div className="scene-loading" role="status" aria-live="polite">
              <span className="scene-loading-spinner" aria-hidden="true" />
              <span>다음 공간을 준비하고 있어요</span>
            </div>
          )}
          <div className="scene-wash" aria-hidden="true" />
          {isProductBackdropScene && currentScene.id !== "living" && (
            <div className={`product-background product-background-${currentScene.id}`} aria-hidden="true">
              {roomProducts.map((product) => {
                const productStyle = { left: product.position.left, top: product.position.top, "--product-size": product.size } as CSSProperties;
                return <img key={product.id} src={product.image} alt="" className={`background-product background-product-${product.id}`} style={productStyle} />;
              })}
            </div>
          )}
          <div className="frame-corner corner-top" aria-hidden="true" /><div className="frame-corner corner-bottom" aria-hidden="true" />

          <div className="scene-copy">
            <p className="scene-eyebrow"><span>{currentScene.number}</span> {currentScene.label}</p>
            <h1>{currentScene.title.split("\n").map((line) => <span key={line}>{line}</span>)}</h1>
            <p className="scene-description">{currentScene.description}</p>
            <p className="scene-route-copy"><span>{currentScene.number} / {currentScene.label}</span><i>→</i><strong>{nextConnection}</strong></p>
            <p className="mobile-gesture-hint">{currentScene.direction === "vertical" ? "화살표를 누르거나 위·아래로 밀어 이동" : "화면 가장자리 화살표 또는 좌·우로 밀어 이동"}</p>
            <p className="keyboard-gesture-hint"><kbd>← ↑ ↓ →</kbd><span>방 이동</span><kbd>Home</kbd><span>처음으로</span><kbd>Esc</kbd><span>닫기</span></p>
          </div>

          {currentScene.id === "exterior" && showExteriorHints && (
            <>
              <button className="threshold-discovery" onClick={() => moveRoom("living")} aria-label="실내 거실의 렌탈 가전 발견하기"><span className="threshold-pulse" aria-hidden="true"><i /></span><span><small>실내에서 발견</small><b>거실 공기 케어</b></span></button>
              <button className="arrival-hint" onClick={() => moveRoom("living")} aria-label="확장 거실의 제품 둘러보기">
                <span className="arrival-pulse" aria-hidden="true"><i /></span><span><small>다음 공간의 발견</small><b>거실 렌탈 가전 03</b></span><ArrowUpRight size={16} />
              </button>
            </>
          )}

          {roomProducts.length > 0 && (
            <div className="appliance-stage" style={{ left: `${markerFrame.left + scenePan.x}px`, top: `${markerFrame.top + scenePan.y}px`, width: `${markerFrame.width}px`, height: `${markerFrame.height}px` }} aria-label={`${currentScene.label} 렌탈 제품`}>
              {roomProducts.map((product) => {
                const isSelected = selectedIds.includes(product.id);
                const positionStyle = { left: product.position.left, top: product.position.top, "--product-size": product.size } as CSSProperties;
                return (
                  <button
                    key={product.id}
                    className={`appliance-card appliance-${product.id} ${isSelected ? "selected" : ""} ${focusProductId === product.id ? "focused" : ""}`}
                    style={positionStyle}
                    onClick={() => toggleProduct(product)}
                    onFocus={() => setFocusProductId(product.id)}
                    aria-pressed={isSelected}
                    aria-label={`${product.name}: ${isSelected ? "선택 해제" : "렌탈 플랜에 담기"}`}
                  >
                    <img src={product.image} alt="" className="appliance-image" />
                    <span className="appliance-marker"><Plus size={14} strokeWidth={2.7} /></span>
                    <span className="appliance-category-tag">{product.placementLabel ?? product.category}</span>
                    <span className="product-tooltip">
                      <span className="tooltip-title"><b>{product.category}</b><strong>{product.name}</strong></span>
                      <span className="tooltip-spec"><i />{product.specs[0]}</span>
                      <span className="tooltip-spec"><i />{product.specs[1]}</span>
                      <span className="tooltip-price"><small>예상 월 렌탈료</small><b>{formatRentalPrice(product, term)}</b></span>
                      <span className="tooltip-action">{isSelected ? "선택 해제" : "렌탈 플랜에 담기"} <ArrowUpRight size={13} /></span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          <nav className="spatial-nav" aria-label="인접 공간으로 이동">
            {spatialActions.map((action) => (
              <button
                key={action.direction}
                className={`spatial-link spatial-link-${action.direction}`}
                onClick={() => moveSpatially(action.direction)}
                aria-label={`${action.label} 방향으로 이동`}
              >
                <span className="spatial-link-icon">{spatialIcon(action.direction)}</span>
                <span className="spatial-link-copy"><small>{action.hint}</small><b>{action.label}</b></span>
              </button>
            ))}
            {spatialActions.some((action) => action.direction === "left" || action.direction === "right") && <span className="spatial-swipe-hint" aria-hidden="true"><i /><span>SWIPE</span><i /></span>}
          </nav>
          {roomProducts.length > 0 && (
            <button className="mobile-room-products" onClick={() => setRoomSheetOpen(true)}><Sparkles size={15} /> 이 방의 가전 {roomProducts.length}개 <ChevronRight size={15} /></button>
          )}
        </motion.section>
      </AnimatePresence>

      <aside
        className={`rental-panel panel-interactive ${focusedProduct ? "is-open" : ""} ${focusedProduct && Number.parseFloat(focusedProduct.position.left) >= 60 ? "panel-left" : ""} ${isPanelDragging ? "is-dragging" : ""}`}
        style={{ "--panel-x": `${panelOffset.x}px`, "--panel-y": `${panelOffset.y}px`, "--panel-scale": panelScale, width: `${panelSize.width}px`, height: panelSize.height ? `${panelSize.height}px` : undefined } as CSSProperties}
        aria-label="렌탈 플래너"
      >
        {focusedProduct ? (
          <>
            <div className="panel-head" role="group" aria-label="헤더를 드래그해서 제품 설계 보드 이동" onPointerDown={beginPanelDrag} onPointerMove={updatePanelDrag} onPointerUp={endPanelDrag} onPointerCancel={endPanelDrag} onLostPointerCapture={endPanelDrag}>
              <div className="panel-drag-handle"><span className="panel-kicker"><Sparkles size={14} /> 제품 설계 보드</span></div>
              <div className="panel-head-actions" onPointerDown={(event) => { event.stopPropagation(); endPanelDrag(); }}><button type="button" onClick={(event) => { event.stopPropagation(); setPanelScale((value) => Math.max(.88, Number((value - .06).toFixed(2)))); }} aria-label="제품 설계 보드 축소"><Minimize2 size={15} /></button><button type="button" onClick={(event) => { event.stopPropagation(); setPanelScale((value) => Math.min(1.16, Number((value + .06).toFixed(2)))); }} aria-label="제품 설계 보드 확대"><Maximize2 size={15} /></button><button type="button" onClick={(event) => { event.stopPropagation(); resetPanelLayout(); }} aria-label="제품 설계 보드 위치와 크기 초기화"><RotateCcw size={15} /></button><button type="button" onClick={(event) => { event.stopPropagation(); setFocusProductId(null); }} aria-label="제품 정보 닫기"><X size={17} /></button></div>
            </div>
            <div className="panel-resize-handle" onPointerDown={beginPanelResize} onPointerMove={updatePanelDrag} onPointerUp={endPanelDrag} onPointerCancel={endPanelDrag} role="slider" aria-label="제품 설계 보드 크기 조절" aria-valuemin={260} aria-valuemax={560} />
            <div className="panel-content-interactive" onPointerDown={(event) => event.stopPropagation()} onDragStart={(event) => event.preventDefault()}>
            <div className="panel-context"><span>{summaryRoomLabels[focusedProduct.room]} · 제품 #{String(products.findIndex((product) => product.id === focusedProduct.id) + 1).padStart(2, "0")}</span><b className={selectedIds.includes(focusedProduct.id) ? "is-selected" : ""}>{selectedIds.includes(focusedProduct.id) ? "플랜에 담김" : "검토 중"}</b></div>
            <div className="product-summary"><div className="mini-product-icon"><House size={18} /></div><div><p>{focusedProduct.category}</p><h2>{focusedProduct.name}</h2><span>{focusedProduct.model}</span></div></div>
            <div className="panel-snapshot"><span>핵심 사양</span><b>{focusedProduct.specs[0]}</b><b>{focusedProduct.specs[1]}</b>{focusedProduct.description && <p className="product-detail-description">{focusedProduct.description}</p>}<span>예상 월 렌탈료 <strong>{formatRentalPrice(focusedProduct, term)}</strong></span></div>
            {(focusedProduct.manufacturerModelNumber || formatPower(focusedProduct) || focusedProduct.installationConditions) && <div className="product-detail-specs"><span>제품 상세 스펙</span>{focusedProduct.manufacturerModelNumber && <p><small>제조사 모델번호</small><b>{focusedProduct.manufacturerModelNumber}</b></p>}{formatPower(focusedProduct) && <p><small>소비전력</small><b>{formatPower(focusedProduct)}</b></p>}{focusedProduct.installationConditions && <p><small>설치 조건</small><b>{focusedProduct.installationConditions}</b></p>}</div>}
            {comparableProducts.length > 1 && <section className="model-compare"><div className="model-compare-heading"><span>같은 카테고리 모델 비교</span><small>{comparableProducts.length}개 모델</small></div><div className="model-compare-filter" role="group" aria-label="추천 모델 필터"><button type="button" className={badgeFilter === "all" ? "is-active" : ""} onClick={() => setBadgeFilter("all")}>전체</button><button type="button" className={badgeFilter === "추천" ? "is-active" : ""} onClick={() => setBadgeFilter("추천")}>추천만</button><button type="button" className={badgeFilter === "베스트" ? "is-active" : ""} onClick={() => setBadgeFilter("베스트")}>베스트만</button></div><div className="model-compare-sort" role="group" aria-label="모델 비교 정렬"><button type="button" className={compareSort === "default" ? "is-active" : ""} onClick={() => setCompareSort("default")}>기본</button><button type="button" className={compareSort === "price-asc" ? "is-active" : ""} onClick={() => setCompareSort("price-asc")}>요금 ↑</button><button type="button" className={compareSort === "price-desc" ? "is-active" : ""} onClick={() => setCompareSort("price-desc")}>요금 ↓</button><button type="button" className={compareSort === "power-asc" ? "is-active" : ""} onClick={() => setCompareSort("power-asc")}>전력 ↑</button><button type="button" className={compareSort === "power-desc" ? "is-active" : ""} onClick={() => setCompareSort("power-desc")}>전력 ↓</button></div><div className="model-compare-grid">{sortedComparableProducts.length ? sortedComparableProducts.map((product) => <button type="button" key={product.id} className={`model-compare-card ${product.id === focusedProduct.id ? "is-current" : ""}`} onClick={() => setFocusProductId(product.id)}><span className="model-compare-image-wrap"><img src={product.image} alt="" />{product.badge && <b className={`model-badge badge-${product.badge === "베스트" ? "best" : "recommended"}`}>{product.badge}</b>}</span><span><small>{product.model}</small><strong>{product.name}</strong><em>{formatRentalPrice(product, term)}</em>{formatPower(product) && <small>소비전력 {formatPower(product)}</small>}</span><span className="model-compare-details"><small>모델번호</small><b>{product.manufacturerModelNumber ?? "미등록"}</b><small>설치 조건</small><b>{product.installationConditions ?? "상담 시 확인"}</b></span><i>{product.id === focusedProduct.id ? "현재" : "보기"}</i></button>) : <p className="model-compare-empty">선택한 배지에 해당하는 모델이 없습니다.</p>}</div></section>}
            {focusedProduct.room === "bathroom" && <div className="bathroom-install-note"><MapPin size={14} /><span><b>{focusedProduct.id === "bidet" ? "변기 일체형 위생 케어" : "세면·샤워 동선의 설치 제안"}</b><small>{focusedProduct.id === "bidet" ? "현재 변기 위치에서 비데 케어를 검토하세요." : "현장 상담에서 배관·배수 환경을 확인해 주세요."}</small></span></div>}
            <section className="option-section"><div className="option-heading"><span>01</span><h3>이용 기간</h3><small>약정 기준</small></div><div className="option-grid">{terms.map((item) => <button key={item} className={term === item ? "active" : ""} onClick={() => setTerm(item)}>{term === item && <Check size={13} />}{item}</button>)}</div></section>
            <section className="option-section"><div className="option-heading"><span>02</span><h3>월 희망 가격대</h3><small>최대</small></div><div className="option-grid">{budgets.map((item) => <button key={item} className={budget === item ? "active" : ""} onClick={() => setBudget(item)}>{budget === item && <Check size={13} />}{item}</button>)}</div></section>
            <button className={`selection-toggle ${selectedIds.includes(focusedProduct.id) ? "active" : ""}`} onClick={() => toggleProduct(focusedProduct)}>{selectedIds.includes(focusedProduct.id) ? <><Check size={16} /> 플랜에서 선택 완료</> : <><Plus size={16} /> 플랜에 추가하기</>}</button>
            <div className="panel-assurance"><span><CircleCheck size={13} /> 조건은 자동 저장됩니다</span><span><Clock3 size={13} /> 정확한 월 요금은 상담 시 확인</span></div>
            </div>
          </>
        ) : (
          <div className="empty-panel"><span className="empty-panel-number">{currentScene.number}</span><div className="empty-panel-line" /><h2>공간을 따라<br />제품을 만나세요.</h2><p>제품 이미지에 마우스를 올리면 스펙과 <b>예상 렌탈료</b>를 확인할 수 있어요.</p><div className="quick-plan-list"><span>처음이라면, 추천 플랜</span>{planRecommendations.slice(0, 2).map((recommendation) => <button key={recommendation.id} onClick={() => applyRecommendation(recommendation)}><Sparkles size={13} /><b>{recommendation.title}</b><ArrowRight size={13} /></button>)}</div></div>
        )}
      </aside>

      <footer className={`rental-planner ${selectedProducts.length ? "has-product" : ""}`}>
        <div className="planner-status"><span className="planner-dot" /><span><small>{planPersistenceActive ? "자동 저장" : "플랜 준비"}</small><b>내 렌탈 플랜</b></span></div>
        <div className="planner-summary" aria-label={`선택한 제품 ${selectedProductCount}개`}>{selectedProducts.length ? <><small>선택 제품 {String(selectedProductCount).padStart(2, "0")}개</small><b>월 {formattedTotalMonthlyFee}원~</b></> : <><small>제품을 선택해 보세요</small><b>나에게 맞는 렌탈 플랜</b></>}</div>
        {selectedProducts.length > 0 && <div className="planner-product-mini">{selectedProducts.slice(0, 2).map((product) => <span key={product.id}>{product.category}</span>)}{selectedProducts.length > 2 && <span>+{selectedProducts.length - 2}</span>}</div>}
        {planNotice && <p className="planner-notice" role="status"><Check size={12} /> {planNotice}</p>}
        <button className="planner-action" disabled={!selectedProducts.length} onClick={() => { setSummaryRoom("all"); setSummaryOpen(true); }}>{selectedProducts.length ? "플랜 검토" : "제품 둘러보기"}<ArrowRight size={16} /></button>
      </footer>

      <Sheet open={roomSheetOpen} onOpenChange={setRoomSheetOpen}>
        <SheetContent side="bottom" className="room-product-sheet">
          <SheetHeader className="room-sheet-header"><span>{currentScene.number} / {currentScene.label}</span><SheetTitle>이 공간의 가전을 살펴보세요.</SheetTitle><SheetDescription>원하는 제품을 탭해 플랜에 바로 담을 수 있습니다.</SheetDescription></SheetHeader>
          <div className="room-sheet-products">{roomProducts.map((product) => {
            const isSelected = selectedIds.includes(product.id);
            return <button key={product.id} className={isSelected ? "is-selected" : ""} onClick={() => selectRoomSheetProduct(product)}><img src={product.image} alt="" /><span><small>{product.category}</small><b>{product.name}</b><em>{product.price}</em></span><i>{isSelected ? <Check size={16} /> : <Plus size={16} />}</i></button>;
          })}</div>
          <SheetFooter className="room-sheet-footer"><SheetClose asChild><button>공간으로 돌아가기 <ChevronRight size={16} /></button></SheetClose></SheetFooter>
        </SheetContent>
      </Sheet>

      <Dialog open={mobileGuideOpen} onOpenChange={setMobileGuideOpen}>
        <DialogContent className="mobile-guide-dialog" showCloseButton={false}>
          <DialogHeader><p>OUR HOME TOUR</p><DialogTitle>집을 걸으며,<br />필요한 가전을 찾아보세요.</DialogTitle><DialogDescription>한 장면씩 천천히 살펴보고 마음에 드는 제품을 플랜에 담아보세요.</DialogDescription></DialogHeader>
          <div className="mobile-guide-steps"><span><b>01</b><i>↕</i><strong>위·아래로 이동</strong><small>현관에서 거실까지</small></span><span><b>02</b><i>↔</i><strong>좌·우로 방 이동</strong><small>거실에서 다른 방까지</small></span><span><b>03</b><i>＋</i><strong>제품을 탭해 선택</strong><small>내 렌탈 플랜에 담기</small></span></div>
          <button className="guide-start" onClick={() => { window.localStorage.setItem("rental-tour-mobile-guide", "seen"); setMobileGuideOpen(false); }}>투어 시작하기 <ArrowRight size={17} /></button>
        </DialogContent>
      </Dialog>

      <Dialog open={resumePlanOpen} onOpenChange={setResumePlanOpen}>
        <DialogContent className="consult-dialog resume-plan-dialog"><DialogHeader className="consult-title"><p>CONTINUE YOUR PLAN</p><DialogTitle>지난 렌탈 플랜을<br />이어볼까요?</DialogTitle><DialogDescription>브라우저에 임시로 저장된 선택 내용입니다. 언제든 제품을 다시 바꾸거나 비울 수 있어요.</DialogDescription></DialogHeader>{savedPlan && <div className="resume-plan-summary"><span><small>선택 제품</small><b>{savedPlan.productIds.map((id) => products.find((product) => product.id === id)?.category).join(" · ")}</b></span><span><small>약정·희망 가격대</small><b>{savedPlan.term} · {savedPlan.budget}</b></span></div>}<button className="dialog-primary" onClick={resumeSavedPlan}>이 플랜 이어보기 <ArrowRight size={17} /></button><button className="new-plan-button" onClick={discardSavedPlan}>새 플랜으로 시작하기</button></DialogContent>
      </Dialog>

      <Dialog open={summaryOpen} onOpenChange={setSummaryOpen}>
        <DialogContent className="consult-dialog summary-dialog">
          <DialogHeader className="consult-title"><p>RENTAL PLAN REVIEW</p><DialogTitle>신청 전, 선택한<br />렌탈 플랜을 확인해 주세요.</DialogTitle><DialogDescription>제품과 약정 조건을 확인한 뒤 상담 정보를 남길 수 있습니다.</DialogDescription></DialogHeader>
          <div className="summary-tabs" role="tablist" aria-label="방별 선택 제품">
            {summaryTabs.map((room) => <button key={room} role="tab" aria-selected={summaryRoom === room} className={summaryRoom === room ? "active" : ""} onClick={() => setSummaryRoom(room)}>{summaryRoomLabels[room]} <b>{room === "all" ? selectedProducts.length : selectedProducts.filter((product) => product.room === room).length}</b></button>)}
          </div>
          <div className="summary-product-list">{summaryProducts.map((product) => <div key={product.id} className="summary-product"><img src={product.image} alt="" /><span><small>{summaryRoomLabels[product.room]} · {product.category}</small><b>{product.name}</b><em>{product.price}</em></span><button onClick={() => removeProduct(product.id)} aria-label={`${product.name} 선택 취소`}><X size={14} /><small>선택 취소</small></button></div>)}</div>
          <div className="summary-conditions"><span><small>약정 기간</small><b>{term}</b></span><span><small>희망 가격대</small><b>{budget}</b></span><span className="summary-total"><small>총 예상 월 렌탈료</small><b>월 {formattedTotalMonthlyFee}원~</b></span></div>
          <div className="summary-assurance"><span><CircleCheck size={13} /><b>선택 조건 자동 저장</b><small>이 브라우저에서 이어볼 수 있어요.</small></span><span><Clock3 size={13} /><b>상담 전까지 자유롭게 변경</b><small>제품·약정·가격대를 다시 조정할 수 있어요.</small></span></div>
          <p className={`budget-fit ${budgetFit.state}`}><span>{budgetFit.state === "good" ? <Check size={13} /> : <Sparkles size={13} />}</span>{budgetFit.label}</p>
          <section className="summary-recommendations"><div><span>다른 추천 플랜</span><small>한 번에 구성하고 비교해 보세요.</small></div><div>{planRecommendations.filter((recommendation) => !recommendation.productIds.every((id) => selectedIds.includes(id))).map((recommendation) => <button key={recommendation.id} onClick={() => applyRecommendation(recommendation)}><b>{recommendation.title}</b><span>{recommendation.productIds.map((id) => products.find((product) => product.id === id)?.category).join(" · ")}</span><ArrowRight size={13} /></button>)}</div></section>
          <button className="plan-share-launch" onClick={openShareDialog}><Share2 size={16} /> 이 렌탈 플랜 공유하기</button>
          <button className="summary-reset" onClick={clearPlan}><RotateCcw size={14} /> 플랜 비우기</button>
          <button className="dialog-primary" onClick={() => { setBookingPurpose("initial"); setSummaryOpen(false); setBookingOpen(true); }}>통화 시간 선택하기 <ArrowRight size={17} /></button>
        </DialogContent>
      </Dialog>

      <Dialog open={shareOpen} onOpenChange={setShareOpen}>
        <DialogContent className="consult-dialog plan-share-dialog">
          <DialogHeader className="consult-title"><p>SHARE RENTAL PLAN</p><DialogTitle>내 렌탈 플랜을<br />함께 살펴보세요.</DialogTitle><DialogDescription>링크를 열면 선택한 제품과 약정 조건, 월 합산 요금을 그대로 확인할 수 있습니다.</DialogDescription></DialogHeader>
          <div className="kakao-preview-card"><span className="preview-brand">우리집 RENTAL GUIDE</span><b>함께 살펴보는<br />렌탈 추천 플랜</b><p>{shareText}</p><small>{SHARE_BRAND_MESSAGE}</small></div>
          <div className="share-plan-preview"><span><small>선택 제품</small><b>{selectedProducts.map((product) => product.category).join(" · ")}</b></span><span><small>약정·예상 월 요금</small><b>{term} · 월 {formattedTotalMonthlyFee}원~</b></span></div>
          <label className="share-link-field"><span>7일 후 자동 만료되는 단축 링크</span><input readOnly value={planShareUrl || "단축 링크를 준비하고 있습니다."} aria-label="렌탈 플랜 공유 링크" /></label>
          {shortLinkExpiry && <p className="share-expiry">보안을 위해 {shortLinkExpiry.toLocaleDateString("ko-KR", { month: "long", day: "numeric" })}에 링크가 만료됩니다.</p>}
          <div className="share-actions"><button className="share-kakao-button" onClick={shareToKakao} disabled={createShortLink.isPending}><Share2 size={17} /> 카카오톡으로 공유</button><button className="share-copy-button" onClick={copyShareLink} disabled={createShortLink.isPending}><Copy size={16} /> 링크 복사</button></div>
          {shareFeedback && <p className="share-feedback" role="status"><Check size={14} /> {shareFeedback}</p>}
        </DialogContent>
      </Dialog>

      <Dialog open={recommendedPlanOpen} onOpenChange={setRecommendedPlanOpen}>
        <DialogContent className="consult-dialog recommended-plan-dialog"><DialogHeader className="consult-title"><p>RECOMMENDED RENTAL PLAN</p><DialogTitle>추천 플랜을<br />함께 살펴보세요.</DialogTitle><DialogDescription>{SHARE_BRAND_MESSAGE}</DialogDescription></DialogHeader><div className="recommendation-summary"><span><small>추천 제품</small><b>{selectedProducts.map((product) => product.category).join(" · ")}</b></span><span><small>약정·예상 월 요금</small><b>{term} · 월 {formattedTotalMonthlyFee}원~</b></span></div><button className="dialog-primary" onClick={() => setRecommendedPlanOpen(false)}>이 추천 플랜으로 둘러보기 <ArrowRight size={17} /></button><button className="new-plan-button" onClick={startNewPlan}>내 플랜 새로 구성하기</button></DialogContent>
      </Dialog>

      <Dialog open={expiredShareOpen} onOpenChange={setExpiredShareOpen}>
        <DialogContent className="consult-dialog expired-plan-dialog"><DialogHeader className="consult-title"><p>EXPIRED SHARE LINK</p><DialogTitle>공유 링크가<br />만료되었어요.</DialogTitle><DialogDescription>보안을 위해 공유 플랜 링크는 발급 후 7일이 지나면 자동으로 만료됩니다.</DialogDescription></DialogHeader><button className="dialog-primary" onClick={startNewPlan}>내 플랜 새로 구성하기 <ArrowRight size={17} /></button></DialogContent>
      </Dialog>

      <Dialog open={bookingOpen} onOpenChange={setBookingOpen}>
        <DialogContent className="consult-dialog booking-dialog">
          <DialogHeader className="consult-title"><p>{bookingPurpose === "reschedule" ? "RESCHEDULE CALL" : "CALL RESERVATION"}</p><DialogTitle>{bookingPurpose === "reschedule" ? <>통화 가능한 시간으로<br />예약을 변경하세요.</> : <>편안한 시간에<br />통화 상담을 예약하세요.</>}</DialogTitle><DialogDescription>선택하신 제품과 조건을 기준으로 담당자가 예약 시간에 연락드립니다.</DialogDescription></DialogHeader>
          <div className="booking-plan-strip"><span>{selectedProducts.length}개 제품</span><i /><span>월 합산 {formattedTotalMonthlyFee}원~</span></div>
          <div className="booking-assurance"><CircleCheck size={13} /><span><b>예약 후에도 날짜·시간을 변경하거나 취소할 수 있어요.</b><small>예약 관리 화면에서 언제든 조정할 수 있습니다.</small></span></div>
          <section className="booking-section"><div className="booking-section-title"><span>01</span><h3>통화 가능한 날짜</h3><b>{bookingDateLabel}</b></div><Calendar mode="single" selected={bookingDate} onSelect={setBookingDate} disabled={{ before: new Date() }} className="booking-calendar" /></section>
          <section className="booking-section"><div className="booking-section-title"><span>02</span><h3>통화 가능한 시간</h3><b>{bookingTime}</b></div><div className="time-slot-grid">{bookingTimes.map((time) => <button key={time} className={bookingTime === time ? "active" : ""} onClick={() => setBookingTime(time)}>{bookingTime === time && <Check size={12} />}{time}</button>)}</div></section>
          <button className="dialog-primary" disabled={!bookingDate || !bookingTime} onClick={() => { setBookingOpen(false); if (bookingPurpose === "reschedule") { setBookingManageNotice("예약 통화 시간이 변경되었어요."); setBookingManageOpen(true); } else { setConsultOpen(true); } }}>{bookingPurpose === "reschedule" ? "변경 내용 저장하기" : "이 시간으로 상담 정보 입력"} <ArrowRight size={17} /></button>
        </DialogContent>
      </Dialog>

      <Dialog open={consultOpen} onOpenChange={setConsultOpen}>
        <DialogContent className="consult-dialog" showCloseButton={!consultSent}>
          {consultSent ? (
            bookingCancelled ? (
              <div className="sent-state"><div className="sent-check cancelled"><X size={29} /></div><DialogTitle>예약을 취소했어요.</DialogTitle><DialogDescription>선택하신 제품의 상담 통화 예약이 취소되었습니다. 필요할 때 다시 새로운 상담 시간을 선택할 수 있어요.</DialogDescription><div className="booking-confirm cancelled"><small>취소된 예약</small><b>{bookingDateLabel} · {bookingTime}</b></div><DialogClose asChild><button className="dialog-primary">홈 투어 계속하기 <ArrowRight size={17} /></button></DialogClose></div>
            ) : (
              <div className="sent-state">
                <div className="sent-check"><CircleCheck size={29} /></div>
                <DialogTitle>상담 요청을 준비했어요.</DialogTitle>
                <DialogDescription><b>{customerName}</b>님이 선택하신 {selectedProducts.length}개 제품과 조건을 확인한 뒤, 담당자가 연락드릴 예정입니다.</DialogDescription>
                <div className="request-card"><span>{selectedProducts.map((product) => product.category).join(" · ")}</span><i /><span>{term}</span><i /><span>월 합산 {formattedTotalMonthlyFee}원~</span></div>
                <div className="booking-confirm"><small>예약 통화 시간</small><b>{bookingDateLabel} · {bookingTime}</b></div>
                
                {portalToken && (
                  <div style={{ marginTop: '10px', padding: '12px', background: '#f8f2e9', border: '1px solid #dfd2c2', textAlign: 'left' }}>
                    <small style={{ display: 'block', color: '#8a644c', fontSize: '9px', fontWeight: 600, marginBottom: '5px' }}>나의 상담 및 설치 준비 현황 링크 (30일 유효)</small>
                    <div style={{ display: 'flex', gap: '6px' }}>
                      <input
                        readOnly
                        value={`${window.location.origin}/my-consultation/${portalToken}`}
                        style={{ flex: 1, padding: '5px 8px', fontSize: '10px', background: '#fff', border: '1px solid #d8c6b4' }}
                      />
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(`${window.location.origin}/my-consultation/${portalToken}`);
                          setCopiedPortalLink(true);
                          setTimeout(() => setCopiedPortalLink(false), 2500);
                        }}
                        style={{ padding: '5px 9px', background: '#d46f3a', color: '#fff', border: 'none', fontSize: '10px', cursor: 'pointer', whiteSpace: 'nowrap' }}
                      >
                        {copiedPortalLink ? "복사완료" : "링크 복사"}
                      </button>
                    </div>
                  </div>
                )}

                <button className="manage-booking-button" onClick={() => setBookingManageOpen(true)}>예약 날짜·시간 관리 <ChevronRight size={16} /></button>
                <DialogClose asChild><button className="dialog-primary">홈 투어 계속하기 <ArrowRight size={17} /></button></DialogClose>
              </div>
            )
          ) : (
            <>
              <DialogHeader className="consult-title"><p>RENTAL CONSULTATION</p><DialogTitle>선택한 {selectedProducts.length}개 제품의<br />상담을 신청할까요?</DialogTitle><DialogDescription>검토하신 조건을 바탕으로 렌탈 가능 상품과 월 요금을 안내해 드립니다.</DialogDescription></DialogHeader>
              <div className="dialog-plan-summary"><span>{selectedProducts.map((product) => product.category).join(" · ")}</span><i /><span>{term}</span><i /><span>월 합산 {formattedTotalMonthlyFee}원~</span></div>
              <button className="booking-summary-button" type="button" onClick={() => { setConsultOpen(false); setBookingOpen(true); }}><span><small>예약 통화 시간</small><b>{bookingDateLabel} · {bookingTime}</b></span><ChevronRight size={17} /></button>
              <form onSubmit={submitConsultation} className="consult-form">
                <label>이름<input value={customerName} onChange={(event) => setCustomerName(event.target.value)} placeholder="이름을 입력해 주세요" required /></label>
                <label>연락처<input value={customerPhone} onChange={(event) => setCustomerPhone(event.target.value)} placeholder="010-0000-0000" inputMode="tel" required /></label>
                <label className="consent-line" style={{ alignItems: 'flex-start', gap: '6px' }}>
                  <input type="checkbox" checked={consentAgreed} onChange={(event) => setConsentAgreed(event.target.checked)} required style={{ marginTop: '3px' }} />
                  <span style={{ fontSize: '10px', lineHeight: 1.4 }}>[필수] 상담 안내를 위한 개인정보 수집·이용 동의<br /><small style={{ color: '#887465', fontSize: '9px' }}>(수집항목: 성명, 연락처 / 목적: 렌탈 상담 및 일정 안내 / 보유기간: 30일)</small></span>
                </label>
                <label className="consent-line" style={{ alignItems: 'flex-start', gap: '6px' }}>
                  <input type="checkbox" checked={marketingConsent} onChange={(event) => setMarketingConsent(event.target.checked)} style={{ marginTop: '3px' }} />
                  <span style={{ fontSize: '10px', lineHeight: 1.4 }}>[선택] 맞춤 렌탈 프로모션 및 혜택 안내 수신 동의</span>
                </label>
                {createConsultation.error && <p className="booking-manage-notice" role="alert">상담 신청을 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.</p>}
                <button type="submit" className="dialog-primary" disabled={!consentAgreed || createConsultation.isPending}>{createConsultation.isPending ? "저장 중..." : "상담 신청하기"} <ArrowUpRight size={17} /></button>
              </form>
            </>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={bookingManageOpen} onOpenChange={setBookingManageOpen}>
        <DialogContent className="consult-dialog booking-manage-dialog">
          <DialogHeader className="consult-title"><p>MY CALL RESERVATION</p><DialogTitle>예약된 통화 상담을<br />관리하세요.</DialogTitle><DialogDescription>통화 가능한 시간이 달라졌다면 날짜·시간을 변경하거나 예약을 취소할 수 있습니다.</DialogDescription></DialogHeader>
          {bookingManageNotice && <p className="booking-manage-notice"><Check size={13} /> {bookingManageNotice}</p>}
          <div className="current-booking-card"><small>현재 예약된 통화 시간</small><b>{bookingDateLabel} · {bookingTime}</b><span>{selectedProducts.length}개 제품 · 월 합산 {formattedTotalMonthlyFee}원~</span></div>
          <div className="booking-manage-actions"><button onClick={() => { setBookingPurpose("reschedule"); setBookingManageNotice(null); setBookingManageOpen(false); setBookingOpen(true); }}><Clock3 size={16} /><span><b>날짜·시간 변경</b><small>새로운 통화 가능 시간을 선택합니다.</small></span><ChevronRight size={17} /></button><button className="cancel-reservation-button" onClick={() => setBookingCancelConfirmOpen(true)}><X size={16} /><span><b>예약 취소</b><small>통화 상담 예약을 취소합니다.</small></span><ChevronRight size={17} /></button></div>
        </DialogContent>
      </Dialog>

      <AlertDialog open={bookingCancelConfirmOpen} onOpenChange={setBookingCancelConfirmOpen}>
        <AlertDialogContent className="cancel-alert-dialog"><AlertDialogHeader><p>RESERVATION CANCELLATION</p><AlertDialogTitle>예약을 취소할까요?</AlertDialogTitle><AlertDialogDescription>{bookingDateLabel} · {bookingTime}에 예정된 상담 통화 예약이 취소됩니다. 취소 후에는 새로운 시간을 다시 선택할 수 있습니다.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>계속 예약하기</AlertDialogCancel><AlertDialogAction onClick={() => { setBookingCancelled(true); setBookingCancelConfirmOpen(false); setBookingManageOpen(false); setConsultOpen(true); }}>예약 취소하기</AlertDialogAction></AlertDialogFooter></AlertDialogContent>
      </AlertDialog>
    </main>
  );
}

import type { StoredRentalPlan } from "@/lib/planStorage";

export type SceneId = "exterior" | "entry" | "living" | "bedroom" | "bathroom" | "kitchen";
export type TransitionMode = "slide" | "fade";
export type TransitionDirection = "left" | "right" | "up" | "down" | "none";

export type Scene = {
  id: SceneId;
  number: string;
  label: string;
  title: string;
  description: string;
  image: string;
  direction: "vertical" | "side";
};

export type Product = {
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

export type SummaryRoom = "all" | Product["room"];

export const getRentalFee = (product: Product, selectedTerm: string) =>
  product.rentalPlans?.[selectedTerm] ?? product.monthlyFee;

export const formatRentalPrice = (product: Product, selectedTerm: string) =>
  `월 ${getRentalFee(product, selectedTerm).toLocaleString("ko-KR")}원~`;

export const scenes: Scene[] = [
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
    image: "/manus-storage/bathroom-water-softener-composited_ed701cbd.webp", direction: "side",
  },
  {
    id: "kitchen", number: "06", label: "주방", title: "매일의 식탁에\n필요한 선택을 더합니다.",
    description: "깨끗한 물과 간결한 조리 환경을 한 공간에서 살펴보세요.",
    image: "/manus-storage/kitchen-water-purifier-composited_25dd5814.webp", direction: "side",
  },
];

export const defaultProducts: Product[] = [
  {
    id: "air-purifier", room: "living", name: "노블 공기청정기", category: "공기청정기", model: "Coway Air Care · 화이트",
    image: "/manus-storage/air-purifier_7015fd9d.png", specs: ["360° 순환 관리", "거실용 케어"], price: "월 18,900원~", monthlyFee: 18900, position: { left: "36.5%", top: "59%", mobileLeft: "35%", mobileTop: "63%" }, size: "clamp(130px, 17vw, 260px)",
  },
  {
    id: "massage-chair", room: "living", name: "리클라이닝 안마의자", category: "안마의자", model: "Coway Relax · 그레이", image: "/manus-storage/massage-chair_f201ba04.png",
    specs: ["전신 릴랙싱", "무중력 리클라이닝"], price: "월 59,900원~", monthlyFee: 59900, position: { left: "46%", top: "58%" }, size: "clamp(170px, 23vw, 345px)",
  },
  {
    id: "dehumidifier", room: "living", name: "프리미엄 제습기", category: "제습기", model: "Coway Dry Care · 화이트", image: "/manus-storage/dehumidifier_a4afb4d0.png",
    specs: ["사계절 습도 케어", "컴팩트 바디"], price: "월 14,900원~", monthlyFee: 14900, position: { left: "83.5%", top: "61.5%", mobileLeft: "85%", mobileTop: "64%" }, size: "clamp(105px, 13vw, 205px)",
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

export const terms = ["3년", "5년", "7년", "9년"];
export const budgets = ["1만원대", "2만원대", "3만원대", "4만원대+"];
export const budgetRanges: Record<string, [number, number]> = {
  "1만원대": [10000, 19999],
  "2만원대": [20000, 29999],
  "3만원대": [30000, 39999],
  "4만원대+": [40000, Number.POSITIVE_INFINITY],
};
export const bookingTimes = ["09:30", "10:00", "10:30", "11:00", "13:00", "13:30", "14:00", "14:30", "15:00", "16:00", "16:30", "17:00"];
export const verticalScenes = 3;
export const summaryRoomLabels: Record<SummaryRoom, string> = { all: "전체", living: "거실", kitchen: "주방", bathroom: "욕실", bedroom: "큰방" };
export const SHARE_BRAND_MESSAGE = "문턱 너머의 하루, 함께 살펴보는 우리집 렌탈 가이드";

export const planRecommendations = [
  { id: "living-refresh", title: "거실 공기 케어", description: "매일 머무는 거실의 공기와 습도를 함께 관리해요.", productIds: ["air-purifier", "dehumidifier"], term: "5년", budget: "3만원대" },
  { id: "daily-water", title: "주방·욕실 물 케어", description: "식수와 생활수를 한 번에 정돈하는 기본 구성입니다.", productIds: ["water-purifier", "water-softener"], term: "5년", budget: "4만원대+" },
  { id: "rest-kit", title: "휴식 준비 플랜", description: "침실의 휴식과 옷의 컨디션을 함께 준비해요.", productIds: ["mattress", "style-care"], term: "7년", budget: "4만원대+" },
];

export const totalBudgetGuides: Record<string, number> = {
  "1만원대": 49900, "2만원대": 99900, "3만원대": 149900, "4만원대+": Number.POSITIVE_INFINITY
};

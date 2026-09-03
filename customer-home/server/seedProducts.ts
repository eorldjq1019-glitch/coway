import "dotenv/config";
import { upsertProductCatalogItem } from "./db.js";
import { computeRentalQuote } from "../shared/rentalQuote.js";

export const INITIAL_PRODUCTS = [
  {
    id: "air-purifier",
    sceneId: "living",
    name: "노블 공기청정기",
    category: "공기청정기",
    model: "Coway Air Care · 화이트",
    manufacturerModelNumber: "AP-2021A",
    powerValue: 45, powerUnit: "W" as const, installationConditions: "벽면 20cm 이격 설치 권장", badge: "추천" as const,
    image: "/manus-storage/air-purifier_7015fd9d.png",
    specs: ["360° 순환 관리", "거실용 케어"] as [string, string],
    description: "4면 입체 흡입으로 넓은 거실 공간의 공기를 빈틈없이 케어합니다.",
    monthlyFee: 18900,
    rentalPlans: { "3년": 22900, "5년": 18900, "7년": 16900, "9년": 14900 },
    placementLabel: "거실 중앙",
    size: "clamp(130px, 17vw, 260px)",
    tags: ["공기청정기", "노블", "거실"],
    sortOrder: 0,
    positions: { desktop: { left: 36.5, top: 59 }, tablet: { left: 36.5, top: 59 }, mobile: { left: 10, top: 63 } },
  },
  {
    id: "massage-chair",
    sceneId: "living",
    name: "비렉스 안마의자",
    category: "안마의자",
    model: "BEREX Massage Chair · 베이지",
    manufacturerModelNumber: "MC-B01",
    powerValue: 180, powerUnit: "W" as const, installationConditions: "후면 15cm 여유 공간 확보", badge: "베스트" as const,
    image: "/manus-storage/massage-chair_f201ba04.png",
    specs: ["맞춤 릴랙스", "인체공학 설계"] as [string, string],
    description: "체형 맞춤 스캔과 컴팩트 디자인으로 거실의 품격을 높여줍니다.",
    monthlyFee: 45900,
    rentalPlans: { "3년": 52900, "5년": 45900, "7년": 39900, "9년": 34900 },
    placementLabel: "거실 창가",
    size: "clamp(180px, 24vw, 360px)",
    tags: ["안마의자", "비렉스", "거실"],
    sortOrder: 1,
    positions: { desktop: { left: 81, top: 54 }, tablet: { left: 81, top: 54 }, mobile: { left: 52, top: 57 } },
  },
  {
    id: "water-purifier",
    sceneId: "kitchen",
    name: "아이콘 정수기 2",
    category: "정수기",
    model: "Icon Water Purifier · 실버",
    manufacturerModelNumber: "CHP-7211N",
    powerValue: 2500, powerUnit: "W" as const, installationConditions: "수전 인근 5m 이내 설치", badge: "베스트" as const,
    image: "/manus-storage/water-purifier_5bcf60f9.png",
    specs: ["초소형 직수", "스마트 맞춤 추출"] as [string, string],
    description: "슬림한 디자인과 100℃ 초고온수로 주방 공간을 혁신합니다.",
    monthlyFee: 24900,
    rentalPlans: { "3년": 29900, "5년": 24900, "7년": 21900, "9년": 18900 },
    variants: [
      { id: "white", colorName: "화이트", isDefault: true, productImage: "/manus-storage/water-purifier_5bcf60f9.png", status: "active" as const },
      { id: "silver", colorName: "실버", isDefault: false, productImage: "/manus-storage/water-purifier_5bcf60f9.png", status: "active" as const },
    ],
    priceTable: {
      terms: [36, 60, 72, 84],
      careTypes: [{ type: "visit", cycleMonths: 4, label: "방문관리" }, { type: "self", cycleMonths: 6, label: "셀프관리" }],
      cells: {
        "general:36:visit": { monthlyFee: 31900 }, "general:36:self": { monthlyFee: 27900 },
        "general:60:visit": { monthlyFee: 26900 }, "general:60:self": { monthlyFee: 22900 },
        "general:72:visit": { monthlyFee: 23900 }, "general:72:self": { monthlyFee: 19900 },
        "general:84:visit": { monthlyFee: 18450 }, "general:84:self": { monthlyFee: 14450 },
      },
      autoDebitIncluded: true,
      version: 1,
    },
    sceneImages: {
      white: { studio: "/assets/scene_studio_purifier.jpg", tworoom: "/assets/scene_tworoom_purifier.jpg", apt84: "/assets/scene_center_purifier.jpg" },
    },
    placementLabel: "싱크대 상단",
    size: "clamp(120px, 15vw, 220px)",
    tags: ["정수기", "아이콘", "주방"],
    sortOrder: 2,
    positions: { desktop: { left: 47, top: 61 }, tablet: { left: 47, top: 61 }, mobile: { left: 24, top: 63 } },
  },
  {
    id: "induction",
    sceneId: "kitchen",
    name: "노블 인덕션 프리덤",
    category: "전기레인지",
    model: "Noble Induction · 블랙",
    manufacturerModelNumber: "CIR-F301",
    powerValue: 3400, powerUnit: "W" as const, installationConditions: "빌트인 타공 치수 확인", badge: "추천" as const,
    image: "/manus-storage/induction_5a4af1a7.png",
    specs: ["전체 화구 프리존", "초고화력 제어"] as [string, string],
    description: "화구 경계 없이 넓게 사용하는 최고급 스마트 인덕션입니다.",
    monthlyFee: 31900,
    rentalPlans: { "3년": 37900, "5년": 31900, "7년": 27900, "9년": 23900 },
    placementLabel: "조리대 빌트인",
    size: "clamp(140px, 18vw, 260px)",
    tags: ["인덕션", "노블", "주방"],
    sortOrder: 3,
    positions: { desktop: { left: 74, top: 68 }, tablet: { left: 74, top: 68 }, mobile: { left: 63, top: 69 } },
  },
  {
    id: "bidet",
    sceneId: "bathroom",
    name: "룰루 비데",
    category: "비데",
    model: "LooLoo Bidet · 화이트",
    manufacturerModelNumber: "BAS38-A",
    powerValue: 1200, powerUnit: "W" as const, installationConditions: "방수 콘센트 및 양변기 형태 확인", badge: "베스트" as const,
    image: "/manus-storage/bidet_7d051871.png",
    specs: ["3단계 살균 케어", "버블 클리닝"] as [string, string],
    description: "도기부터 노즐까지 스스로 살균하는 프리미엄 위생 비데입니다.",
    monthlyFee: 14900,
    rentalPlans: { "3년": 18900, "5년": 14900, "7년": 12900, "9년": 10900 },
    placementLabel: "변기 일체형",
    size: "clamp(120px, 15vw, 220px)",
    tags: ["비데", "룰루", "욕실"],
    sortOrder: 4,
    positions: { desktop: { left: 54, top: 59 }, tablet: { left: 54, top: 59 }, mobile: { left: 32, top: 61 } },
  },
  {
    id: "water-softener",
    sceneId: "bathroom",
    name: "클린워셔 연수기",
    category: "연수기",
    model: "Clean Washer · 화이트",
    manufacturerModelNumber: "BB-15",
    powerValue: 30, powerUnit: "W" as const, installationConditions: "벽면 타공 또는 거치대 필요", badge: "추천" as const,
    image: "/manus-storage/water-softener_07fccdf4.png",
    specs: ["피부 보습 케어", "미네랄 연수화"] as [string, string],
    description: "피부 자극을 줄여주는 부드러운 연수로 매일 스파의 경험을 선사합니다.",
    monthlyFee: 16900,
    rentalPlans: { "3년": 20900, "5년": 16900, "7년": 14900, "9년": 12900 },
    placementLabel: "욕실 벽면",
    size: "clamp(110px, 14vw, 210px)",
    tags: ["연수기", "욕실", "클린워셔"],
    sortOrder: 5,
    positions: { desktop: { left: 77, top: 52 }, tablet: { left: 77, top: 52 }, mobile: { left: 68, top: 53 } },
  },
  {
    id: "styler",
    sceneId: "bedroom",
    name: "트리플케어 의류청정기",
    category: "의류청정기",
    model: "Triple Care Styler · 미러",
    manufacturerModelNumber: "FAD-01S",
    powerValue: 1700, powerUnit: "W" as const, installationConditions: "좌우 5cm 환기 공간 필요", badge: "추천" as const,
    image: "/manus-storage/style-care_d58792b6.png",
    specs: ["의류 집중 살균", "공간 제습 케어"] as [string, string],
    description: "옷은 물론 옷방 공간까지 함께 청정 케어하는 올인원 의류청정기입니다.",
    monthlyFee: 33900,
    rentalPlans: { "3년": 39900, "5년": 33900, "7년": 29900, "9년": 25900 },
    placementLabel: "침실 코너",
    size: "clamp(130px, 16vw, 240px)",
    tags: ["의류청정기", "스타일러", "침실"],
    sortOrder: 6,
    positions: { desktop: { left: 24, top: 48 }, tablet: { left: 24, top: 48 }, mobile: { left: 12, top: 51 } },
  },
  {
    id: "dehumidifier",
    sceneId: "bedroom",
    name: "듀얼파워 제습기",
    category: "제습기",
    model: "Dual Power Dehumidifier · 그레이",
    manufacturerModelNumber: "AD-1615A",
    powerValue: 330, powerUnit: "W" as const, installationConditions: "평지 설치", badge: "베스트" as const,
    image: "/manus-storage/dehumidifier_a4afb4d0.png",
    specs: ["16L 강력 제습", "저소음 컴팩트"] as [string, string],
    description: "사계절 내내 쾌적한 실내 습도를 조용하고 강력하게 유지해 줍니다.",
    monthlyFee: 12900,
    rentalPlans: { "3년": 15900, "5년": 12900, "7년": 10900, "9년": 8900 },
    placementLabel: "침실 창가",
    size: "clamp(100px, 13vw, 190px)",
    tags: ["제습기", "침실"],
    sortOrder: 7,
    positions: { desktop: { left: 63, top: 62 }, tablet: { left: 63, top: 62 }, mobile: { left: 58, top: 64 } },
  },
  {
    id: "matrix",
    sceneId: "bedroom",
    name: "비렉스 스마트 매트리스",
    category: "매트리스",
    model: "BEREX Smart Mattress · Q",
    manufacturerModelNumber: "SM-Q01",
    powerValue: 40, powerUnit: "W" as const, installationConditions: "프레임 규격(Q) 확인", badge: "추천" as const,
    image: "/manus-storage/mattress_93b7e058.png",
    specs: ["스마트 슬립케어", "듀얼 경도 조절"] as [string, string],
    description: "수면 패턴에 맞춰 실시간으로 체압을 분산하는 차세대 스마트 매트리스입니다.",
    monthlyFee: 38900,
    rentalPlans: { "3년": 46900, "5년": 38900, "7년": 33900, "9년": 28900 },
    placementLabel: "침실 중앙",
    size: "clamp(200px, 28vw, 420px)",
    tags: ["매트리스", "비렉스", "침실"],
    sortOrder: 8,
    positions: { desktop: { left: 78, top: 66 }, tablet: { left: 78, top: 66 }, mobile: { left: 72, top: 68 } },
  },
];

export async function seedProductCatalog() {
  console.log(`[Seed] Seeding ${INITIAL_PRODUCTS.length} products to database...`);
  for (const item of INITIAL_PRODUCTS) {
    const { rentalPlans, positions, specs, tags, ...base } = item;
    await upsertProductCatalogItem(
      { ...base, specsJson: specs, tagsJson: tags, visible: 1 } as any,
      rentalPlans,
      positions
    );
    if ((item as any).priceTable) {
      computeRentalQuote({ priceTable: (item as any).priceTable, term: 84, careType: "self" });
    }
  }
  console.log("[Seed] Successfully completed product catalog seeding.");
}

// Allow direct CLI execution: node server/seedProducts.ts
if (process.argv[1] && process.argv[1].includes("seedProducts")) {
  seedProductCatalog()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error("[Seed] Failed:", err);
      process.exit(1);
    });
}


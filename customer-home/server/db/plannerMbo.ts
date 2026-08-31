/**
 * [COWAY PLANNER MBO] 지점 플래너/상담사 MBO 목표 및 실적 계산 매니저
 */

export interface PlannerMboRecord {
  plannerId: string;
  plannerName: string;
  branchId: string;
  targetCount: number;
  currentCount: number;
  targetRevenue: number;
  currentRevenue: number;
  tier: "BRONZE" | "SILVER" | "GOLD" | "PLATINUM" | "DIAMOND";
  bonusRate: number; // 보너스 % (예: 5% = 0.05)
  estimatedPayout: number; // 3.3% 원천징수 후 예상 실수령액
}

export function computeMboTier(achievementRate: number): {
  tier: PlannerMboRecord["tier"];
  bonusRate: number;
} {
  if (achievementRate >= 150) return { tier: "DIAMOND", bonusRate: 0.15 };
  if (achievementRate >= 120) return { tier: "PLATINUM", bonusRate: 0.10 };
  if (achievementRate >= 100) return { tier: "GOLD", bonusRate: 0.05 };
  if (achievementRate >= 70) return { tier: "SILVER", bonusRate: 0.02 };
  return { tier: "BRONZE", bonusRate: 0.0 };
}

export function computeMboEstimatedPayout(revenue: number, bonusRate: number): number {
  const baseCommission = Math.floor(revenue * 0.08); // 기본 수수료 8%
  const bonusAmount = Math.floor(revenue * bonusRate);
  const totalGross = baseCommission + bonusAmount;
  const withholdingTax = Math.floor(totalGross * 0.033); // 3.3% 원천징수
  return totalGross - withholdingTax;
}

const SAMPLE_PLANNERS: PlannerMboRecord[] = [
  {
    plannerId: "p-001",
    plannerName: "이지은 플래너",
    branchId: "gangnam",
    targetCount: 15,
    currentCount: 18,
    targetRevenue: 15000000,
    currentRevenue: 18900000,
    tier: "PLATINUM",
    bonusRate: 0.10,
    estimatedPayout: computeMboEstimatedPayout(18900000, 0.10),
  },
  {
    plannerId: "p-002",
    plannerName: "박민수 상담팀장",
    branchId: "gangnam",
    targetCount: 20,
    currentCount: 21,
    targetRevenue: 20000000,
    currentRevenue: 21500000,
    tier: "GOLD",
    bonusRate: 0.05,
    estimatedPayout: computeMboEstimatedPayout(21500000, 0.05),
  },
  {
    plannerId: "p-003",
    plannerName: "최영희 매니저",
    branchId: "gangnam",
    targetCount: 12,
    currentCount: 9,
    targetRevenue: 12000000,
    currentRevenue: 9600000,
    tier: "SILVER",
    bonusRate: 0.02,
    estimatedPayout: computeMboEstimatedPayout(9600000, 0.02),
  },
  {
    plannerId: "p-004",
    plannerName: "김태호 플래너",
    branchId: "gangnam",
    targetCount: 10,
    currentCount: 6,
    targetRevenue: 10000000,
    currentRevenue: 6000000,
    tier: "BRONZE",
    bonusRate: 0.0,
    estimatedPayout: computeMboEstimatedPayout(6000000, 0.0),
  },
];

export async function listPlannerMboRecords(branchId = "gangnam"): Promise<PlannerMboRecord[]> {
  return SAMPLE_PLANNERS.filter(p => p.branchId === branchId || branchId === "all");
}

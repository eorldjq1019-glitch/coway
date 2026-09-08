/**
 * [COWAY PLANNER MBO] 지점 플래너/상담사 MBO 목표 및 실적 계산 매니저
 */

import { computeWithholding } from "../../shared/withholding.js";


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
  const withholdingTax = computeWithholding(totalGross).total; // 3.3% 원천징수
  return totalGross - withholdingTax;
}

import { TRPCError } from "@trpc/server";

export async function listPlannerMboRecords(branchId = "gangnam"): Promise<PlannerMboRecord[]> {
  throw new TRPCError({
    code: "SERVICE_UNAVAILABLE",
    message: "not_implemented",
  });
}

import { CATEGORIES, type SimulatorCategory } from "../incomeSimulatorCategories";
import { computePayout, type CommissionRates, type PayoutItem } from "../../../../shared/referralPayout";

export const CATEGORY_ICONS: Record<string, string> = {
  정수기: "💧",
  공기청정기: "🌀",
  비데: "🚽",
  연수기: "🚿",
  매트리스: "🛏️",
  의류청정기: "👔",
  전기레인지: "🍳",
  안마의자: "🛋️",
  가습기: "💨",
  제습기: "☀️",
  에어컨: "❄️",
  음식물처리기: "🗑️",
  원바디: "💆",
  안마베드: "🛌",
  침대프레임: "🪵",
};

export function formatWon(n: number): string {
  return Math.round(n).toLocaleString("ko-KR");
}

export function formatManWon(n: number): string {
  if (n <= 0) return "0원";
  const man = n / 10000;
  return Number.isInteger(man) ? `${man}만` : `${formatWon(man)}만`;
}

export function calculateLandingPayout(
  quantities: Record<string, number>,
  rates: CommissionRates | null | undefined
) {
  const items: PayoutItem[] = CATEGORIES.map((cat) => ({
    category: cat,
    units: quantities[cat] ?? 0,
  }));

  const result = computePayout(items, rates);
  const net = result?.net ?? 0;
  const gross = result?.gross ?? 0;
  const annual = net * 12;

  return { result, net, gross, annual };
}

export { LandingCalc } from "./LandingCalc.tsx";


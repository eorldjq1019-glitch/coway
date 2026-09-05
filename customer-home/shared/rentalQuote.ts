import { PriceTable, Promotion, GlobalPricingRules, Channel, TermMonths, CareType, DEFAULT_PRICING_RULES } from "./pricing.js";

export interface ManualDiscount {
  kind: "tradeIn" | "rerent";
  monthlyAmount: number;
  months: number;
  note: string;
}

export interface RentalQuoteInput {
  priceTable?: PriceTable | null;
  promotions?: Promotion[] | null;
  rules?: GlobalPricingRules | null;
  channel?: Channel;
  term: TermMonths;
  careType: CareType;
  cardIssuer?: string;
  cardTier?: number; // minSpend
  bundleCount?: number;
  simultaneous?: boolean;
  isFirstPurchase?: boolean;
  prepayMonths?: 12 | 24 | 36;
  isBusiness?: boolean;
  manualDiscount?: ManualDiscount;
  signedAt?: string | Date;
}

export interface RentalQuoteResult {
  channelUsed: Channel;
  monthlyFee: number;
  promoMonthlyFee: number;
  cardDiscount: number;
  bundleRule: "none" | "bundle" | "simultaneous";
  bundleDiscount: number;
  monthlyAfterCard: number;
  registrationFee: number;
  totalPayable: number;
  ownershipTransferMonth: number;
  penaltyAt: (monthsUsed: number) => number;
  rulesVersion: number;
  priceTableVersion: number;
}

export function minMonthlyFee(priceTable?: PriceTable | null, channel: Channel = "general"): number {
  if (!priceTable?.cells) return 0;
  let min = Infinity;
  for (const key of Object.keys(priceTable.cells)) {
    if (key.startsWith(`${channel}:`) || key.startsWith("general:")) {
      const fee = priceTable.cells[key]?.monthlyFee ?? Infinity;
      if (fee < min) min = fee;
    }
  }
  return min === Infinity ? 0 : min;
}

export function computeRentalQuote(input: RentalQuoteInput): RentalQuoteResult | null {
  const { priceTable, term, careType } = input;
  if (!priceTable?.cells) return null;

  const reqChannel = input.channel || "general";
  let channelUsed: Channel = reqChannel;
  let cellKey = `${reqChannel}:${term}:${careType}`;
  let cell = priceTable.cells[cellKey];

  if (!cell && reqChannel === "special") {
    // 특판 셀이 없으면 일반 셀로 자동 대체
    channelUsed = "general";
    cellKey = `general:${term}:${careType}`;
    cell = priceTable.cells[cellKey];
  }
  if (!cell) return null;

  const rules = input.rules || DEFAULT_PRICING_RULES;
  const baseMonthly = cell.monthlyFee;
  let promoMonthly = baseMonthly;

  const targetDate = input.signedAt ? new Date(input.signedAt) : new Date();
  const validPromos = (input.promotions || []).filter((p) => {
    if (!p.terms.includes(term)) return false;
    if (!p.channels.includes(channelUsed)) return false;
    const from = new Date(p.from);
    const to = new Date(p.to);
    return targetDate >= from && targetDate <= to;
  });

  let promoDiscountMonths = 0;
  let promoDiscountAmount = 0;
  let promoBundleDiscount = 0;
  let regFee = rules.registrationFee;

  for (const p of validPromos) {
    if (p.kind === "halfPriceMonths") {
      promoDiscountMonths = p.months || 0;
      promoDiscountAmount = Math.floor(baseMonthly / 2);
    } else if (p.kind === "flatDiscountMonths") {
      promoDiscountMonths = p.months || 0;
      promoDiscountAmount = p.amount || 0;
    } else if (p.kind === "firstPurchaseDiscount") {
      if (input.isFirstPurchase !== false) {
        promoDiscountMonths = p.months || 0;
        promoDiscountAmount = p.amount ?? (p.percent ? Math.floor((baseMonthly * p.percent) / 100) : 0);
      }
    } else if (p.kind === "bundleDiscount") {
      const minQty = p.minQuantity ?? 2;
      if ((input.bundleCount || 1) >= minQty) {
        const bAmount = p.amount ?? (p.percent ? Math.floor((baseMonthly * p.percent) / 100) : 0);
        if (bAmount > promoBundleDiscount) {
          promoBundleDiscount = bAmount;
        }
      }
    } else if (p.kind === "registrationWaived") {
      regFee = 0;
    } else if (p.kind === "installWaived") {
      // 설치비 면제는 등록비(regFee)에 영향을 주지 않음
    }
  }

  // 결합 할인 판정: 동시구매 vs 다대결합 (하나만 적용)
  let bundleRule: "none" | "bundle" | "simultaneous" = "none";
  let bundleDiscountRate = 0;
  if (input.simultaneous) {
    bundleRule = "simultaneous";
    bundleDiscountRate = rules.bundle.simultaneousRate;
    if (rules.bundle.simultaneousWaivesRegistration) regFee = 0;
  } else if ((input.bundleCount || 1) >= 2) {
    bundleRule = "bundle";
    bundleDiscountRate = rules.bundle.newRate;
  }

  let bundleDiscount = Math.floor((baseMonthly * bundleDiscountRate) / 100);
  // 프로모션 묶음할인과 기존 결합할인 중 큰 쪽 적용 (중복 불가)
  if (promoBundleDiscount > bundleDiscount) {
    bundleDiscount = promoBundleDiscount;
    if (bundleRule === "none") bundleRule = "bundle";
  }

  // 카드 할인
  let cardDiscount = 0;
  if (input.cardIssuer && input.cardTier) {
    const card = rules.cards.find((c) => c.issuer === input.cardIssuer);
    if (card) {
      const tier = card.tiers.find((t) => t.minSpend === input.cardTier);
      if (tier) cardDiscount = tier.discount;
    }
  }

  // 수동 할인 반영
  let manualMonthly = 0;
  if (input.manualDiscount) {
    manualMonthly = input.manualDiscount.monthlyAmount || 0;
  }

  // 음수 하한 보정 (월액보다 클 수 없음)
  const totalMonthlyDiscount = bundleDiscount + cardDiscount + manualMonthly;
  const monthlyAfterCard = Math.max(0, baseMonthly - totalMonthlyDiscount);

  // 총 납부액 계산
  let totalPayable = 0;
  for (let m = 1; m <= term; m++) {
    let feeThisMonth = baseMonthly;
    if (m <= promoDiscountMonths) {
      feeThisMonth = Math.max(0, feeThisMonth - promoDiscountAmount);
    }
    feeThisMonth = Math.max(0, feeThisMonth - bundleDiscount - cardDiscount - manualMonthly);
    totalPayable += feeThisMonth;
  }
  totalPayable += regFee;

  const ownershipTransferMonth = rules.totalTermMap[term] || term;

  // 위약금 산식
  const penaltyAt = (monthsUsed: number) => {
    if (monthsUsed >= term) return 0;
    const remainingMonths = term - monthsUsed;
    const remainingRentalSum = baseMonthly * remainingMonths;
    const rate = rules.penalty.purifierGroupRate; // 기본 10%
    return Math.floor((remainingRentalSum * rate) / 100);
  };

  return {
    channelUsed,
    monthlyFee: baseMonthly,
    promoMonthlyFee: promoMonthly,
    cardDiscount,
    bundleRule,
    bundleDiscount,
    monthlyAfterCard,
    registrationFee: regFee,
    totalPayable,
    ownershipTransferMonth,
    penaltyAt,
    rulesVersion: rules.version || 1,
    priceTableVersion: priceTable.version || 1,
  };
}

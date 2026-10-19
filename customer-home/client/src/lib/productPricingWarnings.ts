import type {
  PriceTable,
  Variant,
  SceneImages,
  Promotion,
  AffiliateCardRule,
} from "../../../shared/pricing";
import { formatWon } from "./formatMoney";
import { getCardDiscount } from "./cardDiscount";

export interface PricingWarning {
  code:
    | "EMPTY_CELL"
    | "CARD_DISCOUNT_EXCEEDS_FEE"
    | "NO_DEFAULT_SCENE_IMAGE"
    | "PROMOTION_OVERLAP_OR_EXPIRED"
    | "DEFAULT_VARIANT_DISCONTINUED";
  message: string;
  details?: Record<string, unknown>;
}

export interface PricingWarningsInput {
  priceTable?: PriceTable;
  variants?: Variant[];
  sceneImages?: SceneImages;
  promotions?: Promotion[];
  cards?: AffiliateCardRule[];
  pricingRules?: any;
}

export function productPricingWarnings(input: PricingWarningsInput): PricingWarning[] {
  const warnings: PricingWarning[] = [];
  const now = new Date();

  // 1. 단종 색상이 기본(default)인지 검사
  const defaultVariant = input.variants?.find((v) => v.isDefault);
  if (defaultVariant && defaultVariant.status === "discontinued") {
    warnings.push({
      code: "DEFAULT_VARIANT_DISCONTINUED",
      message: "단종(discontinued) 상태의 색상이 기본 색상으로 지정되어 있습니다.",
      details: { variantId: defaultVariant.id },
    });
  }

  // 2. 기본 색상에 씬 이미지가 없는지 검사 (하위 호환: sceneImages 전달 시에만 검사)
  if (defaultVariant && input.sceneImages !== undefined) {
    const defaultScene = input.sceneImages[defaultVariant.id];
    const hasAnyImage = defaultScene && Object.values(defaultScene).some((url) => Boolean(url));
    if (!hasAnyImage) {
      warnings.push({
        code: "NO_DEFAULT_SCENE_IMAGE",
        message: "기본 색상에 등록된 옛 씬 이미지가 없습니다. (대체 이미지가 사용됩니다.)",
        details: { variantId: defaultVariant.id },
      });
    }
  }

  // 3. 가격표 빈 셀 검사
  if (input.priceTable) {
    const { terms = [], careTypes = [], cells = {} } = input.priceTable;
    for (const t of terms) {
      for (const c of careTypes) {
        const key = `general:${t}:${c.type}`;
        const cell = cells[key];
        if (!cell || typeof cell.monthlyFee !== "number" || cell.monthlyFee <= 0) {
          warnings.push({
            code: "EMPTY_CELL",
            message: `일반 채널 [${t}개월 / ${c.label}] 요금이 비어있어 고객에게 선택 불가 처리됩니다.`,
            details: { term: t, careType: c.type },
          });
        }
      }
    }
  }

  // 4. 카드 최저 구간 할인이 월액 이상인 셀 (0원 표시 안내)
  if (input.priceTable) {
    const rules = input.cards ? { cards: input.cards } : input.pricingRules;
    const minCardDiscount = getCardDiscount(rules);
    if (minCardDiscount > 0) {
      const { cells = {} } = input.priceTable;
      for (const [key, cell] of Object.entries(cells)) {
        if (cell?.monthlyFee && cell.monthlyFee > 0 && cell.monthlyFee <= minCardDiscount) {
          warnings.push({
            code: "CARD_DISCOUNT_EXCEEDS_FEE",
            message: `셀 [${key}]의 월 렌탈료(${formatWon(cell.monthlyFee)})가 카드 기본 할인(${minCardDiscount.toLocaleString()}원) 이하이므로 청구할인 적용 시 0원으로 표시됩니다.`,
            details: { key, monthlyFee: cell.monthlyFee },
          });
        }
      }
    }
  }

  // 5. 프로모션 기간 겹침 또는 만료 검사
  if (input.promotions && input.promotions.length > 0) {
    for (const p of input.promotions) {
      if (p.to && new Date(p.to) < now) {
        warnings.push({
          code: "PROMOTION_OVERLAP_OR_EXPIRED",
          message: `프로모션 [${p.label}]의 기간이 이미 종료되었습니다 (${p.to}).`,
          details: { promotionId: p.id },
        });
      }
    }
  }

  return warnings;
}

export const validateProductPricingWarnings = productPricingWarnings;

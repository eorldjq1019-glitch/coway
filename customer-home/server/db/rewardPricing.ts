import { TRPCError } from "@trpc/server";
import { toCommissionCategory } from "../../shared/commissionCategory.js";

export interface CommissionSettings {
  perUnitKrw?: number;
  byCategory?: Record<string, number>;
}

export interface ContractItemInput {
  productId?: string;
  qty?: number;
}

export interface ValidatedContractItem {
  productId: string;
  qty: number;
}

export interface PricingSnapshotItem {
  productId: string;
  name: string;
  category: string;
  unitPrice: number;
  qty: number;
}

export interface RewardPricingSnapshot {
  policyVersion: number;
  mode: "product_category";
  items: PricingSnapshotItem[];
  amount: number;
  quoteRevision: number;
  approvedBy: string;
  approvedAt: string;
}

export function unitPriceFor(
  category: string | undefined | null,
  commission: CommissionSettings | null | undefined
): number | null {
  if (!commission) return null;
  if (category && commission.byCategory && typeof commission.byCategory[category] === "number") {
    return commission.byCategory[category];
  }
  const mapped = category ? toCommissionCategory(category) : "";
  if (mapped && commission.byCategory && typeof commission.byCategory[mapped] === "number") {
    return commission.byCategory[mapped];
  }
  if (typeof commission.perUnitKrw === "number") return commission.perUnitKrw;
  return null;
}

export function validateContractItemsInput(
  rawItems?: ContractItemInput[] | null
): ValidatedContractItem[] {
  if (!rawItems || !Array.isArray(rawItems) || rawItems.length === 0) {
    return [];
  }
  if (rawItems.length > 20) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "계약 품목은 최대 20개까지 가능합니다" });
  }

  const map = new Map<string, number>();
  for (const item of rawItems) {
    const pid = typeof item?.productId === "string" ? item.productId.trim() : "";
    if (!pid || pid.length > 64) {
      throw new TRPCError({ code: "BAD_REQUEST", message: "상품 ID가 올바르지 않습니다" });
    }
    const q = item?.qty;
    if (typeof q !== "number" || !Number.isInteger(q) || q < 1 || q > 20) {
      throw new TRPCError({ code: "BAD_REQUEST", message: "수량은 1~20 사이의 정수여야 합니다" });
    }
    const existing = map.get(pid) || 0;
    const summed = existing + q;
    if (summed > 20) {
      throw new TRPCError({ code: "BAD_REQUEST", message: "동일 상품의 총 수량은 20개를 초과할 수 없습니다" });
    }
    map.set(pid, summed);
  }

  return Array.from(map.entries()).map(([productId, qty]) => ({ productId, qty }));
}

export function calculateProductCategorySnapshot(params: {
  policyVersion: number;
  quoteRevision: number;
  approvedBy: string;
  approvedAt: string;
  contractItems: ValidatedContractItem[];
  productsMap: Map<string, { id: string; name?: string; category?: string } | null | undefined>;
  commission: CommissionSettings | null | undefined;
}): RewardPricingSnapshot {
  if (!params.contractItems || params.contractItems.length === 0) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "계약 품목이 비어 있습니다" });
  }

  const items: PricingSnapshotItem[] = [];
  let totalAmount = 0;

  for (const it of params.contractItems) {
    const prod = params.productsMap.get(it.productId);
    if (!prod) {
      throw new TRPCError({ code: "PRECONDITION_FAILED", message: `등록되지 않은 상품입니다: ${it.productId}` });
    }
    const prodName = prod.name || prod.id || it.productId;
    if (!prod.category || !prod.category.trim()) {
      throw new TRPCError({ code: "PRECONDITION_FAILED", message: `상품 카테고리가 없습니다: ${prodName}` });
    }
    const unitPrice = unitPriceFor(prod.category, params.commission);
    if (unitPrice === null || unitPrice < 0) {
      throw new TRPCError({ code: "PRECONDITION_FAILED", message: `단가 설정이 없습니다: ${prodName}` });
    }
    const itemAmount = unitPrice * it.qty;
    totalAmount += itemAmount;
    items.push({
      productId: it.productId,
      name: prodName,
      category: prod.category,
      unitPrice,
      qty: it.qty,
    });
  }

  return {
    policyVersion: params.policyVersion,
    mode: "product_category",
    items,
    amount: Math.round(totalAmount),
    quoteRevision: params.quoteRevision,
    approvedBy: params.approvedBy,
    approvedAt: params.approvedAt,
  };
}

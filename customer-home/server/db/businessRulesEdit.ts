import { Timestamp } from "firebase-admin/firestore";
import { TRPCError } from "@trpc/server";
import { firestore } from "../_core/firestore.js";
import { serialize } from "./business.shared.js";
import { invalidatePublicRead } from "./publicReadCache.js";

export type UpdatePromotionRuleInput = {
  name?: string;
  description?: string | null;
  productIds?: string[];
  minProductCount?: number;
  benefitMessage?: string;
};

export async function updatePromotionRule(id: string, patch: UpdatePromotionRuleInput): Promise<void> {
  const ref = firestore.collection("promotionRules").doc(id);
  const snap = await ref.get();
  if (!snap.exists) {
    throw new TRPCError({ code: "NOT_FOUND", message: "프로모션 규칙을 찾을 수 없습니다." });
  }

  const current = snap.data() || {};
  const updates: Record<string, unknown> = {};

  if (patch.name !== undefined) updates.name = patch.name;
  if (patch.description !== undefined) updates.description = patch.description;

  const currentConditions = (current.conditionsJson ?? {}) as Record<string, unknown>;
  let condChanged = false;
  const newConditions = { ...currentConditions };

  if (patch.productIds !== undefined) {
    newConditions.productIds = patch.productIds;
    condChanged = true;
  }
  if (patch.minProductCount !== undefined) {
    newConditions.minProductCount = patch.minProductCount;
    condChanged = true;
  }
  if (condChanged) updates.conditionsJson = newConditions;

  if (patch.benefitMessage !== undefined) {
    const currentBenefit = (current.benefitJson ?? {}) as Record<string, unknown>;
    updates.benefitJson = { ...currentBenefit, message: patch.benefitMessage };
  }

  updates.updatedAt = Timestamp.now();
  await ref.update(serialize(updates));
  await invalidatePublicRead("growth");
}

export async function deletePromotionRule(id: string): Promise<void> {
  const ref = firestore.collection("promotionRules").doc(id);
  const snap = await ref.get();
  if (!snap.exists) {
    throw new TRPCError({ code: "NOT_FOUND", message: "프로모션 규칙을 찾을 수 없습니다." });
  }
  await ref.delete();
  await invalidatePublicRead("growth");
}

export type UpdateCompatibilityRuleInput = {
  name?: string;
  description?: string | null;
  productIds?: string[];
  message?: string;
};

export async function updateCompatibilityRule(id: string, patch: UpdateCompatibilityRuleInput): Promise<void> {
  const ref = firestore.collection("productCompatibilityRules").doc(id);
  const snap = await ref.get();
  if (!snap.exists) {
    throw new TRPCError({ code: "NOT_FOUND", message: "결합 추천 규칙을 찾을 수 없습니다." });
  }

  const updates: Record<string, unknown> = {};
  if (patch.name !== undefined) updates.name = patch.name;
  if (patch.description !== undefined) updates.description = patch.description;
  if (patch.productIds !== undefined) updates.productIds = patch.productIds;
  if (patch.message !== undefined) updates.message = patch.message;

  updates.updatedAt = Timestamp.now();
  await ref.update(serialize(updates));
  await invalidatePublicRead("growth");
}

export async function deleteCompatibilityRule(id: string): Promise<void> {
  const ref = firestore.collection("productCompatibilityRules").doc(id);
  const snap = await ref.get();
  if (!snap.exists) {
    throw new TRPCError({ code: "NOT_FOUND", message: "결합 추천 규칙을 찾을 수 없습니다." });
  }
  await ref.delete();
  await invalidatePublicRead("growth");
}

import { Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { toDate, serialize } from "./business.shared.js";
import { invalidatePublicRead, deletePublicReadStale } from "./publicReadCache.js";

export type PromotionRule = {
  id: string;
  name: string;
  description?: string | null;
  status: "draft" | "active" | "paused" | "expired";
  priority: number;
  conditionsJson: unknown;
  benefitJson: unknown;
  startsAt?: Date | null;
  endsAt?: Date | null;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
};
export type InsertPromotionRule = Omit<PromotionRule, "id" | "createdAt" | "updatedAt"> & { id?: string; createdAt?: Date; updatedAt?: Date };

export type ProductCompatibilityRule = {
  id: string;
  name: string;
  ruleType: "compatible" | "recommended" | "requires_review" | "excluded";
  productIds: string[];
  message: string;
  active: number;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
};
export type InsertProductCompatibilityRule = Omit<ProductCompatibilityRule, "id" | "createdAt" | "updatedAt"> & { id?: string; createdAt?: Date; updatedAt?: Date };

export type ConversionExperiment = {
  id: string;
  name: string;
  status: "draft" | "running" | "paused" | "completed";
  target: string;
  variantsJson: unknown;
  goalEvent: string;
  startsAt?: Date | null;
  endsAt?: Date | null;
  createdBy: string;
  createdAt: Date;
};
export type InsertConversionExperiment = Omit<ConversionExperiment, "id" | "createdAt"> & { id?: string; createdAt?: Date };

function toPromotionRule(id: string, d: Record<string, any> = {}): PromotionRule {
  return {
    id,
    name: d.name ?? "",
    description: d.description ?? null,
    status: d.status ?? "draft",
    priority: d.priority ?? 100,
    conditionsJson: d.conditionsJson ?? {},
    benefitJson: d.benefitJson ?? {},
    startsAt: toDate(d.startsAt) ?? null,
    endsAt: toDate(d.endsAt) ?? null,
    createdBy: d.createdBy ?? "",
    createdAt: toDate(d.createdAt) ?? new Date(),
    updatedAt: toDate(d.updatedAt) ?? new Date(),
  };
}

export async function listPromotionRules(opts?: { activeOnly?: boolean; id?: string }): Promise<PromotionRule[]> {
  if (opts?.id) {
    const snap = await firestore.collection("promotionRules").doc(opts.id).get();
    if (!snap.exists) return [];
    const d = snap.data();
    if (!d) return [];
    return [toPromotionRule(snap.id, d)];
  }

  if (opts?.activeOnly) {
    // ponytail: 활성 200건 초과 시 상한, 넘으면 복합 색인 쿼리로
    const snap = await firestore.collection("promotionRules").where("status", "==", "active").limit(200).get();
    const rules = snap.docs.map((doc) => toPromotionRule(doc.id, doc.data()));
    return rules.sort((a, b) => {
      if (a.priority !== b.priority) return a.priority - b.priority;
      const aTime = a.createdAt ? a.createdAt.getTime() : 0;
      const bTime = b.createdAt ? b.createdAt.getTime() : 0;
      return bTime - aTime;
    });
  }

  const snap = await firestore.collection("promotionRules").orderBy("priority", "asc").orderBy("createdAt", "desc").limit(200).get();
  return snap.docs.map((doc) => toPromotionRule(doc.id, doc.data()));
}

export async function createPromotionRule(input: InsertPromotionRule): Promise<string> {
  const docRef = await firestore.collection("promotionRules").add({
    ...serialize(input as Record<string, unknown>),
    createdAt: Timestamp.now(),
    updatedAt: Timestamp.now(),
  });
  await invalidatePublicRead("growth");
  await deletePublicReadStale("growth:public");
  return docRef.id;
}

export async function updatePromotionRule(id: string, patch: Partial<InsertPromotionRule>): Promise<void> {
  await firestore.collection("promotionRules").doc(id).update({
    ...serialize(patch as Record<string, unknown>),
    updatedAt: Timestamp.now(),
  });
  await invalidatePublicRead("growth");
  await deletePublicReadStale("growth:public");
}

export async function listProductCompatibilityRules(activeOnly = false): Promise<ProductCompatibilityRule[]> {
  let q: FirebaseFirestore.Query = firestore.collection("productCompatibilityRules");
  if (activeOnly) q = q.where("active", "==", 1);
  const snap = await q.orderBy("createdAt", "desc").get();
  return snap.docs.map((doc) => {
    const d = doc.data();
    return {
      id: doc.id,
      name: d.name ?? "",
      ruleType: d.ruleType ?? "compatible",
      productIds: d.productIds ?? [],
      message: d.message ?? "",
      active: d.active ?? 1,
      createdBy: d.createdBy ?? "",
      createdAt: toDate(d.createdAt) ?? new Date(),
      updatedAt: toDate(d.updatedAt) ?? new Date(),
    };
  });
}

export async function createProductCompatibilityRule(input: InsertProductCompatibilityRule): Promise<string> {
  const docRef = await firestore.collection("productCompatibilityRules").add({
    ...serialize(input as Record<string, unknown>),
    createdAt: Timestamp.now(),
    updatedAt: Timestamp.now(),
  });
  await invalidatePublicRead("growth");
  await deletePublicReadStale("growth:public");
  return docRef.id;
}

export async function updateProductCompatibilityRule(id: string, patch: Partial<InsertProductCompatibilityRule>): Promise<void> {
  await firestore.collection("productCompatibilityRules").doc(id).update({
    ...serialize(patch as Record<string, unknown>),
    updatedAt: Timestamp.now(),
  });
  await invalidatePublicRead("growth");
  await deletePublicReadStale("growth:public");
}

export async function listConversionExperiments(): Promise<ConversionExperiment[]> {
  const snap = await firestore.collection("conversionExperiments").orderBy("createdAt", "desc").get();
  return snap.docs.map((doc) => {
    const d = doc.data();
    return {
      id: doc.id,
      name: d.name ?? "",
      status: d.status ?? "draft",
      target: d.target ?? "",
      variantsJson: d.variantsJson ?? {},
      goalEvent: d.goalEvent ?? "",
      startsAt: toDate(d.startsAt) ?? null,
      endsAt: toDate(d.endsAt) ?? null,
      createdBy: d.createdBy ?? "",
      createdAt: toDate(d.createdAt) ?? new Date(),
    };
  });
}

export async function createConversionExperiment(input: InsertConversionExperiment): Promise<string> {
  const docRef = await firestore.collection("conversionExperiments").add({
    ...serialize(input as Record<string, unknown>),
    createdAt: Timestamp.now(),
  });
  return docRef.id;
}

export async function updateConversionExperiment(id: string, patch: Partial<InsertConversionExperiment>): Promise<void> {
  await firestore.collection("conversionExperiments").doc(id).update(serialize(patch as Record<string, unknown>));
}

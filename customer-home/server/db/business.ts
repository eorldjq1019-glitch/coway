import { Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";

export type SharedPlanInput = {
  token: string;
  productIds: string[];
  term: string;
  budget: string;
  monthlyTotal: number;
  brandMessage: string;
  expiresAt: Date;
};

export type SharedRentalPlan = {
  id: string;
  token: string;
  productIds: string[];
  term: string;
  budget: string;
  monthlyTotal: number;
  brandMessage: string;
  expiresAt: Date;
  createdAt: Date;
};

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

export type OrganizationUnit = {
  id: string;
  name: string;
  unitType: "headquarters" | "branch" | "partner" | "dealer";
  code: string;
  parentId?: string | null;
  active: number;
  createdAt: Date;
};
export type InsertOrganizationUnit = Omit<OrganizationUnit, "id" | "createdAt"> & { id?: string; createdAt?: Date };

export type BusinessAccount = {
  id: string;
  organizationUnitId?: string | null;
  companyName: string;
  businessNumber?: string | null;
  contactName: string;
  contactEmail?: string | null;
  contactPhone?: string | null;
  status: "prospect" | "qualified" | "quote" | "won" | "lost";
  createdAt: Date;
};
export type InsertBusinessAccount = Omit<BusinessAccount, "id" | "createdAt"> & { id?: string; createdAt?: Date };

export type ContractHandoff = {
  id: string;
  consultationId?: string | null;
  quoteId?: string | null;
  status: "not_ready" | "ready_for_provider" | "provider_connected" | "sent" | "signed" | "void";
  providerKey?: string | null;
  payloadJson: unknown;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
};
export type InsertContractHandoff = Omit<ContractHandoff, "id" | "createdAt" | "updatedAt"> & { id?: string; createdAt?: Date; updatedAt?: Date };

export type IntegrationSyncJob = {
  id: string;
  connector: string;
  entityType: string;
  entityId: string;
  action: string;
  payloadJson: unknown;
  status: "pending" | "retrying" | "succeeded" | "failed" | "paused";
  attemptCount: number;
  lastError?: string | null;
  nextRetryAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
};
export type InsertIntegrationSyncJob = Omit<IntegrationSyncJob, "id" | "createdAt" | "updatedAt"> & { id?: string; createdAt?: Date; updatedAt?: Date };

export type OperationalIncident = {
  id: string;
  title: string;
  severity: "low" | "medium" | "high" | "critical";
  status: "open" | "investigating" | "mitigated" | "resolved";
  affectedService: string;
  ownerId?: string | null;
  details?: string | null;
  detectedAt: Date;
  resolvedAt?: Date | null;
};
export type InsertOperationalIncident = Omit<OperationalIncident, "id" | "detectedAt"> & { id?: string; detectedAt?: Date };

export type RecoveryDrill = {
  id: string;
  scope: string;
  status: "planned" | "running" | "passed" | "failed";
  targetRpoMinutes: number;
  targetRtoMinutes: number;
  evidenceJson?: unknown;
  performedBy?: string | null;
  performedAt?: Date | null;
  createdAt: Date;
};
export type InsertRecoveryDrill = Omit<RecoveryDrill, "id" | "createdAt"> & { id?: string; createdAt?: Date };

function toDate(val: unknown): Date | undefined {
  if (!val) return undefined;
  if (val instanceof Date) return val;
  if (typeof (val as { toDate?: () => Date }).toDate === "function") return (val as { toDate: () => Date }).toDate();
  if (typeof val === "string" || typeof val === "number") {
    const d = new Date(val);
    return isNaN(d.getTime()) ? undefined : d;
  }
  return undefined;
}

function serialize(data: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(data)) {
    if (v !== undefined) result[k] = v instanceof Date ? Timestamp.fromDate(v) : v;
  }
  return result;
}

export function isSharePlanExpired(expiresAt: Date, now = new Date()) {
  return expiresAt.getTime() <= now.getTime();
}

export async function createSharedRentalPlan(input: SharedPlanInput) {
  const existing = await firestore.collection("sharedRentalPlans").where("token", "==", input.token).limit(1).get();
  if (!existing.empty) throw new Error(`이미 존재하는 공유 토큰입니다: ${input.token}`);
  await firestore.collection("sharedRentalPlans").add({
    ...input,
    expiresAt: Timestamp.fromDate(input.expiresAt),
    createdAt: Timestamp.now(),
  });
  return input;
}

export async function getActiveSharedRentalPlan(token: string): Promise<SharedRentalPlan | null> {
  const snap = await firestore.collection("sharedRentalPlans").where("token", "==", token).limit(1).get();
  if (snap.empty) return null;
  const doc = snap.docs[0];
  const d = doc?.data() ?? {};
  const expiresAt = toDate(d.expiresAt);
  if (!expiresAt || isSharePlanExpired(expiresAt)) return null;
  return {
    id: doc?.id ?? "",
    token: (d.token as string) ?? "",
    productIds: (d.productIds as string[]) ?? [],
    term: (d.term as string) ?? "",
    budget: (d.budget as string) ?? "",
    monthlyTotal: (d.monthlyTotal as number) ?? 0,
    brandMessage: (d.brandMessage as string) ?? "",
    expiresAt,
    createdAt: toDate(d.createdAt) ?? new Date(),
  };
}

export async function listPromotionRules(): Promise<PromotionRule[]> {
  const snap = await firestore.collection("promotionRules").orderBy("priority", "asc").orderBy("createdAt", "desc").get();
  return snap.docs.map((doc) => {
    const d = doc.data();
    return {
      id: doc.id,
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
  });
}

export async function createPromotionRule(input: InsertPromotionRule): Promise<string> {
  const docRef = await firestore.collection("promotionRules").add({
    ...serialize(input as Record<string, unknown>),
    createdAt: Timestamp.now(),
    updatedAt: Timestamp.now(),
  });
  return docRef.id;
}

export async function updatePromotionRule(id: string, patch: Partial<InsertPromotionRule>): Promise<void> {
  await firestore.collection("promotionRules").doc(id).update({
    ...serialize(patch as Record<string, unknown>),
    updatedAt: Timestamp.now(),
  });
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
  return docRef.id;
}

export async function updateProductCompatibilityRule(id: string, patch: Partial<InsertProductCompatibilityRule>): Promise<void> {
  await firestore.collection("productCompatibilityRules").doc(id).update({
    ...serialize(patch as Record<string, unknown>),
    updatedAt: Timestamp.now(),
  });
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

export async function listOrganizationUnits(): Promise<OrganizationUnit[]> {
  const snap = await firestore.collection("organizationUnits").orderBy("name").get();
  return snap.docs.map((doc) => {
    const d = doc.data();
    return {
      id: doc.id,
      name: d.name ?? "",
      unitType: d.unitType ?? "headquarters",
      code: d.code ?? "",
      parentId: d.parentId ?? null,
      active: d.active ?? 1,
      createdAt: toDate(d.createdAt) ?? new Date(),
    };
  });
}

export async function createOrganizationUnit(input: InsertOrganizationUnit): Promise<string> {
  if (input.code) {
    const existing = await firestore.collection("organizationUnits").where("code", "==", input.code).limit(1).get();
    if (!existing.empty) throw new Error(`이미 존재하는 조직 코드입니다: ${input.code}`);
  }
  const docRef = await firestore.collection("organizationUnits").add({
    ...serialize(input as Record<string, unknown>),
    createdAt: Timestamp.now(),
  });
  return docRef.id;
}

export async function listBusinessAccounts(): Promise<BusinessAccount[]> {
  const snap = await firestore.collection("businessAccounts").orderBy("createdAt", "desc").limit(300).get();
  return snap.docs.map((doc) => {
    const d = doc.data();
    return {
      id: doc.id,
      organizationUnitId: d.organizationUnitId ?? null,
      companyName: d.companyName ?? "",
      businessNumber: d.businessNumber ?? null,
      contactName: d.contactName ?? "",
      contactEmail: d.contactEmail ?? null,
      contactPhone: d.contactPhone ?? null,
      status: d.status ?? "prospect",
      createdAt: toDate(d.createdAt) ?? new Date(),
    };
  });
}

export async function createBusinessAccount(input: InsertBusinessAccount): Promise<string> {
  const docRef = await firestore.collection("businessAccounts").add({
    ...serialize(input as Record<string, unknown>),
    createdAt: Timestamp.now(),
  });
  return docRef.id;
}

export async function listContractHandoffs(): Promise<ContractHandoff[]> {
  const snap = await firestore.collection("contractHandoffs").orderBy("createdAt", "desc").limit(300).get();
  return snap.docs.map((doc) => {
    const d = doc.data();
    return {
      id: doc.id,
      consultationId: d.consultationId ?? null,
      quoteId: d.quoteId ?? null,
      status: d.status ?? "not_ready",
      providerKey: d.providerKey ?? null,
      payloadJson: d.payloadJson ?? {},
      createdBy: d.createdBy ?? "",
      createdAt: toDate(d.createdAt) ?? new Date(),
      updatedAt: toDate(d.updatedAt) ?? new Date(),
    };
  });
}

export async function createContractHandoff(input: InsertContractHandoff): Promise<string> {
  const docRef = await firestore.collection("contractHandoffs").add({
    ...serialize(input as Record<string, unknown>),
    createdAt: Timestamp.now(),
    updatedAt: Timestamp.now(),
  });
  return docRef.id;
}

export async function updateContractHandoff(id: string, patch: Partial<InsertContractHandoff>): Promise<void> {
  await firestore.collection("contractHandoffs").doc(id).update({
    ...serialize(patch as Record<string, unknown>),
    updatedAt: Timestamp.now(),
  });
}

export async function listIntegrationSyncJobs(): Promise<IntegrationSyncJob[]> {
  const snap = await firestore.collection("integrationSyncJobs").orderBy("updatedAt", "desc").limit(300).get();
  return snap.docs.map((doc) => {
    const d = doc.data();
    return {
      id: doc.id,
      connector: d.connector ?? "",
      entityType: d.entityType ?? "",
      entityId: d.entityId ?? "",
      action: d.action ?? "",
      payloadJson: d.payloadJson ?? {},
      status: d.status ?? "pending",
      attemptCount: d.attemptCount ?? 0,
      lastError: d.lastError ?? null,
      nextRetryAt: toDate(d.nextRetryAt) ?? null,
      createdAt: toDate(d.createdAt) ?? new Date(),
      updatedAt: toDate(d.updatedAt) ?? new Date(),
    };
  });
}

export async function createIntegrationSyncJob(input: InsertIntegrationSyncJob): Promise<string> {
  const docRef = await firestore.collection("integrationSyncJobs").add({
    ...serialize(input as Record<string, unknown>),
    attemptCount: input.attemptCount ?? 0,
    status: input.status ?? "pending",
    createdAt: Timestamp.now(),
    updatedAt: Timestamp.now(),
  });
  return docRef.id;
}

export async function updateIntegrationSyncJob(id: string, patch: Partial<InsertIntegrationSyncJob>): Promise<void> {
  await firestore.collection("integrationSyncJobs").doc(id).update({
    ...serialize(patch as Record<string, unknown>),
    updatedAt: Timestamp.now(),
  });
}

export async function listOperationalIncidents(): Promise<OperationalIncident[]> {
  const snap = await firestore.collection("operationalIncidents").orderBy("detectedAt", "desc").limit(200).get();
  return snap.docs.map((doc) => {
    const d = doc.data();
    return {
      id: doc.id,
      title: d.title ?? "",
      severity: d.severity ?? "medium",
      status: d.status ?? "open",
      affectedService: d.affectedService ?? "",
      ownerId: d.ownerId ?? null,
      details: d.details ?? null,
      detectedAt: toDate(d.detectedAt) ?? new Date(),
      resolvedAt: toDate(d.resolvedAt) ?? null,
    };
  });
}

export async function createOperationalIncident(input: InsertOperationalIncident): Promise<string> {
  const docRef = await firestore.collection("operationalIncidents").add({
    ...serialize(input as Record<string, unknown>),
    detectedAt: input.detectedAt ? Timestamp.fromDate(input.detectedAt) : Timestamp.now(),
  });
  return docRef.id;
}

export async function updateOperationalIncident(id: string, patch: Partial<InsertOperationalIncident>): Promise<void> {
  await firestore.collection("operationalIncidents").doc(id).update(serialize(patch as Record<string, unknown>));
}

export async function listRecoveryDrills(): Promise<RecoveryDrill[]> {
  const snap = await firestore.collection("recoveryDrills").orderBy("createdAt", "desc").limit(200).get();
  return snap.docs.map((doc) => {
    const d = doc.data();
    return {
      id: doc.id,
      scope: d.scope ?? "",
      status: d.status ?? "planned",
      targetRpoMinutes: d.targetRpoMinutes ?? 1440,
      targetRtoMinutes: d.targetRtoMinutes ?? 240,
      evidenceJson: d.evidenceJson ?? null,
      performedBy: d.performedBy ?? null,
      performedAt: toDate(d.performedAt) ?? null,
      createdAt: toDate(d.createdAt) ?? new Date(),
    };
  });
}

export async function createRecoveryDrill(input: InsertRecoveryDrill): Promise<string> {
  const docRef = await firestore.collection("recoveryDrills").add({
    ...serialize(input as Record<string, unknown>),
    createdAt: Timestamp.now(),
  });
  return docRef.id;
}

export async function updateRecoveryDrill(id: string, patch: Partial<InsertRecoveryDrill>): Promise<void> {
  await firestore.collection("recoveryDrills").doc(id).update(serialize(patch as Record<string, unknown>));
}

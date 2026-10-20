import { Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { toDate, serialize } from "./business.shared.js";
import { cachedRead, invalidateRead } from "./readCache.js";

export type OrganizationUnit = { id: string; name: string; unitType: "headquarters" | "branch" | "partner" | "dealer"; code: string; parentId?: string | null; active: number; createdAt: Date };
export type InsertOrganizationUnit = Omit<OrganizationUnit, "id" | "createdAt"> & { id?: string; createdAt?: Date };
export type BusinessAccount = { id: string; organizationUnitId?: string | null; companyName: string; businessNumber?: string | null; contactName: string; contactEmail?: string | null; contactPhone?: string | null; status: "prospect" | "qualified" | "quote" | "won" | "lost"; createdAt: Date };
export type InsertBusinessAccount = Omit<BusinessAccount, "id" | "createdAt"> & { id?: string; createdAt?: Date };
export type ContractHandoff = { id: string; consultationId?: string | null; quoteId?: string | null; status: "not_ready" | "ready_for_provider" | "provider_connected" | "sent" | "signed" | "void"; providerKey?: string | null; payloadJson: unknown; createdBy: string; createdAt: Date; updatedAt: Date };
export type InsertContractHandoff = Omit<ContractHandoff, "id" | "createdAt" | "updatedAt"> & { id?: string; createdAt?: Date; updatedAt?: Date };
export type IntegrationSyncJob = { id: string; connector: string; entityType: string; entityId: string; action: string; payloadJson: unknown; status: "pending" | "retrying" | "succeeded" | "failed" | "paused"; attemptCount: number; lastError?: string | null; nextRetryAt?: Date | null; createdAt: Date; updatedAt: Date };
export type InsertIntegrationSyncJob = Omit<IntegrationSyncJob, "id" | "createdAt" | "updatedAt"> & { id?: string; createdAt?: Date; updatedAt?: Date };

export async function getOrganizationUnitFresh(id: string): Promise<OrganizationUnit | null> {
  if (!id) return null;
  const doc = await firestore.collection("organizationUnits").doc(id).get();
  if (!doc.exists) return null;
  const d = doc.data() ?? {};
  if (d.deleted === true || d.deletedAt || d.isDeleted === true) return null;
  return {
    id: doc.id,
    name: d.name ?? "",
    unitType: d.unitType ?? "headquarters",
    code: d.code ?? "",
    parentId: d.parentId ?? null,
    active: d.active ?? 1,
    createdAt: toDate(d.createdAt) ?? new Date(),
  };
}

export async function listOrganizationUnits(): Promise<OrganizationUnit[]> {
  return cachedRead("orgUnits", 60_000, async () => {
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
  });
}
listOrganizationUnits.clearCache = () => invalidateRead("orgUnits");

export async function createOrganizationUnit(input: InsertOrganizationUnit): Promise<string> {
  if (input.code) {
    const existing = await firestore.collection("organizationUnits").where("code", "==", input.code).limit(1).get();
    if (!existing.empty) throw new Error(`이미 존재하는 조직 코드입니다: ${input.code}`);
  }
  const docRef = await firestore.collection("organizationUnits").add({
    ...serialize(input as Record<string, unknown>),
    createdAt: Timestamp.now(),
  });
  invalidateRead("orgUnits");
  return docRef.id;
}

export async function updateOrganizationUnit(
  id: string,
  patch: { name?: string; parentId?: string | null; active?: number; code?: string },
): Promise<void> {
  if (patch.code) {
    const existing = await firestore.collection("organizationUnits").where("code", "==", patch.code).limit(1).get();
    if (!existing.empty && existing.docs[0].id !== id) {
      throw new Error("이미 사용 중인 고유 코드입니다.");
    }
  }
  await firestore.collection("organizationUnits").doc(id).update({
    ...serialize(patch as Record<string, unknown>),
  });
  invalidateRead("orgUnits");
}

export async function deleteOrganizationUnit(id: string): Promise<void> {
  const childSnap = await firestore.collection("organizationUnits").where("parentId", "==", id).limit(1).get();
  if (!childSnap.empty) {
    throw new Error("하위 조직이 있어 삭제할 수 없습니다. 먼저 하위 조직을 옮기거나 삭제하세요.");
  }
  const usersSnap = await firestore.collection("users").where("branchId", "==", id).get();
  if (!usersSnap.empty) {
    throw new Error(`이 지점에 소속된 직원이 ${usersSnap.size}명 있습니다. 먼저 다른 지점으로 옮기세요.`);
  }
  const consultSnap = await firestore.collection("consultationRequests").where("branchId", "==", id).limit(1).get();
  if (!consultSnap.empty) {
    throw new Error("이 지점에 연결된 상담이 있어 삭제할 수 없습니다. 상담을 다른 지점으로 옮기거나 지점을 비활성화하세요.");
  }
  await firestore.collection("organizationUnits").doc(id).delete();
  invalidateRead("orgUnits");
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

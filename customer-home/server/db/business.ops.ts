import { Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { toDate, serialize } from "./business.shared.js";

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

import { Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { toFirestoreDoc, fromFirestoreDoc } from "./admin.shared.js";

export type ScheduledPublicationStatus = "scheduled" | "completed" | "cancelled" | "failed";

export type ScheduledPublication = {
  id: string;
  taskUid: string;
  sceneId: string;
  productIds: string[];
  publishAt: Date;
  timezone: string;
  status: ScheduledPublicationStatus;
  createdBy: string;
  createdAt: Date;
};

export type InsertScheduledPublication = Omit<ScheduledPublication, "id" | "createdAt"> & {
  id?: string;
  timezone?: string;
  status?: ScheduledPublicationStatus;
  createdAt?: Date;
};

export type ScheduledPublicationRunStatus = "running" | "completed" | "failed" | "retrying";

export type ScheduledPublicationRun = {
  id: string;
  taskUid: string;
  sceneId: string;
  status: ScheduledPublicationRunStatus;
  attempt: number;
  errorMessage?: string | null;
  startedAt: Date;
  finishedAt?: Date | null;
};

export type InsertScheduledPublicationRun = Omit<ScheduledPublicationRun, "id" | "startedAt"> & {
  id?: string;
  attempt?: number;
  startedAt?: Date;
};

export type PublicationVersionStatus = "draft" | "pending_review" | "approved" | "published" | "rolled_back";

export type PublicationVersion = {
  id: string;
  sceneId: string;
  versionNo: number;
  status: PublicationVersionStatus;
  productIds: string[];
  createdBy: string;
  approvedBy?: string | null;
  createdAt: Date;
  publishedAt?: Date | null;
};

export type InsertPublicationVersion = Omit<PublicationVersion, "id" | "createdAt"> & {
  id?: string;
  createdAt?: Date;
};

export async function createScheduledPublication(input: InsertScheduledPublication): Promise<InsertScheduledPublication> {
  await firestore.collection("scheduledPublications").add(toFirestoreDoc({
    taskUid: input.taskUid,
    sceneId: input.sceneId,
    productIds: input.productIds,
    publishAt: input.publishAt,
    timezone: input.timezone ?? "Asia/Seoul",
    status: input.status ?? "scheduled",
    createdBy: input.createdBy,
    createdAt: input.createdAt ?? new Date(),
  }));
  return input;
}

export async function listScheduledPublications(createdBy?: string): Promise<ScheduledPublication[]> {
  let query: FirebaseFirestore.Query = firestore.collection("scheduledPublications");
  if (createdBy) query = query.where("createdBy", "==", createdBy);
  query = query.orderBy("publishAt", "desc");
  const snapshot = await query.get();
  return snapshot.docs.map((doc) => fromFirestoreDoc<ScheduledPublication>(doc));
}

export async function getScheduledPublicationByTaskUid(taskUid: string): Promise<ScheduledPublication | null> {
  const snapshot = await firestore.collection("scheduledPublications").where("taskUid", "==", taskUid).limit(1).get();
  if (snapshot.empty) return null;
  return fromFirestoreDoc<ScheduledPublication>(snapshot.docs[0]);
}

export async function updateScheduledPublicationStatus(
  taskUid: string,
  status: ScheduledPublicationStatus,
  publishAt?: Date
): Promise<void> {
  const snapshot = await firestore.collection("scheduledPublications").where("taskUid", "==", taskUid).limit(1).get();
  if (snapshot.empty) return;
  const updateData: Record<string, unknown> = { status };
  if (publishAt) updateData.publishAt = Timestamp.fromDate(publishAt);
  await snapshot.docs[0].ref.update(updateData);
}

export async function addScheduledPublicationRun(input: InsertScheduledPublicationRun): Promise<void> {
  await firestore.collection("scheduledPublicationRuns").add(toFirestoreDoc({
    taskUid: input.taskUid,
    sceneId: input.sceneId,
    status: input.status,
    attempt: input.attempt ?? 1,
    errorMessage: input.errorMessage ?? null,
    startedAt: input.startedAt ?? new Date(),
    finishedAt: input.finishedAt ?? null,
  }));
}

export async function listScheduledPublicationRuns(taskUid?: string): Promise<ScheduledPublicationRun[]> {
  let query: FirebaseFirestore.Query = firestore.collection("scheduledPublicationRuns");
  if (taskUid) query = query.where("taskUid", "==", taskUid);
  query = query.orderBy("startedAt", "desc");
  const snapshot = await query.get();
  return snapshot.docs.map((doc) => fromFirestoreDoc<ScheduledPublicationRun>(doc));
}

export async function updateScheduledPublicationRun(
  id: string | number,
  patch: Partial<InsertScheduledPublicationRun>
): Promise<void> {
  await firestore.collection("scheduledPublicationRuns").doc(String(id)).update(toFirestoreDoc(patch as Record<string, unknown>));
}

export async function createPublicationVersion(input: InsertPublicationVersion): Promise<void> {
  await firestore.collection("publicationVersions").add(toFirestoreDoc({
    sceneId: input.sceneId,
    versionNo: input.versionNo,
    status: input.status,
    productIds: input.productIds,
    createdBy: input.createdBy,
    approvedBy: input.approvedBy ?? null,
    createdAt: input.createdAt ?? new Date(),
    publishedAt: input.publishedAt ?? null,
  }));
}

export async function listPublicationVersions(sceneId?: string): Promise<PublicationVersion[]> {
  let query: FirebaseFirestore.Query = firestore.collection("publicationVersions");
  if (sceneId) query = query.where("sceneId", "==", sceneId);
  query = query.orderBy("createdAt", "desc");
  const snapshot = await query.get();
  return snapshot.docs.map((doc) => fromFirestoreDoc<PublicationVersion>(doc));
}

export async function updatePublicationVersionStatus(
  id: string | number,
  status: PublicationVersionStatus,
  actorId?: string
): Promise<void> {
  const updateData: Record<string, unknown> = { status };
  if (actorId) updateData.approvedBy = actorId;
  if (status === "published") updateData.publishedAt = Timestamp.fromDate(new Date());
  await firestore.collection("publicationVersions").doc(String(id)).update(updateData);
}

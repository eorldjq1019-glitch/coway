import { Timestamp, type DocumentData } from "firebase-admin/firestore";
import { TRPCError } from "@trpc/server";
import { firestore } from "../_core/firestore.js";
import { normalizeHomeLayout, DEFAULT_HOME_LAYOUT, type HomeLayout, type SectionId } from "../../shared/homeLayout.js";

export interface HomeLayoutRevision {
  id: string; layout: HomeLayout; kind: "draft" | "published";
  baseRevisionId: string | null; createdBy: string; createdAt: Date; note: string | null;
}
export interface HomeLayoutPointer {
  publishedRevisionId: string | null; draftRevisionId: string | null;
  updatedAt: Date | null; updatedBy: string | null;
}
export interface HomeLayoutActor { id: string; email?: string | null; }
export interface EditorState {
  pointer: HomeLayoutPointer; draft: HomeLayout | null; published: HomeLayout | null;
  history: Array<{ id: string; createdBy: string; createdAt: Date; note: string | null; kind: "publish" | "rollback" }>;
}
export interface LayoutDiffSummary {
  orderChanged: boolean; visibilityChanges: Array<{ id: SectionId; from: boolean; to: boolean }>;
  categoryShortcutsSummary: { beforeCount: number; afterCount: number; changed: boolean };
  productFinderSummary: { needsKeys: string[]; spacesKeys: string[]; changed: boolean };
  recommendChanged: boolean;
}
function getActorInfo(actor: HomeLayoutActor | string): { id: string; email: string | null } {
  return typeof actor === "string" ? { id: actor, email: null } : { id: actor.id, email: actor.email ?? null };
}
function parseDate(v: unknown): Date {
  if (v instanceof Date) return v;
  if ((v as Timestamp)?.toDate) return (v as Timestamp).toDate();
  const s = (v as { _seconds?: number })?._seconds;
  return typeof s === "number" ? new Date(s * 1000) : new Date(v as string | number);
}
export function summarizeLayoutDiff(before: HomeLayout | null, after: HomeLayout): LayoutDiffSummary {
  if (!before) {
    return {
      orderChanged: true,
      visibilityChanges: after.sections.map((s) => ({ id: s.id, from: false, to: s.visible })),
      categoryShortcutsSummary: { beforeCount: 0, afterCount: after.categoryShortcuts.length, changed: true },
      productFinderSummary: { needsKeys: Object.keys(after.productFinder.needs), spacesKeys: Object.keys(after.productFinder.spaces), changed: true },
      recommendChanged: after.recommendProductIds.length > 0,
    };
  }
  const vis: Array<{ id: SectionId; from: boolean; to: boolean }> = [];
  for (const s of after.sections) {
    const prev = before.sections.find((x) => x.id === s.id);
    if (prev && prev.visible !== s.visible) vis.push({ id: s.id, from: prev.visible, to: s.visible });
  }
  return {
    orderChanged: before.sections.map((s) => s.id).join(",") !== after.sections.map((s) => s.id).join(","),
    visibilityChanges: vis,
    categoryShortcutsSummary: {
      beforeCount: before.categoryShortcuts.length, afterCount: after.categoryShortcuts.length,
      changed: JSON.stringify(before.categoryShortcuts) !== JSON.stringify(after.categoryShortcuts),
    },
    productFinderSummary: {
      needsKeys: Object.keys(after.productFinder.needs), spacesKeys: Object.keys(after.productFinder.spaces),
      changed: JSON.stringify(after.productFinder) !== JSON.stringify(before.productFinder),
    },
    recommendChanged: JSON.stringify(before.recommendProductIds) !== JSON.stringify(after.recommendProductIds),
  };
}
export async function getPublishedLayout(): Promise<HomeLayout | null> {
  const pSnap = await firestore.doc("systemConfigs/homeLayout").get();
  const pubId = pSnap.data()?.publishedRevisionId as string | undefined;
  if (!pubId) return null;
  const revSnap = await firestore.collection("homeLayoutRevisions").doc(pubId).get();
  return revSnap.exists ? normalizeHomeLayout(revSnap.data()?.layout) : null;
}
export async function loadPublishedHomeLayout(): Promise<{ layout: HomeLayout; revisionId: string | null }> {
  const pData = (await firestore.doc("systemConfigs/homeLayout").get()).data();
  const pubId = (pData?.publishedRevisionId as string | undefined) ?? null;
  if (!pubId) return { layout: normalizeHomeLayout(DEFAULT_HOME_LAYOUT), revisionId: null };
  const revSnap = await firestore.collection("homeLayoutRevisions").doc(pubId).get();
  return { layout: revSnap.exists ? normalizeHomeLayout(revSnap.data()?.layout) : normalizeHomeLayout(DEFAULT_HOME_LAYOUT), revisionId: pubId };
}

export async function getEditorState(): Promise<EditorState> {
  const pSnap = await firestore.doc("systemConfigs/homeLayout").get();
  const pData = pSnap.data();
  const pointer: HomeLayoutPointer = {
    publishedRevisionId: (pData?.publishedRevisionId as string | undefined) ?? null,
    draftRevisionId: (pData?.draftRevisionId as string | undefined) ?? null,
    updatedAt: (pData?.updatedAt as Timestamp | undefined)?.toDate?.() ?? null,
    updatedBy: (pData?.updatedBy as string | undefined) ?? null,
  };
  const [draftSnap, pubSnap] = await Promise.all([
    pointer.draftRevisionId ? firestore.collection("homeLayoutRevisions").doc(pointer.draftRevisionId).get() : null,
    pointer.publishedRevisionId ? firestore.collection("homeLayoutRevisions").doc(pointer.publishedRevisionId).get() : null,
  ]);
  const rawHistory = Array.isArray(pData?.history) ? pData.history : [];
  const history = rawHistory.map((d: any) => ({
    id: String(d.id || ""), createdBy: String(d.createdBy || ""),
    createdAt: parseDate(d.createdAt), note: (d.note as string | undefined) ?? null,
    kind: (d.kind === "rollback" ? "rollback" : "publish") as "publish" | "rollback",
  }));
  return {
    pointer,
    draft: draftSnap?.exists ? normalizeHomeLayout(draftSnap.data()?.layout) : null,
    published: pubSnap?.exists ? normalizeHomeLayout(pubSnap.data()?.layout) : null,
    history,
  };
}
export async function saveDraft(input: {
  layout: unknown; baseRevisionId: string | null; actor: HomeLayoutActor | string; note?: string | null;
}): Promise<{ revisionId: string }> {
  return await firestore.runTransaction(async (tx) => {
    const pRef = firestore.doc("systemConfigs/homeLayout");
    const pSnap = await tx.get(pRef);
    const pData = pSnap.data();
    if ((input.baseRevisionId ?? null) !== ((pData?.draftRevisionId as string | undefined) ?? null)) {
      throw new TRPCError({ code: "CONFLICT", message: "DRAFT_CONFLICT" });
    }
    const revRef = firestore.collection("homeLayoutRevisions").doc(), now = Timestamp.now();
    const { id: actorId } = getActorInfo(input.actor);
    tx.create(revRef, {
      layout: normalizeHomeLayout(input.layout), kind: "draft",
      baseRevisionId: input.baseRevisionId ?? null, createdBy: actorId, createdAt: now, note: input.note ?? null,
    });
    tx.set(pRef, {
      publishedRevisionId: (pData?.publishedRevisionId as string | undefined) ?? null,
      draftRevisionId: revRef.id, updatedAt: now, updatedBy: actorId,
    }, { merge: true });
    return { revisionId: revRef.id };
  });
}
async function commitPublished(
  tx: FirebaseFirestore.Transaction, pData: DocumentData | undefined, targetSnap: FirebaseFirestore.DocumentSnapshot,
  actor: HomeLayoutActor | string, action: "home_layout.publish" | "home_layout.rollback",
  meta: { baseRevId: string; ignoredIssueCodes?: string[]; note?: string | null; label: string },
): Promise<{ publishedRevisionId: string }> {
  const curPubId = (pData?.publishedRevisionId as string | undefined) ?? null;
  let prevLayout: HomeLayout | null = null;
  if (curPubId) {
    const prevSnap = await tx.get(firestore.collection("homeLayoutRevisions").doc(curPubId));
    if (prevSnap.exists) prevLayout = (prevSnap.data()?.layout as HomeLayout) ?? null;
  }
  const newRevRef = firestore.collection("homeLayoutRevisions").doc(), now = Timestamp.now();
  const { id: actorId, email: actorEmail } = getActorInfo(actor);
  const layout = normalizeHomeLayout(targetSnap.data()?.layout);
  const curHistory = Array.isArray(pData?.history) ? pData.history : [];
  const history = [{
    id: newRevRef.id, createdBy: actorId, createdAt: now, note: meta.note ?? null,
    kind: action === "home_layout.publish" ? ("publish" as const) : ("rollback" as const),
  }, ...curHistory].slice(0, 20);
  tx.create(newRevRef, {
    layout, kind: "published", baseRevisionId: meta.baseRevId, createdBy: actorId, createdAt: now, note: meta.note ?? null,
  });
  tx.set(firestore.doc("systemConfigs/homeLayout"), {
    publishedRevisionId: newRevRef.id, draftRevisionId: (pData?.draftRevisionId as string | undefined) ?? null,
    updatedAt: now, updatedBy: actorId, history,
  }, { merge: true });
  tx.create(firestore.collection("auditLogs").doc(), {
    actorId, actorEmail, action, entityType: "homeLayout", entityId: newRevRef.id, entityLabel: meta.label,
    beforeJson: { revisionId: curPubId },
    afterJson: {
      revisionId: newRevRef.id, previousRevisionId: curPubId, baseRevisionId: meta.baseRevId,
      targetRevisionId: meta.baseRevId, diff: summarizeLayoutDiff(prevLayout, layout),
      ignoredIssueCodes: meta.ignoredIssueCodes ?? [],
    },
    createdAt: now,
  });
  return { publishedRevisionId: newRevRef.id };
}

export async function publish(input: {
  draftRevisionId: string; expectedPublishedRevisionId: string | null;
  actor: HomeLayoutActor | string; ignoredIssueCodes?: string[]; note?: string | null;
}): Promise<{ publishedRevisionId: string }> {
  return await firestore.runTransaction(async (tx) => {
    const pSnap = await tx.get(firestore.doc("systemConfigs/homeLayout"));
    if ((input.expectedPublishedRevisionId ?? null) !== ((pSnap.data()?.publishedRevisionId as string | undefined) ?? null)) {
      throw new TRPCError({ code: "CONFLICT", message: "PUBLISH_CONFLICT" });
    }
    const draftSnap = await tx.get(firestore.collection("homeLayoutRevisions").doc(input.draftRevisionId));
    if (!draftSnap.exists || draftSnap.data()?.kind !== "draft") throw new TRPCError({ code: "NOT_FOUND", message: "NOT_FOUND" });
    return commitPublished(tx, pSnap.data(), draftSnap, input.actor, "home_layout.publish", {
      baseRevId: input.draftRevisionId, ignoredIssueCodes: input.ignoredIssueCodes, note: input.note,
      label: `홈 설정 게시 (${input.draftRevisionId})`,
    });
  });
}
export async function rollback(input: {
  revisionId: string; expectedPublishedRevisionId: string | null;
  actor: HomeLayoutActor | string; note?: string | null;
}): Promise<{ publishedRevisionId: string }> {
  return await firestore.runTransaction(async (tx) => {
    const pSnap = await tx.get(firestore.doc("systemConfigs/homeLayout"));
    if ((input.expectedPublishedRevisionId ?? null) !== ((pSnap.data()?.publishedRevisionId as string | undefined) ?? null)) {
      throw new TRPCError({ code: "CONFLICT", message: "PUBLISH_CONFLICT" });
    }
    const targetSnap = await tx.get(firestore.collection("homeLayoutRevisions").doc(input.revisionId));
    if (!targetSnap.exists || targetSnap.data()?.kind !== "published") throw new TRPCError({ code: "NOT_FOUND", message: "NOT_FOUND" });
    return commitPublished(tx, pSnap.data(), targetSnap, input.actor, "home_layout.rollback", {
      baseRevId: input.revisionId, note: input.note ?? `되돌리기: 판본 ${input.revisionId}`,
      label: `홈 설정 되돌리기 (${input.revisionId})`,
    });
  });
}

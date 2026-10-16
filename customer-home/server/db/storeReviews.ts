import { TRPCError } from "@trpc/server";
import { firestore } from "../_core/firestore.js";
import type { StoreReview } from "../../shared/storeTypes.js";
import { cachedPublicRead, invalidatePublicRead } from "./publicReadCache.js";
import { getHiddenReviewIds } from "./hiddenReviews.js";

// ponytail: 공개 리뷰 1000건 상한 — 1000건 넘으면 createdAt DESC 정렬 질의 + 복합 색인으로 전환한다.


export function toIsoString(val: any): string {
  if (!val) return new Date(0).toISOString();
  if (typeof val.toDate === "function") return val.toDate().toISOString();
  if (val instanceof Date) return val.toISOString();
  if (typeof val === "string") {
    const d = new Date(val);
    return isNaN(d.getTime()) ? val : d.toISOString();
  }
  const d = new Date(val);
  return isNaN(d.getTime()) ? new Date(0).toISOString() : d.toISOString();
}

export function toOptionalIsoString(val: any): string | null {
  if (val === null || val === undefined || val === "") return null;
  return toIsoString(val);
}

export function applyOfficialReplacement(list: StoreReview[]): StoreReview[] {
  const ownReviews = list.filter((r) => r.source !== "coway.com");
  const officialReviews = list.filter((r) => r.source === "coway.com");
  const removeCount = Math.min(ownReviews.length, officialReviews.length);

  if (removeCount === 0) return list;

  const sortedOfficials = [...officialReviews].sort((a, b) => {
    const timeA = toIsoString(a.createdAt);
    const timeB = toIsoString(b.createdAt);
    const diff = timeA.localeCompare(timeB);
    if (diff !== 0) return diff;
    return a.id.localeCompare(b.id);
  });

  const excludedIds = new Set(sortedOfficials.slice(0, removeCount).map((r) => r.id));
  return list.filter((r) => !excludedIds.has(r.id));
}

export async function loadPublicReviews(): Promise<StoreReview[]> {
  const snap = await firestore.collection("storeReviews").where("isSample", "==", false).limit(1000).get();
  const raw = snap.docs
    .map((d) => {
      const data = d.data();
      return { ...data, id: d.id, createdAt: toIsoString(data.createdAt) } as StoreReview;
    })
    .filter((r) => r.isSample === false && r.visible === true);
  return applyOfficialReplacement(raw);
}

export async function listPublicReviews(opts?: {
  category?: string;
  categories?: string[];
  productId?: string;
  cursor?: { createdAt: string; id: string };
}): Promise<{ items: StoreReview[]; nextCursor: { createdAt: string; id: string } | null }> {
  const baseList = await cachedPublicRead("reviews:all", loadPublicReviews);
  const hidden = await getHiddenReviewIds();
  let list = baseList.filter((r) => !hidden.has(r.id));

  if (opts?.productId) {
    list = list.filter((r) => r.productId === opts.productId);
  }

  if (opts?.category) {
    list = list.filter((r) => r.productCategory === opts.category);
  }

  if (opts?.categories && opts.categories.length > 0) {
    const catSet = new Set(opts.categories);
    list = list.filter((r) => r.productCategory && catSet.has(r.productCategory));
  }

  list.sort((a, b) => {
    const timeA = toIsoString(a.createdAt);
    const timeB = toIsoString(b.createdAt);
    const diff = timeB.localeCompare(timeA);
    if (diff !== 0) return diff;
    return b.id.localeCompare(a.id);
  });

  const cursor = opts?.cursor;
  let remaining = list;
  if (cursor) {
    const cursorTime = toIsoString(cursor.createdAt);
    remaining = list.filter((r) => {
      const rTime = toIsoString(r.createdAt);
      if (rTime < cursorTime) return true;
      if (rTime === cursorTime && r.id < cursor.id) return true;
      return false;
    });
  }

  const items = remaining.slice(0, 12);
  const nextCursor =
    remaining.length > 12 && items.length === 12
      ? { createdAt: toIsoString(items[items.length - 1].createdAt), id: items[items.length - 1].id }
      : null;

  return { items, nextCursor };
}

export async function listAdminReviews(): Promise<StoreReview[]> {
  const snap = await firestore.collection("storeReviews").limit(1000).get();
  const list = snap.docs.map((d) => {
    const data = d.data();
    return { ...data, id: d.id, createdAt: toIsoString(data.createdAt) } as StoreReview;
  });
  list.sort((a, b) => {
    const timeA = toIsoString(a.createdAt);
    const timeB = toIsoString(b.createdAt);
    const diff = timeB.localeCompare(timeA);
    if (diff !== 0) return diff;
    return b.id.localeCompare(a.id);
  });
  return list;
}

export async function deleteReview(id: string): Promise<{ success: true }> {
  await firestore.collection("storeReviews").doc(id).delete();
  const { hideReviewEverywhere } = await import("./hiddenReviews.js");
  try {
    await hideReviewEverywhere(id);
  } catch (err) {
    await invalidatePublicRead("reviews");
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "숨김 목록 저장에 실패했습니다. 다시 시도해 주세요.",
      cause: err,
    });
  }
  await invalidatePublicRead("reviews");
  return { success: true };
}


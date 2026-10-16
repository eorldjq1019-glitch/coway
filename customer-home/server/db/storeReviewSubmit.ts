import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { TRPCError } from "@trpc/server";
import { firestore } from "../_core/firestore.js";
import { maskDisplayName } from "./leadCrypto.js";
import { resolveCategoryAlias } from "../../shared/categoryLabels.js";
import type { StoreReview } from "../../shared/storeTypes.js";
import { invalidatePublicRead } from "./publicReadCache.js";

export const MEDICAL_REVIEW_BLOCKED_CATEGORIES = ["안마베드"];


export function cleanReviewText(s: string): string {
  if (!s) return "";
  return s
    .replace(/<[^>]*>/g, "")
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function hasLink(s: string): boolean {
  if (!s) return false;
  return /https?:\/\/|www\.|\.(com|kr|net)\b/i.test(s);
}

export interface SubmitPendingReviewInput {
  requestId?: string;
  productId: string;
  rating: number;
  authorName: string;
  title?: string;
  body: string;
  option?: string;
  consent: true;
  website?: string;
}

export async function submitPendingReview(
  input: SubmitPendingReviewInput,
  meta: { ipHash: string }
): Promise<{ success: true; id: string }> {
  const prodDoc = await firestore.collection("products").doc(input.productId).get();
  if (!prodDoc.exists) {
    throw new TRPCError({ code: "NOT_FOUND", message: "제품을 찾을 수 없습니다." });
  }

  const pData = prodDoc.data() || {};
  const isPublished = pData.visible === true || pData.visible === 1 || pData.status === "active";
  if (!isPublished) {
    throw new TRPCError({ code: "NOT_FOUND", message: "제품을 찾을 수 없습니다." });
  }

  const normCat = resolveCategoryAlias(pData.category);
  if (MEDICAL_REVIEW_BLOCKED_CATEGORIES.includes(normCat)) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "이 제품은 후기를 받지 않습니다",
    });
  }

  if (hasLink(input.body) || (input.title && hasLink(input.title))) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "후기 내용에 링크를 포함할 수 없습니다.",
    });
  }

  const cleanedBody = cleanReviewText(input.body);
  if (cleanedBody.length < 20) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "후기 내용은 공백 및 태그 제외 최소 20자 이상이어야 합니다.",
    });
  }

  const cleanedTitle = input.title ? cleanReviewText(input.title) : undefined;
  const cleanedOption = input.option ? cleanReviewText(input.option) : undefined;

  const docData: Record<string, any> = {
    productId: input.productId,
    productCategory: normCat,
    productName: pData.name || "",
    rating: input.rating,
    authorMasked: maskDisplayName(input.authorName.trim()),
    body: cleanedBody,
    source: "own",
    isSample: false,
    visible: false,
    moderation: "pending",
    ipHash: meta.ipHash,
    createdAt: FieldValue.serverTimestamp(),
  };

  if (cleanedTitle) docData.title = cleanedTitle;
  if (cleanedOption) docData.option = cleanedOption;

  if (input.requestId) {
    const docRef = firestore.collection("storeReviews").doc(input.requestId);
    try {
      await docRef.create(docData);
      return { success: true, id: input.requestId };
    } catch (err: any) {
      const isAlreadyExists =
        err?.code === 6 ||
        err?.code === "ALREADY_EXISTS" ||
        err?.code === "already-exists" ||
        (typeof err?.message === "string" && /already exists|ALREADY_EXISTS/i.test(err.message));

      if (isAlreadyExists) {
        const existing = await docRef.get();
        if (existing.exists) {
          const ex = existing.data() || {};
          if (
            ex.productId === docData.productId &&
            ex.body === docData.body &&
            ex.ipHash === docData.ipHash
          ) {
            return { success: true, id: input.requestId };
          }
        }
        throw new TRPCError({
          code: "CONFLICT",
          message: "이미 처리되었거나 중복된 요청입니다.",
        });
      }
      throw err;
    }
  }

  const ref = await firestore.collection("storeReviews").add(docData);
  return { success: true, id: ref.id };
}

type ReviewModerateAction = "approve" | "hide" | "show";

export async function moderateReview(
  id: string,
  action: ReviewModerateAction
): Promise<{ success: true; id: string; action: string }> {
  const docRef = firestore.collection("storeReviews").doc(id);
  const snap = await docRef.get();
  if (!snap.exists) {
    throw new TRPCError({ code: "NOT_FOUND", message: "리뷰를 찾을 수 없습니다." });
  }

  const data = snap.data() || {};
  const isCoway = data.source === "coway.com";

  if (action === "approve" && isCoway) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "공식몰 후기는 승인할 수 없습니다.",
    });
  }

  const moderatedAt = new Date().toISOString();
  let patch: Partial<StoreReview> & { moderatedAt: string };

  if (action === "approve" || action === "show") {
    patch = {
      visible: true,
      moderation: "approved",
      moderatedAt,
    };
  } else {
    patch = {
      visible: false,
      moderation: "hidden",
      moderatedAt,
    };
  }

  await docRef.update(patch);
  try {
    if (action === "hide") {
      const { hideReviewEverywhere } = await import("./hiddenReviews.js");
      await hideReviewEverywhere(id);
    } else {
      const { unhideReview } = await import("./hiddenReviews.js");
      await unhideReview(id);
    }
  } catch (err) {
    if (action === "hide") await invalidatePublicRead("reviews");
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "숨김 목록 저장에 실패했습니다. 다시 시도해 주세요.",
      cause: err,
    });
  }
  await invalidatePublicRead("reviews");
  return { success: true, id, action };
}


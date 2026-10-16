import { TRPCError } from "@trpc/server";
import { firestore } from "../_core/firestore.js";
import type { StoreBanner, StoreBannerKind } from "../../shared/storeTypes.js";
import { toIsoString, toOptionalIsoString } from "./storeReviews.js";
import { cachedPublicRead, invalidatePublicRead } from "./publicReadCache.js";

export async function loadPublicBanners(): Promise<StoreBanner[]> {
  const snap = await firestore.collection("storeBanners").limit(200).get();
  return snap.docs.map((d) => {
    const data = d.data();
    return {
      ...data,
      id: d.id,
      createdAt: toIsoString(data.createdAt),
      updatedAt: toIsoString(data.updatedAt),
      startAt: toOptionalIsoString(data.startAt),
      endAt: toOptionalIsoString(data.endAt),
    } as StoreBanner;
  });
}

export async function listBanners(opts?: { includeHidden?: boolean; now?: Date }): Promise<StoreBanner[]> {
  let list: StoreBanner[];

  if (!opts?.includeHidden) {
    const rawList = await cachedPublicRead("banners:raw", loadPublicBanners);

    const now = opts?.now ?? new Date();
    list = rawList.filter((b) => {
      if (!b.visible) return false;
      if (b.startAt && new Date(b.startAt) > now) return false;
      if (b.endAt && new Date(b.endAt) < now) return false;
      return true;
    });
  } else {
    const snap = await firestore.collection("storeBanners").limit(200).get();
    list = snap.docs.map((d) => {
      const data = d.data();
      return {
        ...data,
        id: d.id,
        createdAt: toIsoString(data.createdAt),
        updatedAt: toIsoString(data.updatedAt),
        startAt: toOptionalIsoString(data.startAt),
        endAt: toOptionalIsoString(data.endAt),
      } as StoreBanner;
    });
  }

  list.sort((a, b) => a.order - b.order || String(a.createdAt).localeCompare(String(b.createdAt)));
  return list;
}


export async function upsertBanner(
  input: {
    id?: string;
    kind: StoreBannerKind;
    title: string;
    subtitle?: string | null;
    imageUrl: string;
    mobileImageUrl?: string | null;
    linkUrl: string;
    videoUrl?: string | null;
    visible?: boolean;
    startAt?: string | null;
    endAt?: string | null;
  },
  _actor?: { id?: string; email?: string | null }
): Promise<{ id: string }> {
  if (input.videoUrl && input.kind !== "video") {
    throw new TRPCError({ code: "BAD_REQUEST", message: "videoUrl은 video 배너에만 입력할 수 있습니다." });
  }

  if (!input.id) {
    const ref = firestore.collection("storeBanners").doc();
    const data = {
      id: ref.id,
      kind: input.kind,
      title: input.title,
      subtitle: input.subtitle ?? null,
      imageUrl: input.imageUrl,
      mobileImageUrl: input.mobileImageUrl ?? null,
      linkUrl: input.linkUrl,
      videoUrl: input.videoUrl ?? null,
      order: 0,
      visible: input.visible ?? false,
      startAt: input.startAt ?? null,
      endAt: input.endAt ?? null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    await ref.set(data);
    await invalidatePublicRead("banners");
    return { id: ref.id };
  }

  const ref = firestore.collection("storeBanners").doc(input.id);
  const snap = await ref.get();
  if (!snap.exists) {
    throw new TRPCError({ code: "NOT_FOUND", message: "배너를 찾을 수 없습니다." });
  }

  const updateData = {
    kind: input.kind,
    title: input.title,
    subtitle: input.subtitle !== undefined ? input.subtitle : null,
    imageUrl: input.imageUrl,
    mobileImageUrl: input.mobileImageUrl !== undefined ? input.mobileImageUrl : null,
    linkUrl: input.linkUrl,
    videoUrl: input.videoUrl !== undefined ? input.videoUrl : null,
    visible: input.visible !== undefined ? input.visible : snap.data()?.visible ?? false,
    startAt: input.startAt !== undefined ? input.startAt : snap.data()?.startAt ?? null,
    endAt: input.endAt !== undefined ? input.endAt : snap.data()?.endAt ?? null,
    updatedAt: new Date(),
  };

  await ref.set(updateData, { merge: true });
  await invalidatePublicRead("banners");
  return { id: input.id };
}

export async function deleteBanner(id: string): Promise<{ success: true }> {
  await firestore.collection("storeBanners").doc(id).delete();
  await invalidatePublicRead("banners");
  return { success: true };
}

export async function reorderBanners(kind: StoreBannerKind, orderedIds: string[]): Promise<{ success: true }> {
  await firestore.runTransaction(async (tx) => {
    const q = firestore.collection("storeBanners").where("kind", "==", kind).limit(200);
    const snap = await tx.get(q);
    const curIds = snap.docs.map((d: any) => d.id).sort();
    const sortedTarget = [...orderedIds].sort();

    if (curIds.length !== sortedTarget.length || !curIds.every((id: string, i: number) => id === sortedTarget[i])) {
      throw new TRPCError({ code: "CONFLICT", message: "목록이 바뀌었습니다. 새로고침 후 다시 시도하세요" });
    }

    for (let i = 0; i < orderedIds.length; i++) {
      const ref = firestore.collection("storeBanners").doc(orderedIds[i]);
      tx.set(ref, { order: i, updatedAt: new Date() }, { merge: true });
    }
  });
  await invalidatePublicRead("banners");
  return { success: true };
}


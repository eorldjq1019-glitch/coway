import { TRPCError } from "@trpc/server";
import { Redis } from "@upstash/redis";
import { firestore } from "../_core/firestore.js";
import { ENV } from "../_core/env.js";
import type { StoreCategory, StoreCategoryNode } from "../../shared/storeTypes.js";
import { cachedPublicRead, invalidatePublicRead, REDIS_COMMON_OPTS } from "./publicReadCache.js";
import { pullSnapshot } from "./supabaseSnapshots.js";

let redisClient: Redis | null = null;
function getRedis(): Redis | null {
  const url = ENV?.upstashRedisRestUrl, token = ENV?.upstashRedisRestToken;
  if (!url || !token) return null;
  if (!redisClient) redisClient = new Redis({ url, token, ...REDIS_COMMON_OPTS });
  return redisClient;
}
export function _resetStoreCategoriesRedisForTests(): void { redisClient = null; }

let memoryCategories: { data: StoreCategoryNode[]; timestamp: number } | null = null;
export function _resetMemoryCategories(): void { memoryCategories = null; }

export async function getCachedCategoryTree(): Promise<StoreCategoryNode[] | null> {
  const now = Date.now();
  if (memoryCategories && now - memoryCategories.timestamp < 60_000) return memoryCategories.data;
  const redis = getRedis();
  if (redis) {
    try {
      const raw = await redis.get<string | StoreCategoryNode[]>("pub:v1:categories:public");
      if (raw) {
        const parsed: StoreCategoryNode[] = typeof raw === "string" ? JSON.parse(raw) : raw;
        if (Array.isArray(parsed) && parsed.length > 0) {
          memoryCategories = { data: parsed, timestamp: now };
          return parsed;
        }
      }
    } catch { /* non-blocking */ }
  }
  try {
    const snap = await pullSnapshot<StoreCategoryNode[]>("categories:public", { maxAgeMs: 12 * 60 * 60 * 1000 });
    if (snap && Array.isArray(snap) && snap.length > 0) {
      memoryCategories = { data: snap, timestamp: now };
      return snap;
    }
  } catch { /* non-blocking */ }
  return null;
}

function buildTree(list: StoreCategory[]): StoreCategoryNode[] {
  const roots = list.filter((c) => !c.parentId);
  return roots.map((root) => ({
    ...root,
    children: list.filter((c) => c.parentId === root.id).map((c) => ({ ...c, children: [] })),
  }));
}

export async function loadPublicCategories(): Promise<StoreCategoryNode[]> {
  const snap = await firestore.collection("storeCategories").limit(200).get();
  const list = snap.docs.map((d) => ({ id: d.id, ...d.data() } as StoreCategory)).filter((c) => c.visible === true);
  list.sort((a, b) => a.order - b.order || a.slug.localeCompare(b.slug));
  const tree = buildTree(list);
  memoryCategories = { data: tree, timestamp: Date.now() };
  return tree;
}

export async function listCategoryTree(opts?: { includeHidden?: boolean }): Promise<StoreCategoryNode[]> {
  if (!opts?.includeHidden) return cachedPublicRead("categories:public", loadPublicCategories);
  const snap = await firestore.collection("storeCategories").limit(200).get();
  const list = snap.docs.map((d) => ({ id: d.id, ...d.data() } as StoreCategory));
  list.sort((a, b) => a.order - b.order || a.slug.localeCompare(b.slug));
  return buildTree(list);
}

export function resolveCategoryProducts(
  tree: StoreCategoryNode[],
  products: Array<{ id: string; category?: string; sortOrder?: number }>
): StoreCategoryNode[] {
  const productOrderMap = new Map(products.map((p, idx) => [p.id, p.sortOrder ?? idx]));
  const sortIds = (ids: string[]) => Array.from(new Set(ids)).sort((a, b) => (productOrderMap.get(a) ?? 99999) - (productOrderMap.get(b) ?? 99999));
  const resolveSingle = (cat: StoreCategory): string[] => {
    const catSet = new Set(cat.productCategories || []);
    const matching = products.filter((p) => p.category && catSet.has(p.category)).map((p) => p.id);
    const inc = cat.includeProductIds || [], exc = new Set(cat.excludeProductIds || []);
    return sortIds([...matching, ...inc].filter((id) => !exc.has(id)));
  };
  return tree.map((root) => {
    const resolvedChildren = root.children.map((child) => ({ ...child, productIds: resolveSingle(child), children: [] }));
    const rootProductIds = resolvedChildren.length > 0 ? sortIds(resolvedChildren.flatMap((c) => c.productIds || [])) : resolveSingle(root);
    return { ...root, productIds: rootProductIds, children: resolvedChildren };
  });
}

export async function upsertCategory(
  input: {
    id?: string; slug: string; name: string; parentId?: string | null; visible?: boolean;
    productCategories?: string[]; includeProductIds?: string[]; excludeProductIds?: string[];
    bestProductIds?: string[];
  },
  _actor?: { id?: string; email?: string | null }
): Promise<{ id: string; slug: string }> {
  if (!input.id) {
    if (input.parentId) {
      if (input.bestProductIds && input.bestProductIds.length > 0) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "베스트는 최상위 분류에만 지정할 수 있습니다." });
      }
      const pSnap = await firestore.collection("storeCategories").doc(input.parentId).get();
      if (!pSnap.exists) throw new TRPCError({ code: "NOT_FOUND", message: "상위 카테고리를 찾을 수 없습니다." });
      if (pSnap.data()?.parentId) throw new TRPCError({ code: "BAD_REQUEST", message: "3단 카테고리는 지원하지 않습니다." });
    }
    if (input.bestProductIds && input.bestProductIds.length > 5) {
      throw new TRPCError({ code: "BAD_REQUEST", message: "베스트 상품은 최대 5개까지 지정할 수 있습니다." });
    }
    const docRef = firestore.collection("storeCategories").doc(input.slug);
    const data = {
      id: input.slug, slug: input.slug, name: input.name, parentId: input.parentId ?? null, order: 0,
      visible: input.visible ?? false, productCategories: input.productCategories ?? [],
      includeProductIds: input.includeProductIds ?? [], excludeProductIds: input.excludeProductIds ?? [],
      bestProductIds: Array.from(new Set(input.bestProductIds ?? [])).slice(0, 5),
      createdAt: new Date(), updatedAt: new Date(),
    };
    try {
      await docRef.create(data);
    } catch (err: any) {
      if (err?.code === 6 || err?.code === "already-exists" || String(err?.message).includes("ALREADY_EXISTS")) {
        throw new TRPCError({ code: "CONFLICT", message: "같은 주소 이름이 있습니다" });
      }
      throw err;
    }
    memoryCategories = null;
    await invalidatePublicRead("categories");
    return { id: input.slug, slug: input.slug };
  }

  await firestore.runTransaction(async (tx) => {
    const docRef = firestore.collection("storeCategories").doc(input.id!);
    const snap = await tx.get(docRef);
    if (!snap.exists) throw new TRPCError({ code: "NOT_FOUND", message: "카테고리를 찾을 수 없습니다." });
    const cur = snap.data();
    if (input.slug !== cur?.slug) throw new TRPCError({ code: "BAD_REQUEST", message: "주소 이름은 바꿀 수 없습니다." });
    const effParentId = input.parentId !== undefined ? (input.parentId ?? null) : (cur?.parentId ?? null);
    if (effParentId && input.bestProductIds && input.bestProductIds.length > 0) {
      throw new TRPCError({ code: "BAD_REQUEST", message: "베스트는 최상위 분류에만 지정할 수 있습니다." });
    }
    if (input.bestProductIds && input.bestProductIds.length > 5) {
      throw new TRPCError({ code: "BAD_REQUEST", message: "베스트 상품은 최대 5개까지 지정할 수 있습니다." });
    }
    if (input.parentId) {
      if (input.parentId === input.id) throw new TRPCError({ code: "BAD_REQUEST", message: "자신을 상위 카테고리로 지정할 수 없습니다." });
      const pSnap = await tx.get(firestore.collection("storeCategories").doc(input.parentId));
      if (!pSnap.exists) throw new TRPCError({ code: "NOT_FOUND", message: "상위 카테고리를 찾을 수 없습니다." });
      if (pSnap.data()?.parentId) throw new TRPCError({ code: "BAD_REQUEST", message: "3단 카테고리는 지원하지 않습니다." });
    }
    const updateData = {
      name: input.name,
      parentId: effParentId,
      visible: input.visible !== undefined ? input.visible : (cur?.visible ?? false),
      productCategories: input.productCategories ?? cur?.productCategories ?? [],
      includeProductIds: input.includeProductIds ?? cur?.includeProductIds ?? [],
      excludeProductIds: input.excludeProductIds ?? cur?.excludeProductIds ?? [],
      bestProductIds: Array.from(new Set(input.bestProductIds ?? cur?.bestProductIds ?? [])).slice(0, 5),
      updatedAt: new Date(),
    };
    tx.set(docRef, updateData, { merge: true });
  });

  memoryCategories = null;
  await invalidatePublicRead("categories");
  return { id: input.id, slug: input.slug };
}

export async function deleteCategory(id: string): Promise<{ success: true }> {
  const children = await firestore.collection("storeCategories").where("parentId", "==", id).limit(1).get();
  if (!children.empty) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "하위 칸을 먼저 옮기거나 지우세요" });
  await firestore.collection("storeCategories").doc(id).delete();
  memoryCategories = null;
  await invalidatePublicRead("categories");
  return { success: true };
}

export async function reorderCategories(parentId: string | null, orderedIds: string[]): Promise<{ success: true }> {
  await firestore.runTransaction(async (tx) => {
    const q = firestore.collection("storeCategories").where("parentId", "==", parentId).limit(200);
    const snap = await tx.get(q);
    const curIds = snap.docs.map((d: any) => d.id).sort();
    const sortedTarget = [...orderedIds].sort();
    if (curIds.length !== sortedTarget.length || !curIds.every((id: string, i: number) => id === sortedTarget[i])) {
      throw new TRPCError({ code: "CONFLICT", message: "목록이 바뀌었습니다. 새로고침 후 다시 시도하세요" });
    }
    for (let i = 0; i < orderedIds.length; i++) {
      const ref = firestore.collection("storeCategories").doc(orderedIds[i]);
      tx.set(ref, { order: i, updatedAt: new Date() }, { merge: true });
    }
  });
  memoryCategories = null;
  await invalidatePublicRead("categories");
  return { success: true };
}

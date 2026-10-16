import { TRPCError } from "@trpc/server";
import { firestore } from "../_core/firestore.js";
import type { StoreCategory, StoreCategoryNode } from "../../shared/storeTypes.js";
import { cachedPublicRead, invalidatePublicRead } from "./publicReadCache.js";

export async function loadPublicCategories(): Promise<StoreCategoryNode[]> {
  const snap = await firestore.collection("storeCategories").limit(200).get();
  const list = snap.docs
    .map((d) => ({ id: d.id, ...d.data() } as StoreCategory))
    .filter((c) => c.visible === true);
  list.sort((a, b) => a.order - b.order || a.slug.localeCompare(b.slug));

  const roots = list.filter((c) => !c.parentId);
  return roots.map((root) => {
    const children = list
      .filter((c) => c.parentId === root.id)
      .map((c) => ({ ...c, children: [] }));
    return { ...root, children };
  });
}

export async function listCategoryTree(opts?: { includeHidden?: boolean }): Promise<StoreCategoryNode[]> {
  if (!opts?.includeHidden) {
    return cachedPublicRead("categories:public", loadPublicCategories);
  }

  const snap = await firestore.collection("storeCategories").limit(200).get();
  const list = snap.docs.map((d) => ({ id: d.id, ...d.data() } as StoreCategory));
  list.sort((a, b) => a.order - b.order || a.slug.localeCompare(b.slug));

  const roots = list.filter((c) => !c.parentId);
  return roots.map((root) => {
    const children = list
      .filter((c) => c.parentId === root.id)
      .map((c) => ({ ...c, children: [] }));
    return { ...root, children };
  });
}


export function resolveCategoryProducts(
  tree: StoreCategoryNode[],
  products: Array<{ id: string; category?: string; sortOrder?: number }>
): StoreCategoryNode[] {
  const productOrderMap = new Map(products.map((p, idx) => [p.id, p.sortOrder ?? idx]));
  const sortIds = (ids: string[]) => {
    const unique = Array.from(new Set(ids));
    return unique.sort((a, b) => (productOrderMap.get(a) ?? 99999) - (productOrderMap.get(b) ?? 99999));
  };

  const resolveSingle = (cat: StoreCategory): string[] => {
    const catSet = new Set(cat.productCategories || []);
    const matching = products.filter((p) => p.category && catSet.has(p.category)).map((p) => p.id);
    const inc = cat.includeProductIds || [];
    const exc = new Set(cat.excludeProductIds || []);
    const united = [...matching, ...inc].filter((id) => !exc.has(id));
    return sortIds(united);
  };

  return tree.map((root) => {
    const resolvedChildren = root.children.map((child) => ({
      ...child,
      productIds: resolveSingle(child),
      children: [],
    }));

    let rootProductIds: string[];
    if (resolvedChildren.length > 0) {
      const childUnion = resolvedChildren.flatMap((c) => c.productIds || []);
      rootProductIds = sortIds(childUnion);
    } else {
      rootProductIds = resolveSingle(root);
    }

    return {
      ...root,
      productIds: rootProductIds,
      children: resolvedChildren,
    };
  });
}

export async function upsertCategory(
  input: {
    id?: string;
    slug: string;
    name: string;
    parentId?: string | null;
    visible?: boolean;
    productCategories?: string[];
    includeProductIds?: string[];
    excludeProductIds?: string[];
  },
  _actor?: { id?: string; email?: string | null }
): Promise<{ id: string; slug: string }> {
  if (!input.id) {
    if (input.parentId) {
      const pSnap = await firestore.collection("storeCategories").doc(input.parentId).get();
      if (!pSnap.exists) throw new TRPCError({ code: "NOT_FOUND", message: "상위 카테고리를 찾을 수 없습니다." });
      if (pSnap.data()?.parentId) throw new TRPCError({ code: "BAD_REQUEST", message: "3단 카테고리는 지원하지 않습니다." });
    }
    const docRef = firestore.collection("storeCategories").doc(input.slug);
    const data = {
      id: input.slug,
      slug: input.slug,
      name: input.name,
      parentId: input.parentId ?? null,
      order: 0,
      visible: input.visible ?? false,
      productCategories: input.productCategories ?? [],
      includeProductIds: input.includeProductIds ?? [],
      excludeProductIds: input.excludeProductIds ?? [],
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    try {
      await docRef.create(data);
    } catch (err: any) {
      if (err?.code === 6 || err?.code === "already-exists" || String(err?.message).includes("ALREADY_EXISTS")) {
        throw new TRPCError({ code: "CONFLICT", message: "같은 주소 이름이 있습니다" });
      }
      throw err;
    }
    await invalidatePublicRead("categories");
    return { id: input.slug, slug: input.slug };
  }


  await firestore.runTransaction(async (tx) => {
    const docRef = firestore.collection("storeCategories").doc(input.id!);
    const snap = await tx.get(docRef);
    if (!snap.exists) throw new TRPCError({ code: "NOT_FOUND", message: "카테고리를 찾을 수 없습니다." });
    const cur = snap.data();
    if (input.slug !== cur?.slug) {
      throw new TRPCError({ code: "BAD_REQUEST", message: "주소 이름은 바꿀 수 없습니다." });
    }
    if (input.parentId) {
      if (input.parentId === input.id) throw new TRPCError({ code: "BAD_REQUEST", message: "자신을 상위 카테고리로 지정할 수 없습니다." });
      const pSnap = await tx.get(firestore.collection("storeCategories").doc(input.parentId));
      if (!pSnap.exists) throw new TRPCError({ code: "NOT_FOUND", message: "상위 카테고리를 찾을 수 없습니다." });
      if (pSnap.data()?.parentId) throw new TRPCError({ code: "BAD_REQUEST", message: "3단 카테고리는 지원하지 않습니다." });
    }
    const updateData = {
      name: input.name,
      parentId: input.parentId !== undefined ? (input.parentId ?? null) : (cur?.parentId ?? null),
      visible: input.visible !== undefined ? input.visible : (cur?.visible ?? false),
      productCategories: input.productCategories ?? cur?.productCategories ?? [],
      includeProductIds: input.includeProductIds ?? cur?.includeProductIds ?? [],
      excludeProductIds: input.excludeProductIds ?? cur?.excludeProductIds ?? [],
      updatedAt: new Date(),
    };
    tx.set(docRef, updateData, { merge: true });
  });

  await invalidatePublicRead("categories");
  return { id: input.id, slug: input.slug };
}

export async function deleteCategory(id: string): Promise<{ success: true }> {
  const children = await firestore.collection("storeCategories").where("parentId", "==", id).limit(1).get();
  if (!children.empty) {
    throw new TRPCError({ code: "PRECONDITION_FAILED", message: "하위 칸을 먼저 옮기거나 지우세요" });
  }
  await firestore.collection("storeCategories").doc(id).delete();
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
  await invalidatePublicRead("categories");
  return { success: true };
}


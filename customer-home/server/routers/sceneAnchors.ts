import { z } from "zod";
import { router, publicProcedure, managerProcedure } from "../_core/trpc.js";
import { sceneAnchorSaveSchema, SIZE_SCALE_MIN, SIZE_SCALE_MAX } from "../../shared/sceneAnchorTypes.js";
import { sceneCategorySchema } from "../../shared/sceneCategoryTypes.js";
import { listSceneAnchors, saveSceneAnchor } from "../db/sceneAnchors.js";
import { listSceneCategories, upsertSceneCategory, deleteSceneCategory } from "../db/sceneCategories.js";
import { createAuditLog } from "../db.js";
import { invalidateCatalogCache } from "../db/catalog.js";
import { firestore } from "../_core/firestore.js";
import { Timestamp } from "firebase-admin/firestore";

export const sceneAnchorsRouter = router({
  /**
   * 고객 실사 화면이 읽는다. 값이 없으면 화면이 코드 상수를 쓰므로 공개로 둔다.
   * 개인정보가 아니라 화면 배치 좌표다.
   */
  list: publicProcedure.query(async () => {
    return listSceneAnchors();
  }),

  save: managerProcedure.input(sceneAnchorSaveSchema).mutation(async ({ input, ctx }) => {
    const prev = (await listSceneAnchors()).find((a) => a.key === input.key);
    await saveSceneAnchor(input.key, input.anchor, ctx.user?.openId ?? null);
    await createAuditLog({
      actorId: ctx.user?.openId ?? "admin-system",
      actorEmail: ctx.user?.email ?? null,
      action: "scene_anchor.save",
      entityType: "sceneAnchor",
      entityId: input.key,
      beforeJson: prev ? { bottomY: prev.bottomY, centerX: prev.centerX, widthPct: prev.widthPct } : null,
      afterJson: input.anchor,
    });
    return { success: true };
  }),

  /**
   * 장면 카테고리 목록을 조회한다. 고객 화면도 읽을 수 있도록 공개.
   */
  categories: (publicProcedure).query(async () => {
    // branchScope: 전사 공통 카탈로그 마스터 데이터 (지점 무관)
    return listSceneCategories();
  }),

  /**
   * 장면 카테고리를 추가 또는 수정한다.
   */
  saveCategory: managerProcedure.input(sceneCategorySchema).mutation(async ({ input, ctx }) => {
    await upsertSceneCategory(input, ctx.user?.openId ?? null);
    await createAuditLog({
      actorId: ctx.user?.openId ?? "admin-system",
      actorEmail: ctx.user?.email ?? null,
      action: "scene_category.save",
      entityType: "sceneCategory",
      entityId: input.slug,
      beforeJson: null,
      afterJson: input,
    });
    return { success: true };
  }),

  /**
   * 장면 카테고리를 삭제한다 (앵커 존재 시 active: false 로 소프트 삭제).
   */
  deleteCategory: managerProcedure
    .input(z.object({ slug: z.string().min(1) }))
    .mutation(async ({ input, ctx }) => {
      const result = await deleteSceneCategory(input.slug);
      await createAuditLog({
        actorId: ctx.user?.openId ?? "admin-system",
        actorEmail: ctx.user?.email ?? null,
        action: "scene_category.delete",
        entityType: "sceneCategory",
        entityId: input.slug,
        beforeJson: null,
        afterJson: { slug: input.slug, ...result },
      });
      return { success: true, ...result };
    }),

  /**
   * 제품별 크기 배율(sizeScale)만 단독 저장한다.
   */
  saveProductScale: managerProcedure
    .input(
      z.object({
        productId: z.string().min(1),
        sizeScale: z.number().min(SIZE_SCALE_MIN).max(SIZE_SCALE_MAX),
      }),
    )
    .mutation(async ({ input, ctx }) => {
      const prevSnap = await firestore.collection("products").doc(input.productId).get();
      await firestore.collection("products").doc(input.productId).set(
        {
          sizeScale: input.sizeScale,
          updatedAt: Timestamp.fromDate(new Date()),
        },
        { merge: true },
      );
      await createAuditLog({
        actorId: ctx.user?.openId ?? "admin-system",
        actorEmail: ctx.user?.email ?? null,
        action: "product.size_scale.save",
        entityType: "product",
        entityId: input.productId,
        beforeJson: { sizeScale: prevSnap.exists ? (prevSnap.data()?.sizeScale ?? null) : null },
        afterJson: { sizeScale: input.sizeScale },
      });
      await invalidateCatalogCache();
      return { success: true };
    }),
});

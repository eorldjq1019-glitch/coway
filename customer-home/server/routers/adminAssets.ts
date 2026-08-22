import { z } from "zod";
import { generateImage } from "../_core/imageGeneration.js";
import { firebaseAdminProcedure, router } from "../_core/trpc.js";
import { createAuditLog, createMediaAsset, listMediaAssets } from "../db.js";
import { storageGetSignedUrl, storagePut } from "../storage.js";

export const adminAssetsRouter = router({
  list: firebaseAdminProcedure
    .input(z.object({ entityId: z.string().max(96).optional() }).optional())
    .query(({ input }) => listMediaAssets(input?.entityId)),
  upload: firebaseAdminProcedure
    .input(
      z.object({
        assetType: z.enum(["product", "scene"]),
        entityId: z
          .string()
          .min(1)
          .max(96)
          .regex(/^[A-Za-z0-9._-]+$/, "entityId에는 영문, 숫자, ., _, - 만 사용할 수 있습니다."),
        fileName: z
          .string()
          .min(1)
          .max(255)
          .regex(/^[A-Za-z0-9._-]+$/, "파일명에는 영문, 숫자, ., _, - 만 사용할 수 있습니다."),
        mimeType: z.enum(["image/jpeg", "image/png", "image/webp"]),
        byteSize: z.number().int().positive().max(8_000_000),
        base64: z.string().min(1),
        removeBackground: z.boolean().default(false),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const data = Buffer.from(input.base64, "base64");
      if (data.byteLength !== input.byteSize) throw new Error("업로드 파일 크기 검증에 실패했습니다.");
      const upload = await storagePut(
        `admin-assets/${input.assetType}/${input.entityId}/${input.fileName}`,
        data,
        input.mimeType
      );
      const createdBy = ctx.user?.openId ?? "firebase-admin";
      const asset = await createMediaAsset({
        assetType: input.assetType,
        entityId: input.entityId,
        fileName: input.fileName,
        mimeType: input.mimeType,
        byteSize: input.byteSize,
        fileKey: upload.key,
        url: upload.url,
        createdBy,
      });
      await createAuditLog({
        actorId: createdBy,
        actorEmail: ctx.user?.email ?? null,
        action: "asset.upload",
        entityType: input.assetType,
        entityId: input.entityId,
        afterJson: { fileName: input.fileName, byteSize: input.byteSize, removeBackground: input.removeBackground },
      });
      if (!input.removeBackground || input.assetType !== "product")
        return { original: { ...asset, url: upload.url }, processed: null };
      try {
        const sourceUrl = await storageGetSignedUrl(upload.key);
        const generated = await generateImage({
          prompt:
            "Remove the entire background from this product photo. Preserve the product exactly, create a clean transparent PNG cutout, no shadows or extra objects.",
          originalImages: [{ url: sourceUrl, mimeType: input.mimeType }],
        });
        if (!generated.url) throw new Error("AI 결과 URL이 없습니다.");
        const generatedResponse = await fetch(generated.url);
        if (!generatedResponse.ok) throw new Error("AI 결과 이미지를 가져오지 못했습니다.");
        const generatedBytes = Buffer.from(await generatedResponse.arrayBuffer());
        const processedUpload = await storagePut(
          `admin-assets/processed/${input.entityId}/${input.fileName.replace(/\.[^.]+$/, "")}.png`,
          generatedBytes,
          "image/png"
        );
        const processed = await createMediaAsset({
          assetType: "product",
          entityId: input.entityId,
          fileName: `${input.fileName.replace(/\.[^.]+$/, "")}-no-bg.png`,
          mimeType: "image/png",
          byteSize: generatedBytes.byteLength,
          fileKey: processedUpload.key,
          url: processedUpload.url,
          createdBy,
        });
        return { original: { ...asset, url: upload.url }, processed: { ...processed, url: processedUpload.url } };
      } catch {
        return {
          original: { ...asset, url: upload.url },
          processed: null,
          processingError: "AI 배경 제거에 실패해 원본만 저장했습니다.",
        };
      }
    }),
});

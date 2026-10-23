import crypto from "crypto";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { generateImage } from "../_core/imageGeneration.js";
import { firebaseAdminProcedure, router } from "../_core/trpc.js";
import { createAuditLog, createMediaAsset, listMediaAssets, findMediaAssetByHash } from "../db.js";
import { storageGetSignedUrl, storagePut } from "../storage.js";
import { detectFileSignature, validateUploadFile } from "../../shared/fileSignature.js";
import { UPLOAD_MAX_BYTES } from "../../shared/uploadLimits.js";
import { claimAiJob, finishAiJob, failAiJob } from "../db/aiJobClaim.js";

export const adminAssetUploadInputSchema = z.object({
  assetType: z.enum(["product", "scene", "store"]),
  entityId: z
    .string()
    .min(1)
    .max(96)
    .regex(/^[A-Za-z0-9._-]+$/, "entityId에는 영문, 숫자, ., _, - 만 사용할 수 있습니다."),
  fileName: z
    .string()
    .min(1)
    .max(120)
    .regex(/^[\w.-]{1,120}$/, "파일명에는 영문, 숫자, ., _, - 만 사용할 수 있습니다."),
  mimeType: z.enum(["image/jpeg", "image/png", "image/webp"]),
  byteSize: z.number().int().positive().max(UPLOAD_MAX_BYTES),
  base64: z.string().min(1),
  removeBackground: z.boolean().default(false),
});

export const adminAssetsRouter = router({
  list: firebaseAdminProcedure
    .input(z.object({ entityId: z.string().max(96).optional() }).optional())
    .query(({ input }) => listMediaAssets(input?.entityId)),
  upload: firebaseAdminProcedure
    .input(adminAssetUploadInputSchema)
    .mutation(async ({ input, ctx }) => {
      let validated;
      try {
        validated = validateUploadFile({
          base64: input.base64,
          declaredMime: input.mimeType,
          fileName: input.fileName,
          allowedMimes: ["image/jpeg", "image/png", "image/webp"],
        });
      } catch (err: any) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: err?.message || "파일 유효성 검증에 실패했습니다.",
        });
      }
      const data = validated.buffer;
      if (data.byteLength !== input.byteSize) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "업로드 파일 크기 검증에 실패했습니다.",
        });
      }
      const upload = await storagePut(
        `admin-assets/${input.assetType}/${input.entityId}/${validated.safeFileName}`,
        data,
        validated.detectedMime
      );
      const createdBy = ctx.user?.openId ?? "firebase-admin";
      const asset = await createMediaAsset({
        assetType: input.assetType,
        entityId: input.entityId,
        fileName: validated.safeFileName,
        mimeType: validated.detectedMime,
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
        afterJson: { fileName: validated.safeFileName, byteSize: input.byteSize, removeBackground: input.removeBackground },
      });
      if (!input.removeBackground || input.assetType !== "product")
        return { original: { ...asset, url: upload.url }, processed: null };

      const hash = crypto.createHash("sha256").update(data).digest("hex");
      const cached = await findMediaAssetByHash(hash);
      if (cached) {
        return {
          original: { ...asset, url: upload.url },
          processed: { ...cached, reusedCache: true },
        };
      }

      const claim = await claimAiJob("bg_remove", hash);
      if (claim.busy) {
        throw new TRPCError({
          code: "CONFLICT",
          message: "같은 사진의 배경 제거가 진행 중입니다. 잠시 후 다시 시도하세요.",
        });
      }
      if (!claim.claimed && claim.result) {
        return {
          original: { ...asset, url: upload.url },
          processed: { ...claim.result, reusedCache: true },
        };
      }

      try {
        const sourceUrl = await storageGetSignedUrl(upload.key);
        const generated = await generateImage({
          prompt:
            "Remove the entire background from this product photo. Preserve the product exactly, create a clean transparent PNG cutout, no shadows or extra objects.",
          originalImages: [{ url: sourceUrl, mimeType: validated.detectedMime }],
        });
        if (!generated.url) throw new Error("AI 결과 URL이 없습니다.");
        const generatedResponse = await fetch(generated.url);
        if (!generatedResponse.ok) throw new Error("AI 결과 이미지를 가져오지 못했습니다.");
        const generatedBytes = Buffer.from(await generatedResponse.arrayBuffer());
        const processedUpload = await storagePut(
          `admin-assets/processed/${input.entityId}/${validated.safeFileName.replace(/\.[^.]+$/, "")}.png`,
          generatedBytes,
          "image/png"
        );
        const processed = await createMediaAsset({
          assetType: "product",
          entityId: input.entityId,
          fileName: `${validated.safeFileName.replace(/\.[^.]+$/, "")}-no-bg.png`,
          mimeType: "image/png",
          byteSize: generatedBytes.byteLength,
          fileKey: processedUpload.key,
          url: processedUpload.url,
          createdBy,
          sourceHash: hash,
        });
        const processedWithUrl = { ...processed, url: processedUpload.url };
        if (claim.owner) {
          await finishAiJob("bg_remove", hash, claim.owner, processedWithUrl);
        }
        return { original: { ...asset, url: upload.url }, processed: processedWithUrl };
      } catch (err: any) {
        if (err instanceof TRPCError) throw err;
        if (claim.owner) {
          await failAiJob("bg_remove", hash, claim.owner);
        }
        return {
          original: { ...asset, url: upload.url },
          processed: null,
          processingError: "AI 배경 제거에 실패해 원본만 저장했습니다.",
        };
      }
    }),
});

import { describe, it, expect, vi } from "vitest";
import { TRPCError } from "@trpc/server";
import { UPLOAD_MAX_BYTES, UPLOAD_MAX_LABEL } from "../shared/uploadLimits.js";
import { UPLOAD_MAX_BYTES as CLIENT_UPLOAD_MAX_BYTES } from "../client/src/lib/assetUploadText.js";
import { productUpsertBaseSchema } from "./productUpsertSchema.js";
import { adminAssetUploadInputSchema } from "./routers/adminAssets.js";
import {
  upsertHeroSlideInputSchema,
  upsertCareerCardInputSchema,
  uploadImageInputSchema,
} from "./partnerAdminSchemas.js";

vi.mock("./storage.js", () => ({
  storagePut: vi.fn(async (key: string) => ({ key, url: `https://storage.mock/${key}` })),
  storageGetSignedUrl: vi.fn(async () => "https://storage.mock/signed"),
}));

vi.mock("./db.js", async (importOriginal) => {
  const actual = await importOriginal<Record<string, any>>();
  return {
    ...actual,
    createAuditLog: vi.fn(async () => {}),
  };
});

let mockValidatedBufferLength = 0;
vi.mock("../shared/fileSignature.js", () => ({
  detectFileSignature: vi.fn(),
  validateUploadFile: vi.fn(() => ({
    buffer: { length: mockValidatedBufferLength, byteLength: mockValidatedBufferLength },
    detectedMime: "image/png",
    safeFileName: "safe.png",
  })),
}));

import { partnerAdminRouter } from "./routers/partnerAdmin.js";

describe("PL-B6e-2: Upload limits and image URL security validation", () => {
  it("화면 상수와 서버 상수가 같은 값(import 비교)", () => {
    expect(UPLOAD_MAX_BYTES).toBe(3_500_000);
    expect(UPLOAD_MAX_LABEL).toBe("3.5MB");
    expect(CLIENT_UPLOAD_MAX_BYTES).toBe(UPLOAD_MAX_BYTES);
  });

  it("3_500_000 바이트 → 통과 / 3_500_001 → 거부(adminAssets)", () => {
    const baseAdminInput = {
      assetType: "product" as const,
      entityId: "prod-1",
      fileName: "image.png",
      mimeType: "image/png" as const,
      base64: "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
    };

    expect(
      adminAssetUploadInputSchema.safeParse({
        ...baseAdminInput,
        byteSize: 3_500_000,
      }).success
    ).toBe(true);

    expect(
      adminAssetUploadInputSchema.safeParse({
        ...baseAdminInput,
        byteSize: 3_500_001,
      }).success
    ).toBe(false);
  });

  it("3_500_000 바이트 → 통과 / 3_500_001 → 거부(uploadImage)", async () => {
    const presidentCtx: any = {
      user: { id: "p-1", openId: "p-1", role: "president", email: "p@c.kr" },
    };
    const caller = partnerAdminRouter.createCaller(presidentCtx);

    // 3_500_000 바이트 -> 통과
    mockValidatedBufferLength = 3_500_000;
    const res = await caller.uploadImage({
      folder: "hero-slides",
      fileName: "hero.png",
      base64: "sampleBase64",
    });
    expect(res).toBeDefined();

    // 3_500_001 바이트 -> 거부
    mockValidatedBufferLength = 3_500_001;
    await expect(
      caller.uploadImage({
        folder: "hero-slides",
        fileName: "hero.png",
        base64: "sampleBase64",
      })
    ).rejects.toMatchObject({
      code: "BAD_REQUEST",
      message: `이미지 크기는 ${UPLOAD_MAX_LABEL}를 초과할 수 없습니다.`,
    });
  });

  const baseProduct = {
    id: "prod-1",
    name: "정수기",
    category: "water",
    model: "CP-100",
    monthlyFee: 29900,
    specs: ["특징1", "특징2"] as [string, string],
  };

  it("image 'javascript:alert(1)'·'http://x/a.png' 거부, 'https://x/a.png'·'/assets/a.png'·'/manus-storage/a.png' 통과", () => {
    // 거부 사례
    expect(productUpsertBaseSchema.safeParse({ ...baseProduct, image: "javascript:alert(1)" }).success).toBe(false);
    expect(productUpsertBaseSchema.safeParse({ ...baseProduct, image: "http://x/a.png" }).success).toBe(false);
    expect(productUpsertBaseSchema.safeParse({ ...baseProduct, image: "data:image/png;base64,123" }).success).toBe(false);

    // 통과 사례
    expect(productUpsertBaseSchema.safeParse({ ...baseProduct, image: "https://x/a.png" }).success).toBe(true);
    expect(productUpsertBaseSchema.safeParse({ ...baseProduct, image: "/assets/a.png" }).success).toBe(true);
    expect(productUpsertBaseSchema.safeParse({ ...baseProduct, image: "/manus-storage/a.png" }).success).toBe(true);
  });

  it("히어로 imageUrl 같은 경우들 (https://, /assets/ 통과, http://, javascript: 거부)", () => {
    const baseHero = {
      headline: "헤드라인",
    };

    expect(upsertHeroSlideInputSchema.safeParse({ ...baseHero, imageUrl: "javascript:alert(1)" }).success).toBe(false);
    expect(upsertHeroSlideInputSchema.safeParse({ ...baseHero, imageUrl: "http://x/a.png" }).success).toBe(false);
    expect(upsertHeroSlideInputSchema.safeParse({ ...baseHero, imageUrl: "https://x/a.png" }).success).toBe(true);
    expect(upsertHeroSlideInputSchema.safeParse({ ...baseHero, imageUrl: "/assets/a.png" }).success).toBe(true);
  });

  it("커리어 카드 imageUrl '' 통과 및 프로토콜 검사", () => {
    const baseCareer = {
      title: "성공스토리",
    };

    expect(upsertCareerCardInputSchema.safeParse({ ...baseCareer, imageUrl: "" }).success).toBe(true);
    expect(upsertCareerCardInputSchema.safeParse({ ...baseCareer, imageUrl: "https://x/a.png" }).success).toBe(true);
    expect(upsertCareerCardInputSchema.safeParse({ ...baseCareer, imageUrl: "/assets/a.png" }).success).toBe(true);
    expect(upsertCareerCardInputSchema.safeParse({ ...baseCareer, imageUrl: "http://x/a.png" }).success).toBe(false);
    expect(upsertCareerCardInputSchema.safeParse({ ...baseCareer, imageUrl: "javascript:alert(1)" }).success).toBe(false);
  });
});

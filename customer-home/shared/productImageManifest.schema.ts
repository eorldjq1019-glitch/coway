import { z } from "zod";

export const manifestImageItemSchema = z.object({
  modelCode: z.string().min(1),
  colorName: z.string().min(1),
  colorCode: z.string().optional().nullable(),
  prdno: z.string().optional().nullable(),
  full: z.string().min(1),
  thumb: z.string().min(1),
  sha1: z.string().optional(),
});

export const manifestProductSchema = z.object({
  name: z.string().min(1),
  displayName: z.string().optional(),
  subtype: z.string().nullable().optional(),
  modelCodes: z.array(z.string()),
  images: z.array(manifestImageItemSchema),
});

export const manifestCategorySchema = z.object({
  products: z.array(manifestProductSchema),
});

export const productImageManifestSchema = z.object({
  generatedAt: z.string(),
  baseUrl: z.string(),
  categories: z.record(z.string(), manifestCategorySchema),
});

export type ManifestImageItem = z.infer<typeof manifestImageItemSchema>;
export type ManifestProduct = z.infer<typeof manifestProductSchema>;
export type ManifestCategory = z.infer<typeof manifestCategorySchema>;
export type ProductImageManifest = z.infer<typeof productImageManifestSchema>;

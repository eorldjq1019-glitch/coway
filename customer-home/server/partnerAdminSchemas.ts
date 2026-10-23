import { z } from "zod";
import { imageUrlRegex } from "../shared/storeTypes.js";

export const upsertHeroSlideInputSchema = z.object({
  id: z.string().optional(),
  imageUrl: z.string().min(1).regex(imageUrlRegex, "imageUrl must start with https:// or /assets/"),
  alt: z.string().default(""),
  eyebrow: z.string().default(""),
  headline: z.string().min(1),
  order: z.number().int().default(0),
  enabled: z.boolean().default(true),
});

export const upsertCareerCardInputSchema = z.object({
  id: z.string().optional(),
  imageUrl: z
    .string()
    .default("")
    .refine((val) => val === "" || imageUrlRegex.test(val), {
      message: "imageUrl must be empty or start with https:// or /assets/",
    }),
  alt: z.string().default(""),
  pretext: z.string().default(""),
  title: z.string().min(1),
  story: z.string().default(""),
  tag: z.string().default(""),
  order: z.number().int().default(0),
  enabled: z.boolean().default(true),
});

export const uploadImageInputSchema = z.object({
  folder: z.enum(["hero-slides", "career-cards"]),
  fileName: z.string().min(1).max(120).regex(/^[\w.-]{1,120}$/),
  mimeType: z.enum(["image/jpeg", "image/png", "image/webp", "image/gif"]).default("image/jpeg"),
  base64: z.string().min(1),
});

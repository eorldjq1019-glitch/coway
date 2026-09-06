import { describe, it, expect } from "vitest";
import {
  getApplianceForCategory,
  getManifestThumbForCategory,
} from "./productImageFallback.js";
import {
  normalizeProductImage,
  hasLocalManusStorageFile,
} from "../server/db/productImageFallback.server.js";

describe("productImageFallback", () => {
  const actualProducts = [
    { id: "air-purifier", category: "공기청정기", expectedSlug: "air" },
    { id: "massage-chair", category: "안마의자", expectedSlug: "massage" },
    { id: "dehumidifier", category: "제습기", expectedSlug: "dehumidifier" },
    { id: "water-purifier", category: "정수기", expectedSlug: "purifier" },
    { id: "induction", category: "인덕션", expectedSlug: "induction" },
    { id: "bidet", category: "비데", expectedSlug: "bidet" },
    { id: "water-softener", category: "연수기", expectedSlug: "softener" },
    { id: "mattress", category: "매트리스", expectedSlug: "mattress" },
    { id: "style-care", category: "의류청정기", expectedSlug: "style" },
  ];

  it("9개 실제 id·category로 정규화 결과가 https://...r2.dev/products/<slug>/...thumb.webp 형식이고 _bg 미포함", () => {
    for (const p of actualProducts) {
      const input = {
        id: p.id,
        category: p.category,
        image: `/manus-storage/product-${p.id}-real.png`,
      };
      const normalized = normalizeProductImage(input);

      expect(normalized.image).toMatch(/^https:\/\/pub-[a-zA-Z0-9]+\.r2\.dev\/products\//);
      expect(normalized.image).toContain(`/products/${p.expectedSlug}/`);
      expect(normalized.image).toMatch(/\.thumb\.webp$/);
      expect(normalized.image.includes("_bg")).toBe(false);
    }
  });

  it("category가 없더라도 id 기반(water-softener, mattress 등)으로 슬러그를 매핑하여 정상 정규화", () => {
    const ws = normalizeProductImage({
      id: "water-softener",
      image: "/manus-storage/product-water-softener-real.png",
    });
    expect(ws.image).toContain("/products/softener/");
    expect(ws.image.endsWith(".thumb.webp")).toBe(true);
    expect(ws.image.includes("_bg")).toBe(false);

    const mt = normalizeProductImage({
      id: "mattress",
      image: "/manus-storage/product-mattress-real.png",
    });
    expect(mt.image).toContain("/products/mattress/");
    expect(mt.image.endsWith(".thumb.webp")).toBe(true);
    expect(mt.image.includes("_bg")).toBe(false);
  });

  it("로컬 실파일이 존재하는 manus-storage 이미지는 대체하지 않는다", () => {
    const localImage = "/manus-storage/air-purifier_7015fd9d.png";
    expect(hasLocalManusStorageFile(localImage)).toBe(true);

    const res = normalizeProductImage({
      id: "air-purifier",
      category: "공기청정기",
      image: localImage,
    });
    expect(res.image).toBe(localImage);
  });

  it("슬러그 매핑이 없는 미확인 카테고리는 원본 이미지를 유지하고 imageFallback: true를 부착한다", () => {
    const res = normalizeProductImage({
      id: "unknown-gadget",
      category: "알수없는카테고리123",
      image: "/manus-storage/nonexistent.png",
    });
    expect(res.image).toBe("/manus-storage/nonexistent.png");
    expect(res.imageFallback).toBe(true);
  });
});

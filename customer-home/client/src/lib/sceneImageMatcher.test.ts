import { describe, it, expect } from "vitest";
import { matchSceneImageFile } from "./sceneImageMatcher";
import type { Variant } from "../../../shared/pricing";

describe("client/src/lib/sceneImageMatcher 단위 테스트", () => {
  const sampleVariants: Variant[] = [
    {
      id: "white",
      colorName: "스노우 화이트",
      aliases: ["화이트", "white", "snow"],
      productImage: "w.jpg",
      isDefault: true,
      status: "active",
    },
    {
      id: "black",
      colorName: "매트 블랙",
      aliases: ["블랙", "black", "noir"],
      productImage: "b.jpg",
      isDefault: false,
      status: "active",
    },
  ];

  it("1. '정수기2 블랙 원룸.jpg' -> (black, studio)", () => {
    const res = matchSceneImageFile("정수기2 블랙 원룸.jpg", sampleVariants);
    expect(res).toEqual({ variantId: "black", housing: "studio" });
  });

  it("2. 'studio_white.png' -> (white, studio)", () => {
    const res = matchSceneImageFile("studio_white.png", sampleVariants);
    expect(res).toEqual({ variantId: "white", housing: "studio" });
  });

  it("3. '84평 화이트.jpg' -> (white, apt84)", () => {
    const res = matchSceneImageFile("84평 화이트.jpg", sampleVariants);
    expect(res).toEqual({ variantId: "white", housing: "apt84" });
  });

  it("4. '투룸_black.jpg' -> (black, tworoom)", () => {
    const res = matchSceneImageFile("투룸_black.jpg", sampleVariants);
    expect(res).toEqual({ variantId: "black", housing: "tworoom" });
  });

  it("5. 별칭 매칭: 'noir_studio.jpg' -> (black, studio)", () => {
    const res = matchSceneImageFile("noir_studio.jpg", sampleVariants);
    expect(res).toEqual({ variantId: "black", housing: "studio" });
  });

  it("6. 토큰 없음 -> null (미배치)", () => {
    expect(matchSceneImageFile("photo_sample.jpg", sampleVariants)).toBeNull();
    expect(matchSceneImageFile("원룸_배경.jpg", sampleVariants)).toBeNull();
    expect(matchSceneImageFile("화이트_단독.jpg", sampleVariants)).toBeNull();
  });
});

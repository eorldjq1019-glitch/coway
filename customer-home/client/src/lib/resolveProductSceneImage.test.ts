import { describe, it, expect } from "vitest";
import { resolveProductSceneImage } from "../components/home/1an/realsceneTypes";

describe("resolveProductSceneImage 4단계 대체 체인 테스트", () => {
  const dummyProduct = {
    id: "coway-icon-2",
    category: "purifier",
    variants: [
      { id: "white", colorName: "화이트", isDefault: true },
      { id: "silver", colorName: "실버", isDefault: false },
    ],
    sceneImages: {
      white: {
        studio: "/img/white-studio.webp",
        apt84: "/img/white-apt84.webp",
      },
      silver: {
        tworoom: "/img/silver-tworoom.webp",
        apt84: "/img/silver-apt84.webp",
      },
    },
  };

  it("1단계: 선택 색상의 현재 주거 씬 이미지가 있으면 즉시 반환", () => {
    const res = resolveProductSceneImage(dummyProduct, "silver", "tworoom");
    expect(res).toBe("/img/silver-tworoom.webp");
  });

  it("2단계: 선택 색상에 요청 주거(studio)가 없으면 선택 색상의 apt84 반환", () => {
    const res = resolveProductSceneImage(dummyProduct, "silver", "studio");
    expect(res).toBe("/img/silver-apt84.webp");
  });

  it("3단계: 선택 색상 정보가 없거나 씬이 전무하면 기본 색상의 현재 주거 씬 반환", () => {
    const noSilverScenes = {
      ...dummyProduct,
      sceneImages: {
        white: { studio: "/img/white-studio.webp", apt84: "/img/white-apt84.webp" },
      },
    };
    const res = resolveProductSceneImage(noSilverScenes, "silver", "studio");
    expect(res).toBe("/img/white-studio.webp");
  });

  it("4단계: 기본 색상에 요청 주거(tworoom)가 없으면 기본 색상의 apt84 반환", () => {
    const noTworoom = {
      ...dummyProduct,
      sceneImages: {
        white: { studio: "/img/white-studio.webp", apt84: "/img/white-apt84.webp" },
      },
    };
    const res = resolveProductSceneImage(noTworoom, "silver", "tworoom");
    expect(res).toBe("/img/white-apt84.webp");
  });

  it("5단계 fallback: sceneImages가 전혀 없으면 카테고리 기본 하드코딩 표 반환", () => {
    const emptyProduct = { id: "p1", category: "purifier", variants: [] };
    const res = resolveProductSceneImage(emptyProduct, null, "apt84");
    expect(res).toContain("/assets/scene_center_purifier.jpg");
  });
});

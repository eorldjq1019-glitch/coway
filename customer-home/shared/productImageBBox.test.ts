import { describe, it, expect } from "vitest";
import {
  findProductBBox,
  getUniformScale,
  DEFAULT_BBOX,
  isWideShape,
  isBidetOrMassage,
  isAircon,
} from "./productImageBBox";

describe("productImageBBox", () => {
  it("returns DEFAULT_BBOX for empty or unknown key", () => {
    const res = findProductBBox("");
    expect(res).toEqual(DEFAULT_BBOX);

    const unknown = findProductBBox("non-existent-xyz-product-key");
    expect(unknown).toEqual(DEFAULT_BBOX);
  });

  it("finds bbox by full path, thumb path, and URL", () => {
    const testKey = "products/humidifier/p-42dac5ef/AM-1421G_wh.full.webp";
    const bbox1 = findProductBBox(testKey);
    expect(bbox1.w).toBeGreaterThan(0);
    expect(bbox1.h).toBeGreaterThan(0);

    const thumbKey = "products/humidifier/p-42dac5ef/AM-1421G_wh.thumb.webp";
    const bbox2 = findProductBBox(thumbKey);
    expect(bbox2).toEqual(bbox1);

    const urlKey = `https://pub-fa95750d40da48a88dbc112bd28afeed.r2.dev/${thumbKey}`;
    const bbox3 = findProductBBox(urlKey);
    expect(bbox3).toEqual(bbox1);
  });

  it("shape helpers identify categories correctly", () => {
    expect(isWideShape("induction")).toBe(true);
    expect(isWideShape("mattress")).toBe(true);
    expect(isWideShape("purifier")).toBe(false);

    expect(isBidetOrMassage("bidet")).toBe(true);
    expect(isBidetOrMassage("massage")).toBe(true);
    expect(isBidetOrMassage("air")).toBe(false);

    expect(isAircon("aircon")).toBe(true);
    expect(isAircon("purifier")).toBe(false);
  });

  it("calculates realscene tall scale: 48% stage height", () => {
    const stage = { width: 375, height: 812 };
    const res = getUniformScale("products/purifier/p-cff6d970/CHP-5700R_c-11e4ce.full.webp", stage, "purifier");
    expect(res.targetType).toBe("height");
    const targetH = Math.round(stage.height * 0.48);
    expect(res.targetDimension).toBe(targetH);
    // Rendered content height should match target height
    expect(Math.abs(res.contentHeight - targetH)).toBeLessThanOrEqual(2);
  });

  it("calculates realscene wide scale: 62% stage width", () => {
    const stage = { width: 375, height: 812 };
    const res = getUniformScale("products/induction/p-6af21452/CUP-30KS_c-6f4029.full.webp", stage, "induction");
    expect(res.targetType).toBe("width");
    const targetW = Math.round(stage.width * 0.62);
    expect(res.targetDimension).toBe(targetW);
    expect(Math.abs(res.contentWidth - targetW)).toBeLessThanOrEqual(2);
  });

  it("calculates realscene bidet / massage scale: 40% stage height", () => {
    const stage = { width: 375, height: 812 };
    const res = getUniformScale("products/bidet/p-325e1e48/BAS51-A_ssl.full.webp", stage, "bidet");
    expect(res.targetType).toBe("height");
    const targetH = Math.round(stage.height * 0.40);
    expect(res.targetDimension).toBe(targetH);
    expect(Math.abs(res.contentHeight - targetH)).toBeLessThanOrEqual(2);
  });

  it("calculates fixed box scale for dock bar (32px)", () => {
    const res = getUniformScale("products/air/p-d2da38b9/AP-1522C_c-f0960a.thumb.webp", 32, "air");
    expect(res.targetDimension).toBe(Math.round(32 * 0.72));
    expect(res.width).toBeGreaterThan(0);
    expect(res.height).toBeGreaterThan(0);
    expect(res.style.width).toBeDefined();
    expect(res.style.transform).toContain("scale");
  });
});

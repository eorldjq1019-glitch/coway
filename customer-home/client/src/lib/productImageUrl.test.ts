import { describe, it, expect } from "vitest";
import { imageUrl } from "./productImageUrl";

describe("productImageUrl - imageUrl(raw, 'full') 변환 검증", () => {
  it("1. 입력이 .thumb.webp인 절대 URL이면 .full.webp로 치환된다", () => {
    const input = "https://pub-fa95750d40da48a88dbc112bd28afeed.r2.dev/products/purifier/p-1/CHPI-7521L_gr.thumb.webp";
    const expected = "https://pub-fa95750d40da48a88dbc112bd28afeed.r2.dev/products/purifier/p-1/CHPI-7521L_gr.full.webp";
    expect(imageUrl(input, "full")).toBe(expected);
  });

  it("2. 입력이 .thumb.webp인 상대 경로이면 .full.webp로 치환된다", () => {
    const input = "products/purifier/p-1/CHPI-7521L_gr.thumb.webp";
    const result = imageUrl(input, "full");
    expect(result).toContain(".full.webp");
    expect(result).not.toContain(".thumb.webp");
  });

  it("3. 이미 .full.webp인 경로는 그대로 유지된다", () => {
    const inputAbsolute = "https://pub-fa95750d40da48a88dbc112bd28afeed.r2.dev/products/purifier/p-1/CHPI-7521L_gr.full.webp";
    expect(imageUrl(inputAbsolute, "full")).toBe(inputAbsolute);

    const inputRelative = "products/purifier/p-1/CHPI-7521L_gr.full.webp";
    expect(imageUrl(inputRelative, "full")).toContain(".full.webp");
    expect(imageUrl(inputRelative, "full")).not.toContain(".thumb.webp");
  });
});

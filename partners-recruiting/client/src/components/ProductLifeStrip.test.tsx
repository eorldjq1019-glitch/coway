import React from "react";
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { ProductLifeStrip } from "./ProductLifeStrip";

describe("ProductLifeStrip component", () => {
  it("renders 4 lazy images and section title", () => {
    const { container } = render(<ProductLifeStrip />);

    // 1. img 가 4개다
    const images = container.querySelectorAll("img");
    expect(images.length).toBe(4);

    // 2. 모두 lazy 다
    images.forEach((img) => {
      expect(img.getAttribute("loading")).toBe("lazy");
    });

    // 3. src 가 /life/ 로 시작한다
    images.forEach((img) => {
      const src = img.getAttribute("src") ?? "";
      expect(src.startsWith("/life/")).toBe(true);
    });

    // 4. 제목 문구가 렌더된다
    expect(screen.getByText("고객에게 소개하는 코웨이 제품")).toBeDefined();
  });
});

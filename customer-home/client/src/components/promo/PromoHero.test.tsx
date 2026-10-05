// @vitest-environment jsdom
import React from "react";
(globalThis as typeof globalThis & { React?: typeof React }).React = React;
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, fireEvent, screen, cleanup } from "@testing-library/react";
import { PromoHero } from "./PromoHero";

vi.mock("@/lib/i18n/useI18n", () => ({
  useI18n: () => ({
    t: (key: string) => key,
    language: "ko",
  }),
}));

describe("PromoHero component", () => {
  afterEach(() => {
    cleanup();
  });

  it("renders single hero image with correct attributes", () => {
    const onCta = vi.fn();
    const { container } = render(<PromoHero onCta={onCta} />);

    // ① img 가 정확히 1개다
    const images = container.querySelectorAll("img");
    expect(images.length).toBe(1);
    const img = images[0];

    // ② src 가 life-purifier-kitchen.webp 로 끝난다
    const src = img.getAttribute("src") ?? "";
    expect(src.endsWith("life-purifier-kitchen.webp")).toBe(true);

    // ③ alt 가 비어 있지 않다
    const alt = img.getAttribute("alt");
    expect(alt).toBeTruthy();
    expect(alt?.trim().length).toBeGreaterThan(0);

    // ④ loading="eager" 이다
    expect(img.getAttribute("loading")).toBe("eager");

    // ⑤ width 670·height 480 이다
    expect(img.getAttribute("width")).toBe("670");
    expect(img.getAttribute("height")).toBe("480");

    // CTA 버튼 클릭 시 onCta 호출
    const ctaButton = screen.getByRole("button", { name: "promo.hero.cta" });
    fireEvent.click(ctaButton);
    expect(onCta).toHaveBeenCalledTimes(1);
  });
});

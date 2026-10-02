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

  it("renders 4 collage images with correct attributes", () => {
    const onCta = vi.fn();
    const { container } = render(<PromoHero onCta={onCta} />);

    // ① img 가 정확히 4개이고 모두 alt=""
    const images = container.querySelectorAll("img");
    expect(images.length).toBe(4);
    images.forEach((img) => {
      expect(img.getAttribute("alt")).toBe("");
    });

    // ② 각 src 에 thumb.webp 가 들어 있음
    images.forEach((img) => {
      const src = img.getAttribute("src") ?? "";
      expect(src.includes("thumb.webp")).toBe(true);
    });

    // ③ 콜라주 래퍼가 aria-hidden="true"
    const collageWrapper = container.querySelector('[aria-hidden="true"]');
    expect(collageWrapper).not.toBeNull();
    expect(collageWrapper?.getAttribute("aria-hidden")).toBe("true");

    // ④ CTA 버튼 클릭 시 onCta 호출
    const ctaButton = screen.getByRole("button", { name: "promo.hero.cta" });
    fireEvent.click(ctaButton);
    expect(onCta).toHaveBeenCalledTimes(1);

    // ⑤ 4장 모두 loading="eager", fetchPriority 는 첫 장만 high
    expect(images[0].getAttribute("loading")).toBe("eager");
    expect(images[1].getAttribute("loading")).toBe("eager");
    expect(images[2].getAttribute("loading")).toBe("eager");
    expect(images[3].getAttribute("loading")).toBe("eager");
    expect(images[0].getAttribute("fetchpriority")).toBe("high");
    expect(images[1].getAttribute("fetchpriority")).not.toBe("high");
    expect(images[2].getAttribute("fetchpriority")).not.toBe("high");
    expect(images[3].getAttribute("fetchpriority")).not.toBe("high");
  });
});

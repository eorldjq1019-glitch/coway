import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render } from "@testing-library/react";
import fs from "node:fs";
import path from "node:path";

vi.mock("@/lib/trpc", () => ({
  trpc: {
    public: {
      config: { useQuery: () => ({ data: null, isLoading: false }) },
      heroSlides: { useQuery: () => ({ data: null, isLoading: false }) },
      track: { useMutation: () => ({ mutate: vi.fn() }) },
    },
  },
}));

import { LandingHero } from "./LandingHero";

describe("PL-LP4 대비·잘림 점검", () => {
  const cssPath = path.resolve(__dirname, "../../styles/landing.css");
  const css = fs.readFileSync(cssPath, "utf-8");

  it("(a) landing.css 원문에서 --neutral-medium 값이 #6E6F73", () => {
    expect(css).toMatch(/--neutral-medium:\s*#6E6F73;/);
  });

  it("(b) LandingHero 렌더 시 .px__big 요소의 textContent 가 빈 문자열이고 data-text 속성이 'RENTAL KING'", () => {
    const { container } = render(<LandingHero />);
    const big = container.querySelector(".px__big");
    expect(big).not.toBeNull();
    expect(big?.textContent).toBe("");
    expect(big?.getAttribute("data-text")).toBe("RENTAL KING");
  });

  it("(c) landing.css 의 .lp .px__spot--2 규칙에 width: 120% 가 없다", () => {
    const spot2Match = css.match(/\.lp\s+\.px__spot--2\s*\{([^}]+)\}/);
    expect(spot2Match).not.toBeNull();
    expect(spot2Match?.[1]).not.toContain("width: 120%");
  });
});

/** @vitest-environment jsdom */
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import React from "react";
(globalThis as any).React = React;
import fs from "fs";
import path from "path";

import { WonHint } from "./WonHint";
import { AdminPricingRulesExtra } from "./pricing/AdminPricingRulesExtra";
import { DEFAULT_PRICING_RULES, type GlobalPricingRules } from "../../../../shared/pricing";

describe("WonHint & Amount Hint Integration", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("(a) WonHint 렌더: 300000 -> 30만원, 12345 -> 1만 2345원, '1,500,000' -> 150만원", () => {
    const { rerender } = render(<WonHint value={300000} />);
    expect(screen.getByText("30만원")).toBeDefined();

    rerender(<WonHint value={12345} />);
    expect(screen.getByText("1만 2345원")).toBeDefined();

    rerender(<WonHint value="1,500,000" />);
    expect(screen.getByText("150만원")).toBeDefined();
  });

  it("(b) WonHint 렌더: 0, NaN, '', undefined, null, -5000 -> 아무것도 렌더하지 않음", () => {
    const cases = [0, NaN, "", undefined, null, -5000];
    for (const val of cases) {
      const { container, unmount } = render(<WonHint value={val as any} />);
      expect(container.firstChild).toBeNull();
      unmount();
    }
  });

  it("(c) 원문 검사: 각 파일의 <WonHint 횟수 일치", () => {
    const baseDir = path.resolve(__dirname, "../../..");
    const checkFile = (relPath: string, expectedCount: number) => {
      const content = fs.readFileSync(path.join(baseDir, relPath), "utf-8");
      const matches = content.match(/<WonHint\b/g) || [];
      expect(matches.length).toBe(expectedCount);
    };

    checkFile("src/pages/AdminPricingRules.tsx", 2);
    checkFile("src/components/admin/pricing/AdminPricingRulesExtra.tsx", 1);
    checkFile("src/components/admin/AdminDiscountSettings.tsx", 1);
    checkFile("src/pages/AdminPartnerSiteSettings.tsx", 1);
    checkFile("src/components/admin/AdminProductFormPricingAndSpecs.tsx", 5);
    checkFile("src/components/admin/AdminCommissionTableCard.tsx", 1);
  });

  it("(d) AdminPricingRulesExtra manualDiscountMax: 50000 -> 5만원 표시, 할인율(%)에는 원 표시 없음", () => {
    const rules: GlobalPricingRules = {
      ...DEFAULT_PRICING_RULES,
      manualDiscountMax: 50000,
      prepay: { 12: 5, 24: 8, 36: 10 },
    };

    render(<AdminPricingRulesExtra rules={rules} onChange={() => {}} />);

    expect(screen.getByText("5만원")).toBeDefined();
    expect(screen.queryByText("5원")).toBeNull();
  });
});

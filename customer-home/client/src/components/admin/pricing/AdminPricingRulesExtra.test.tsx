/** @vitest-environment jsdom */
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent } from "@testing-library/react";
import React from "react";
(globalThis as any).React = React;

import { AdminPricingRulesExtra } from "./AdminPricingRulesExtra";
import { DEFAULT_PRICING_RULES, type GlobalPricingRules } from "../../../../../shared/pricing";
import { PRICING_RULES_TEXT } from "@/lib/pricingRulesText";

describe("AdminPricingRulesExtra Component", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("선납 12개월 칸에 3 입력 → onChange 가 prepay[12]=3 이고 나머지 prepay·bundle 그대로인 객체로 호출", () => {
    const handleChange = vi.fn();
    const initialRules: GlobalPricingRules = {
      ...DEFAULT_PRICING_RULES,
      prepay: { 12: 6, 24: 8, 36: 10 },
    };

    render(<AdminPricingRulesExtra rules={initialRules} onChange={handleChange} />);

    const prepay12Input = screen.getByLabelText(PRICING_RULES_TEXT.prepay12);
    fireEvent.change(prepay12Input, { target: { value: "3" } });

    expect(handleChange).toHaveBeenCalledTimes(1);
    const calledRules = handleChange.mock.calls[0][0];
    expect(calledRules.prepay[12]).toBe(3);
    expect(calledRules.prepay[24]).toBe(8);
    expect(calledRules.prepay[36]).toBe(10);
    expect(calledRules.bundle).toEqual(initialRules.bundle);
  });

  it("등록비 면제 체크 → bundle.simultaneousWaivesRegistration true", () => {
    const handleChange = vi.fn();
    const initialRules: GlobalPricingRules = {
      ...DEFAULT_PRICING_RULES,
      bundle: {
        ...DEFAULT_PRICING_RULES.bundle,
        simultaneousWaivesRegistration: false,
      },
    };

    render(<AdminPricingRulesExtra rules={initialRules} onChange={handleChange} />);

    const checkbox = screen.getByLabelText(
      PRICING_RULES_TEXT.bundleSimultaneousWaivesRegistration
    );
    fireEvent.click(checkbox);

    expect(handleChange).toHaveBeenCalledTimes(1);
    const calledRules = handleChange.mock.calls[0][0];
    expect(calledRules.bundle.simultaneousWaivesRegistration).toBe(true);
  });

  it("최대 수동 할인 칸 비움 → manualDiscountMax undefined", () => {
    const handleChange = vi.fn();
    const initialRules: GlobalPricingRules = {
      ...DEFAULT_PRICING_RULES,
      manualDiscountMax: 50000,
    };

    render(<AdminPricingRulesExtra rules={initialRules} onChange={handleChange} />);

    const manualInput = screen.getByLabelText(PRICING_RULES_TEXT.manualDiscountMax);
    fireEvent.change(manualInput, { target: { value: "" } });

    expect(handleChange).toHaveBeenCalledTimes(1);
    const calledRules = handleChange.mock.calls[0][0];
    expect(calledRules.manualDiscountMax).toBeUndefined();
  });
});

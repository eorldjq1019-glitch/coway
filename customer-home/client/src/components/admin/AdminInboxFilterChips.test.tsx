// @vitest-environment jsdom
import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { AdminInboxFilterChips } from "./AdminInboxFilterChips";

vi.mock("@/lib/i18n/useI18n", () => ({
  useI18n: () => ({
    t: (k: string) => {
      if (k === "admin.filter.marketing") return "마케팅 동의";
      if (k === "admin.filter.marketingAll") return "마케팅 전체";
      return k;
    },
  }),
}));

describe("AdminInboxFilterChips", () => {
  it("renders marketing filter chips and triggers onToggleMarketing", () => {
    const handleToggle = vi.fn();
    const { rerender } = render(
      <AdminInboxFilterChips marketingOnly={false} onToggleMarketing={handleToggle} count={5} />
    );

    const allBtn = screen.getByTestId("filter-chip-all");
    const marketingBtn = screen.getByTestId("filter-chip-marketing");

    expect(allBtn.getAttribute("aria-pressed")).toBe("true");
    expect(marketingBtn.getAttribute("aria-pressed")).toBe("false");
    expect(screen.getByText("5")).toBeDefined();

    fireEvent.click(marketingBtn);
    expect(handleToggle).toHaveBeenCalledWith(true);

    rerender(<AdminInboxFilterChips marketingOnly={true} onToggleMarketing={handleToggle} count={5} />);
    expect(allBtn.getAttribute("aria-pressed")).toBe("false");
    expect(marketingBtn.getAttribute("aria-pressed")).toBe("true");

    fireEvent.click(allBtn);
    expect(handleToggle).toHaveBeenCalledWith(false);
  });
});

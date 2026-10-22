// @vitest-environment jsdom
import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { StoreQueryError } from "./StoreQueryError";
import { HOME_TOP_TEXT } from "./sections/homeTopTexts";

describe("StoreQueryError", () => {
  it("renders error message and triggers onRetry when retry button clicked", () => {
    const handleRetry = vi.fn();
    render(<StoreQueryError onRetry={handleRetry} />);

    expect(screen.getByText(HOME_TOP_TEXT.generalError)).toBeTruthy();
    const retryBtn = screen.getByRole("button", { name: HOME_TOP_TEXT.retry });
    expect(retryBtn).toBeTruthy();

    fireEvent.click(retryBtn);
    expect(handleRetry).toHaveBeenCalledTimes(1);
  });
});

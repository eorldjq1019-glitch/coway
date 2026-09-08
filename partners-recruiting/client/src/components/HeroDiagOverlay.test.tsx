import React from "react";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, cleanup, fireEvent } from "@testing-library/react";
import { HeroDiagOverlay } from "./HeroDiagOverlay";

describe("HeroDiagOverlay", () => {
  const originalLocation = window.location;

  beforeEach(() => {
    delete (window as any).location;
    window.location = { ...originalLocation, search: "" } as any;
  });

  afterEach(() => {
    cleanup();
    (window as any).location = originalLocation;
  });

  it("location.search에 diag=1이 없으면 null을 렌더한다", () => {
    window.location.search = "";
    const { container } = render(<HeroDiagOverlay />);
    expect(screen.queryByTestId("hero-diag-overlay")).toBeNull();
    expect(container.firstChild).toBeNull();
  });

  it("location.search에 diag=1이 있으면 오버레이를 렌더하고 dvh 및 progress 정보를 표시한다", () => {
    window.location.search = "?diag=1";
    render(
      <HeroDiagOverlay
        dvhSupported={true}
        reducedMotion={false}
        trackHeight={1600}
        stickyHeight={800}
        progress={0.42}
        source="useScroll"
      />
    );

    const overlay = screen.getByTestId("hero-diag-overlay");
    expect(overlay).not.toBeNull();
    expect(overlay.textContent).toContain("dvh 지원");
    expect(overlay.textContent).toContain("progress");
    expect(overlay.textContent).toContain("0.420");
    expect(overlay.textContent).toContain("1600px");
    expect(overlay.textContent).toContain("useScroll");
  });

  it("진단값 복사 버튼 클릭 시 클립보드에 데이터를 복사한다", async () => {
    window.location.search = "?diag=1";
    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, {
      clipboard: { writeText: writeTextMock },
    });

    render(
      <HeroDiagOverlay
        dvhSupported={true}
        trackHeight={1600}
        stickyHeight={800}
        progress={0.5}
        source="fallback"
      />
    );

    const copyBtn = screen.getByRole("button", { name: /진단값 복사/i });
    fireEvent.click(copyBtn);
    expect(writeTextMock).toHaveBeenCalledTimes(1);
    expect(writeTextMock.mock.calls[0][0]).toContain("dvh 지원: true");
    expect(writeTextMock.mock.calls[0][0]).toContain("진행률 소스: fallback");
  });
});

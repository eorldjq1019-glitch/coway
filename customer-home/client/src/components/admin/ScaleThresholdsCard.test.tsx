/** @vitest-environment jsdom */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import React from "react";
import { ScaleThresholdsCard } from "./ScaleThresholdsCard";

vi.mock("@/lib/i18n/useI18n", () => ({
  useI18n: () => ({
    t: (key: string) => key,
  }),
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    systemConfigs: {
      getScaleThresholds: {
        useQuery: () => ({
          data: {
            errorsWarn: 3000,
            errorsSentry: 4500,
            visitorsWarn: 8000,
            errorsMax: 5000,
            visitorsMax: 10000,
          },
          refetch: vi.fn(),
        }),
      },
      updateScaleThresholds: {
        useMutation: () => ({
          mutateAsync: vi.fn(),
        }),
      },
    },
  },
}));

describe("ScaleThresholdsCard Component", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it("1. 대표자(president) 모드: 5개 입력창과 저장 버튼 렌더링", () => {
    render(<ScaleThresholdsCard isPresident={true} />);

    expect(screen.getByText("scaleThresholds.title")).toBeDefined();
    expect(screen.getByText("scaleThresholds.description")).toBeDefined();
    expect(screen.getByText("scaleThresholds.save")).toBeDefined();

    const inputs = screen.getAllByRole("spinbutton");
    expect(inputs).toHaveLength(5);
  });

  it("2. 비대표자(manager) 모드: 저장 버튼 미노출 및 안내 문구 렌더링", () => {
    render(<ScaleThresholdsCard isPresident={false} />);

    expect(screen.getByText("scaleThresholds.presidentOnly")).toBeDefined();
    expect(screen.queryByText("scaleThresholds.save")).toBeNull();

    const inputs = screen.getAllByRole("spinbutton");
    expect(inputs[0].hasAttribute("disabled")).toBe(true);
  });
});

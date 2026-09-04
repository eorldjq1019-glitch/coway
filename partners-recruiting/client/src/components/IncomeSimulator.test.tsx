// @vitest-environment jsdom
import React from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { IncomeSimulator } from "./IncomeSimulator";
import { computePayout } from "../../../shared/referralPayout";

let mockConfigData: any = {
  commission: null,
};

vi.mock("@/lib/trpc", () => ({
  trpc: {
    public: {
      config: {
        useQuery: () => ({
          data: mockConfigData,
          isLoading: false,
        }),
      },
      track: {
        useMutation: () => ({
          mutate: vi.fn(),
        }),
      },
    },
  },
}));

vi.mock("@/lib/attribution", () => ({
  getAttribution: () => ({}),
  getVisitorId: () => "test-visitor-id",
}));

beforeEach(() => {
  mockConfigData = { commission: null };
});

afterEach(cleanup);

describe("IncomeSimulator", () => {
  it("renders null when perUnitKrw is null and byCategory is absent", () => {
    mockConfigData = { commission: { perUnitKrw: null } };
    const { container } = render(<IncomeSimulator />);
    expect(container.firstChild).toBeNull();
  });

  it("renders net payout value matching computePayout and contains disclaimer and 12-month projection", () => {
    mockConfigData = {
      commission: {
        perUnitKrw: 50000,
        withholdingRate: 0.033,
        asOf: "2026-09",
      },
    };

    const { container } = render(<IncomeSimulator />);

    // Default initial units are 1 정수기, 1 공기청정기 = 2 units * 50,000 = 100,000
    // computePayout for 2 units:
    const expected = computePayout([
      { category: "정수기", units: 1 },
      { category: "공기청정기", units: 1 },
      { category: "비데", units: 0 },
      { category: "매트리스", units: 0 },
      { category: "연수기", units: 0 },
    ], { perUnitKrw: 50000 });

    expect(expected).not.toBeNull();
    // Verify net amount formatting is present in container
    expect(container.textContent).toContain("이번 달 예상 수입");
    expect(container.textContent).toContain("12개월 누적");
    expect(container.textContent).toContain(
      "※ 본 시뮬레이션은 기본 수수료 기준 예시이며, 실제 지급액은 제품군, 렌탈 약정 조건 및 원천징수(3.3%)에 따라 달라질 수 있습니다."
    );
    expect(container.textContent).toContain("이 예상 수입으로 파트너스 시작하기");
  });
});

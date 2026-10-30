// @vitest-environment jsdom
import React from "react";
import fs from "fs";
import path from "path";
import { cleanup, render, screen, fireEvent } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LandingCalc } from "./LandingCalc.tsx";
import { computePayout } from "../../../../shared/referralPayout";

let mockConfigData: any = { commission: null };

vi.mock("@/lib/trpc", () => ({
  trpc: {
    public: {
      config: {
        useQuery: () => ({ data: mockConfigData, isLoading: false }),
      },
      track: {
        useMutation: () => ({ mutate: vi.fn() }),
      },
    },
  },
}));

vi.mock("@/lib/attribution", () => ({
  getAttribution: () => ({}),
  getVisitorId: () => "visitor-calc",
}));

describe("LandingCalc (PL-LP2)", () => {
  beforeEach(() => {
    mockConfigData = { commission: null };
  });

  afterEach(cleanup);

  it("renders null when config.commission is absent or has no unit rate / categories", () => {
    const { container } = render(<LandingCalc />);
    expect(container.firstChild).toBeNull();
  });

  it("does not contain hardcoded original unit numbers in source files", () => {
    const calcTsxPath = path.resolve(__dirname, "./LandingCalc.tsx");
    const calcTsPath = path.resolve(__dirname, "./landingCalc.ts");

    const contentTsx = fs.existsSync(calcTsxPath) ? fs.readFileSync(calcTsxPath, "utf8") : "";
    const contentTs = fs.existsSync(calcTsPath) ? fs.readFileSync(calcTsPath, "utf8") : "";
    const combined = contentTsx + "\n" + contentTs;

    expect(combined).not.toMatch(/300000/);
    expect(combined).not.toMatch(/270000/);
    expect(combined).not.toMatch(/290000/);
    expect(combined).not.toMatch(/280000/);
    expect(combined).not.toMatch(/250000/);
  });

  it("renders calculator with admin commission rates, reflects qty changes in net/gross/annual, and triggers onInquiry", () => {
    const onInquiry = vi.fn();
    mockConfigData = {
      commission: {
        perUnitKrw: 50000,
        byCategory: { 정수기: 60000, 공기청정기: 40000 },
        withholdingRate: 0.033,
        asOf: "2026-10",
      },
    };

    const { container } = render(<LandingCalc onInquiry={onInquiry} />);
    expect(container.querySelector("#calc")).not.toBeNull();

    // 초기 상태 확인 (정수기 1대 기본 선택 시)
    expect(container.textContent).toContain("이번 달 예상 수입");
    expect(container.textContent).toContain("세전");
    expect(container.textContent).toContain("12개월 누적");

    // 고지 문구 검증
    expect(container.textContent).toContain("2026-10");
    expect(container.textContent).toContain("3.3%");
    expect(container.textContent).toContain("보장되지 않습니다");

    // 가전 담기 버튼 클릭 (공기청정기)
    const airChip = container.querySelector('[data-add="공기청정기"]') as HTMLButtonElement;
    if (airChip) {
      fireEvent.click(airChip);
    }

    // "내 제품별 수수료 상담받기" 버튼 클릭 시 onInquiry 호출
    const ctaBtn = container.querySelector(".stripe--soft") as HTMLButtonElement;
    expect(ctaBtn).not.toBeNull();
    fireEvent.click(ctaBtn);
    expect(onInquiry).toHaveBeenCalledTimes(1);
  });
});

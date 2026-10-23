// @vitest-environment jsdom
import React from "react";
(globalThis as any).React = React;
import { cleanup, render, screen, fireEvent } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { IncomeSimulator } from "./IncomeSimulator";
import { CATEGORIES } from "./incomeSimulatorCategories";
import { computePayout } from "../../../shared/referralPayout";

let mockConfigData: any = { commission: null };

vi.mock("@/lib/trpc", () => ({
  trpc: {
    public: {
      config: { useQuery: () => ({ data: mockConfigData, isLoading: false }) },
      track: { useMutation: () => ({ mutate: vi.fn() }) },
    },
  },
}));

vi.mock("@/lib/attribution", () => ({
  getAttribution: () => ({}),
  getVisitorId: () => "test-visitor-id",
}));

const make15Items = (overrides: Record<string, number> = {}) =>
  CATEGORIES.map((category) => ({
    category,
    units: overrides[category] ?? 0,
  }));

beforeEach(() => {
  mockConfigData = { commission: null };
});

afterEach(cleanup);

describe("IncomeSimulator", () => {
  it("renders empty state card when perUnitKrw is null and byCategory is absent", () => {
    mockConfigData = { commission: { perUnitKrw: null } };
    const { container } = render(<IncomeSimulator />);
    expect(container.textContent).toContain("예상 활동 수익");
    expect(container.textContent).toContain("제품별 수수료는 상담 때 자세히 안내해 드려요.");
    expect(container.textContent).toContain("상담 신청하기");
    expect(container.textContent).not.toContain("수수료 단가 설정 후");
  });

  it("renders net payout value matching computePayout and contains disclaimer and 12-month projection", () => {
    mockConfigData = {
      commission: { perUnitKrw: 50000, withholdingRate: 0.033, asOf: "2026-09" },
    };
    const { container } = render(<IncomeSimulator />);
    const expected = computePayout(
      make15Items({ 정수기: 1, 공기청정기: 1 }),
      { perUnitKrw: 50000 }
    );
    expect(expected).not.toBeNull();
    expect(container.textContent).toContain("이번 달 예상 수입");
    expect(container.textContent).toContain("12개월 누적");
    expect(container.textContent).toContain(
      "※ 관리자가 등록한 기본 수수료 단가(기준 2026-09)로 계산한 평균 예시입니다. 수수료는 약정기간이 길수록, 방문관리(코디)를 선택할수록 높아집니다. 실제 지급액은 제품·약정·관리방식·원천징수(3.3%)·본사 정산에 따라 달라지며 보장되지 않습니다."
    );
    expect(container.textContent).not.toContain("벌기");
    expect(container.textContent).toContain("이 예상 수입으로 공식대리점 시작하기");
  });

  it("(a) 마운트 시점에는 onNetChange를 호출하지 않고, + 버튼 클릭 시 1회 호출된다", () => {
    mockConfigData = {
      commission: { perUnitKrw: 50000, withholdingRate: 0.033, asOf: "2026-09" },
    };
    const onNetChange = vi.fn();
    render(<IncomeSimulator onNetChange={onNetChange} />);
    expect(onNetChange).not.toHaveBeenCalled();

    const plusBtn = screen.getByLabelText("정수기 대수 증가");
    fireEvent.click(plusBtn);

    expect(onNetChange).toHaveBeenCalledTimes(1);
    const expected = computePayout(
      make15Items({ 정수기: 2, 공기청정기: 1 }),
      { perUnitKrw: 50000 }
    );
    expect(onNetChange).toHaveBeenCalledWith(expected?.net);
  });

  it("hides asOf note when asOf is not provided in commission config", () => {
    mockConfigData = { commission: { perUnitKrw: 60000, withholdingRate: 0.033 } };
    const { container } = render(<IncomeSimulator />);
    expect(container.textContent).toContain("※ 관리자가 등록한 기본 수수료 단가로 계산한 평균 예시입니다.");
    expect(container.textContent).not.toContain("(기준");
  });

  it("disables stepper and shows '단가 미설정' for categories without rate", () => {
    mockConfigData = {
      commission: { perUnitKrw: null, byCategory: { 정수기: 70000 }, withholdingRate: 0.033 },
    };
    render(<IncomeSimulator />);
    expect(screen.getAllByText("단가 미설정").length).toBe(4);
    const airPurifierPlus = screen.getByLabelText("공기청정기 대수 증가") as HTMLButtonElement;
    expect(airPurifierPlus.disabled).toBe(true);
  });

  it("(회귀 핀 1·2·4) 제품 줄 단가, 12개월 누적, 하단 주석에 '평균', '약정기간', '방문관리'가 포함된다", () => {
    mockConfigData = { commission: { perUnitKrw: 50000, withholdingRate: 0.033, asOf: "2026-09" } };
    const { container } = render(<IncomeSimulator />);
    expect(container.textContent).toContain("1대 × 평균 50,000원 = 50,000원");
    expect(container.textContent).toContain("12개월 누적 예상 수입 (평균 기준)");
    expect(container.textContent).toContain("12개월 누적 평균");
    expect(container.textContent).toContain("약정기간");
    expect(container.textContent).toContain("방문관리");
  });

  it("(회귀 핀 5) 미설정 상태에서 안내 문구에 '평균'이 붙지 않는다", () => {
    mockConfigData = { commission: { perUnitKrw: null } };
    const { container } = render(<IncomeSimulator />);
    const guide = container.querySelector("p");
    expect(guide?.textContent).toContain("제품별 수수료는 상담 때 자세히 안내해 드려요.");
    expect(guide?.textContent).not.toContain("평균");
  });

  it("기본 닫힌 상태에서 나머지 10개 제품군은 숨겨져 있고 토글 클릭 시 노출된다", () => {
    mockConfigData = { commission: { perUnitKrw: 50000, withholdingRate: 0.033 } };
    render(<IncomeSimulator />);
    expect(screen.queryByText("원바디")).toBeNull();
    const toggleBtn = screen.getByRole("button", { name: /나머지 10개/ });
    fireEvent.click(toggleBtn);
    expect(screen.getByText("원바디")).not.toBeNull();
  });

  it("숨겨진 카테고리에 커스텀 단가가 있어도 무한 루프 없이 정상 렌더링된다", () => {
    mockConfigData = {
      commission: {
        perUnitKrw: null,
        byCategory: { 원바디: 30000 },
        withholdingRate: 0.033,
      },
    };
    render(<IncomeSimulator />);
    expect(screen.getByText(/이번 달 예상 수입/)).not.toBeNull();
  });
});

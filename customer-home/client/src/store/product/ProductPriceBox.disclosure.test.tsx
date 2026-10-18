// @vitest-environment jsdom
import React from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ProductPriceBox } from "./ProductPriceBox";

afterEach(() => {
  cleanup();
  document.body.innerHTML = "";
});

describe("ProductPriceBox.disclosure", () => {
  it("careType 'self' 를 넘기면 '자가관리'로 고지된다", () => {
    const quote = { monthlyFee: 29900, term: 60 };
    render(<ProductPriceBox quote={quote} careType="self" />);

    expect(screen.getByText(/자가관리 기준/)).toBeTruthy();
    expect(screen.queryByText(/방문관리 기준/)).toBeNull();
  });

  it("document에 방문관리 활성 버튼이 있어도 careType prop('self')을 우선하여 '자가관리'로 고지된다", () => {
    const dummyBtn = document.createElement("button");
    dummyBtn.className = "bg-primary text-white";
    dummyBtn.textContent = "방문관리";
    document.body.appendChild(dummyBtn);

    const quote = { monthlyFee: 29900, term: 60 };
    render(<ProductPriceBox quote={quote} careType="self" />);

    expect(screen.getByText(/자가관리 기준/)).toBeTruthy();
    expect(screen.queryByText(/방문관리 기준/)).toBeNull();
  });

  it("asOf prop을 넘기면 가격 기준일이 올바르게 표시된다", () => {
    const quote = { monthlyFee: 29900, term: 60 };
    render(<ProductPriceBox quote={quote} careType="self" asOf="2026.10.19" />);

    expect(screen.getByText(/2026\.10\.19 기준/)).toBeTruthy();
  });

  it("등록비가 있는 경우 고지 줄 총 렌탈료는 월 요금 합(등록비 제외)이고 '등록비 별도' 문구가 붙으며, 박스 총 요금은 등록비 포함 금액이 유지된다", () => {
    const quote = {
      monthlyFee: 54400,
      term: 60,
      registrationFee: 100000,
      totalPayable: 3364000,
    };
    render(<ProductPriceBox quote={quote} careType="visit" />);

    expect(screen.getByText(/총 3,264,000원 · 등록비 100,000원 별도/)).toBeTruthy();
    expect(screen.getByText(/3,364,000원/)).toBeTruthy();
  });

  it("등록비가 0 또는 없는 경우 고지 줄에 '등록비 별도' 조각이 없다", () => {
    const quote = {
      monthlyFee: 54400,
      term: 60,
      registrationFee: 0,
      totalPayable: 3264000,
    };
    render(<ProductPriceBox quote={quote} careType="visit" />);

    expect(screen.getByText(/총 3,264,000원/)).toBeTruthy();
    expect(screen.queryByText(/등록비/)).toBeNull();
    expect(screen.getAllByText(/3,264,000원/)).toHaveLength(2);
  });
});

import { describe, expect, it } from "vitest";
import { validateQuoteImageData, QuoteImageData } from "./quoteImage";

describe("M19: 견적서 이미지 데이터 검증 (quoteImage.test.ts)", () => {
  it("1. 필수 항목 누락 시 거부: 고객명이 없으면 실패한다", () => {
    const invalidData: Partial<QuoteImageData> = {
      productName: "아이콘 정수기",
      monthlyFee: 33900,
      afterCardMonthly: 18900,
      term: 60,
      careType: "visit",
    };
    const res = validateQuoteImageData(invalidData);
    expect(res.valid).toBe(false);
    expect(res.errors).toContain("고객명이 누락되었습니다.");
  });

  it("2. 필수 항목 누락 시 거부: 월 렌탈료가 0 이하이면 실패한다", () => {
    const invalidData: Partial<QuoteImageData> = {
      customerName: "홍길동",
      productName: "아이콘 정수기",
      monthlyFee: 0,
      afterCardMonthly: 0,
      term: 60,
      careType: "visit",
    };
    const res = validateQuoteImageData(invalidData);
    expect(res.valid).toBe(false);
    expect(res.errors).toContain("월 렌탈료는 0보다 커야 합니다.");
  });

  it("3. 필수 항목 누락 시 거부: 약정 기간 또는 관리방식이 없으면 실패한다", () => {
    const invalidData: Partial<QuoteImageData> = {
      customerName: "홍길동",
      productName: "아이콘 정수기",
      monthlyFee: 33900,
      afterCardMonthly: 18900,
      term: 0,
      careType: "",
    };
    const res = validateQuoteImageData(invalidData);
    expect(res.valid).toBe(false);
    expect(res.errors.length).toBeGreaterThanOrEqual(2);
  });

  it("4. 모든 필수 항목 구비 시 검증을 통과한다", () => {
    const validData: QuoteImageData = {
      customerName: "홍길동",
      productName: "아이콘 정수기",
      monthlyFee: 33900,
      afterCardMonthly: 18900,
      term: 60,
      careType: "visit",
      branchName: "강남 지점",
      agentName: "김상담",
      logoUrl: "https://coway.com/logo.png",
    };
    const res = validateQuoteImageData(validData);
    expect(res.valid).toBe(true);
    expect(res.errors).toHaveLength(0);
  });
});

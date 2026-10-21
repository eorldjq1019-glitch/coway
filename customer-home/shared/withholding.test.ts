/**
 * [COWAY] computeWithholding 단위 테스트
 * 세법 기준: 소득세 3%(10원 미만 절사, 1,000원 미만 소액부징수), 지방소득세 소득세의 10%(10원 미만 절사)
 */
import { describe, it, expect } from "vitest";
import { computeWithholding } from "./withholding";

describe("computeWithholding", () => {
  it("gross=1000000: 소득세 30,000, 지방소득세 3,000, 실지급 967,000", () => {
    const result = computeWithholding(1000000);
    expect(result.incomeTax).toBe(30000);
    expect(result.localTax).toBe(3000);
    expect(result.total).toBe(33000);
    expect(result.net).toBe(967000);
  });

  it("gross=215555: 소득세 6,460, 지방소득세 640, 실지급 208,455", () => {
    const result = computeWithholding(215555);
    expect(result.incomeTax).toBe(6460);
    expect(result.localTax).toBe(640);
    expect(result.total).toBe(7100);
    expect(result.net).toBe(208455);
  });

  it("gross=33000: 소득세 990원 -> 소액부징수로 0원, 지방소득세 0원, 실지급 33,000", () => {
    const result = computeWithholding(33000);
    expect(result.incomeTax).toBe(0);
    expect(result.localTax).toBe(0);
    expect(result.total).toBe(0);
    expect(result.net).toBe(33000);
  });

  it("gross=33340: 소득세 1,000, 지방소득세 100, 실지급 32,240", () => {
    const result = computeWithholding(33340);
    expect(result.incomeTax).toBe(1000);
    expect(result.localTax).toBe(100);
    expect(result.total).toBe(1100);
    expect(result.net).toBe(32240);
  });

  it("gross=0: 세금 0원, 실지급 0원", () => {
    const result = computeWithholding(0);
    expect(result.incomeTax).toBe(0);
    expect(result.localTax).toBe(0);
    expect(result.total).toBe(0);
    expect(result.net).toBe(0);
  });

  it("gross < 0 (음수): 세금 0원, net = gross", () => {
    const result = computeWithholding(-50000);
    expect(result.incomeTax).toBe(0);
    expect(result.localTax).toBe(0);
    expect(result.total).toBe(0);
    expect(result.net).toBe(-50000);
  });
});

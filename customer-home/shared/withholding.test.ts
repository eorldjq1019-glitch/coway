/**
 * [COWAY] computeWithholding 단위 테스트
 * gross 999, 1000, 33333, 1000000 네 케이스를 숫자 리터럴로 고정.
 * 정본: floor(g*0.03) + floor(g*0.003)
 */
import { describe, it, expect } from "vitest";
import { computeWithholding } from "./withholding";

describe("computeWithholding", () => {
  it("gross=999: incomeTax=29, localTax=2, total=31 (not 32 from floor(999*0.033))", () => {
    // floor(999*0.03)=29, floor(999*0.003)=2 → total=31
    // floor(999*0.033)=32 — old method differs by 1
    const result = computeWithholding(999);
    expect(result.incomeTax).toBe(29);
    expect(result.localTax).toBe(2);
    expect(result.total).toBe(31);
  });

  it("gross=1000: incomeTax=30, localTax=3, total=33", () => {
    // floor(1000*0.03)=30, floor(1000*0.003)=3 → total=33
    const result = computeWithholding(1000);
    expect(result.incomeTax).toBe(30);
    expect(result.localTax).toBe(3);
    expect(result.total).toBe(33);
  });

  it("gross=33333: incomeTax=999, localTax=99, total=1098", () => {
    // floor(33333*0.03)=999, floor(33333*0.003)=99 → total=1098
    // floor(33333*0.033)=1099 — old method differs by 1
    const result = computeWithholding(33333);
    expect(result.incomeTax).toBe(999);
    expect(result.localTax).toBe(99);
    expect(result.total).toBe(1098);
  });

  it("gross=1000000: incomeTax=30000, localTax=3000, total=33000 (same as old 0.033)", () => {
    // floor(1000000*0.03)=30000, floor(1000000*0.003)=3000 → total=33000
    // floor(1000000*0.033)=33000 — same result at round numbers
    const result = computeWithholding(1000000);
    expect(result.incomeTax).toBe(30000);
    expect(result.localTax).toBe(3000);
    expect(result.total).toBe(33000);
  });
});

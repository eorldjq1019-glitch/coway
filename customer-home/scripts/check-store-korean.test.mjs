import { scanFileKoreanViolations } from "./check-store-korean.mjs";

if (process.env.VITEST) {
  const { describe, it, expect } = await import("vitest");
  describe("check-store-korean self-test (vitest)", () => {
    it("깨끗한 파일은 PASS", () => {
      const cleanCode = `
import React from "react";
import { STORE_TEXT } from "./storeTexts";
export function TestComponent() {
  return (
    <div>
      <span>{STORE_TEXT.brandName}</span>
    </div>
  );
}
`;
      const violations = scanFileKoreanViolations("test.tsx", cleanCode);
      expect(violations).toEqual([]);
    });

    it("한글 JSX 텍스트 또는 문자열 리터럴이 있으면 FAIL", () => {
      const badCode = `
import React from "react";
export function BadComponent() {
  return (
    <div>
      <span>직접 한글 텍스트</span>
      <button title="한글타이틀">Click</button>
    </div>
  );
}
`;
      const violations = scanFileKoreanViolations("bad.tsx", badCode);
      expect(violations.length).toBe(2);
      expect(violations[0].line).toBe(6);
      expect(violations[1].line).toBe(7);
    });
  });
} else {
  const { test } = await import("node:test");
  const assert = (await import("node:assert")).default;

  test("check-store-korean self-test: 깨끗한 파일은 PASS", () => {
    const cleanCode = `
import React from "react";
import { STORE_TEXT } from "./storeTexts";
export function TestComponent() {
  return (
    <div>
      <span>{STORE_TEXT.brandName}</span>
    </div>
  );
}
`;
    const violations = scanFileKoreanViolations("test.tsx", cleanCode);
    assert.strictEqual(violations.length, 0);
  });

  test("check-store-korean self-test: 한글 JSX 텍스트 또는 문자열 리터럴이 있으면 FAIL", () => {
    const badCode = `
import React from "react";
export function BadComponent() {
  return (
    <div>
      <span>직접 한글 텍스트</span>
      <button title="한글타이틀">Click</button>
    </div>
  );
}
`;
    const violations = scanFileKoreanViolations("bad.tsx", badCode);
    assert.strictEqual(violations.length, 2);
    assert.strictEqual(violations[0].line, 6);
    assert.strictEqual(violations[1].line, 7);
  });
}

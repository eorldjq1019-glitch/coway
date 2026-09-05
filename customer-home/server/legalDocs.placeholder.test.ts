import { describe, it, expect } from "vitest";
import { hasLegalDocPlaceholders } from "./db/legalDocs.js";

describe("M50: Legal Docs Placeholders Guard (legalDocs.placeholder.test.ts)", () => {
  it("자리표시자 {{...}} 패턴이 포함되어 있으면 true를 반환한다", () => {
    const textWithPlaceholder = "보호책임자: {{PRIVACY_OFFICER_NAME}} / 연락처: {{PRIVACY_OFFICER_CONTACT}}";
    expect(hasLegalDocPlaceholders(textWithPlaceholder)).toBe(true);
  });

  it("모든 자리표시자가 실제 정보로 치환되면 false를 반환한다", () => {
    const filledText = "보호책임자: 홍길동 / 연락처: 010-1234-5678 / 코웨이(주) 제공";
    expect(hasLegalDocPlaceholders(filledText)).toBe(false);
  });
});

import { describe, it, expect } from "vitest";
import fieldsJson from "./landingTextFields.json";
import {
  LANDING_TEXT_FIELDS,
  LANDING_TEXT_DEFAULTS,
  sanitizeLandingTexts,
} from "./landingTexts";

describe("landingTexts catalog & sanitize", () => {
  it("카탈로그 무결성 검증", () => {
    expect(Array.isArray(LANDING_TEXT_FIELDS)).toBe(true);
    expect(LANDING_TEXT_FIELDS.length).toBeGreaterThanOrEqual(40);

    const keys = new Set<string>();
    const keyRegex = /^[a-z0-9]+(\.[a-z0-9]+)+$/;

    for (const item of LANDING_TEXT_FIELDS) {
      expect(keys.has(item.key)).toBe(false);
      keys.add(item.key);

      expect(keyRegex.test(item.key)).toBe(true);
      expect(typeof item.section).toBe("string");
      expect(item.section.trim().length).toBeGreaterThan(0);
      expect(typeof item.label).toBe("string");
      expect(item.label.trim().length).toBeGreaterThan(0);
      expect(typeof item.default).toBe("string");
      expect(item.default.trim().length).toBeGreaterThan(0);
      expect(typeof item.max).toBe("number");
      expect(item.max).toBeGreaterThanOrEqual(20);
      expect(item.max).toBeLessThanOrEqual(200);
      expect(item.default.length).toBeLessThanOrEqual(item.max);
    }
  });

  it("LANDING_TEXT_DEFAULTS 가 카탈로그 기본값과 일치한다", () => {
    for (const item of LANDING_TEXT_FIELDS) {
      expect(LANDING_TEXT_DEFAULTS[item.key]).toBe(item.default);
    }
  });

  it("sanitizeLandingTexts: 카탈로그 밖 키 제거, 비문자열 제거, trim, 빈문자열 제거, max 초과 키 무시", () => {
    const firstKey = LANDING_TEXT_FIELDS[0].key;
    const firstMax = LANDING_TEXT_FIELDS[0].max;

    const raw = {
      [firstKey]: "  유효한 값  ",
      "unknown.key": "바깥 키",
      "number.val": 12345,
      "obj.val": { a: 1 },
      "empty.val": "   ",
    };

    const sanitized = sanitizeLandingTexts(raw);
    expect(sanitized).toEqual({
      [firstKey]: "유효한 값",
    });

    // max 초과 키는 잘라내지 않고 키 자체를 버림
    const tooLong = "A".repeat(firstMax + 1);
    const sanitizedOverMax = sanitizeLandingTexts({ [firstKey]: tooLong });
    expect(sanitizedOverMax[firstKey]).toBeUndefined();
  });

  it("sanitizeLandingTexts: JSON 문자열 파싱 및 깨진 JSON 처리", () => {
    const firstKey = LANDING_TEXT_FIELDS[0].key;
    const jsonStr = JSON.stringify({ [firstKey]: "문자열 JSON" });
    expect(sanitizeLandingTexts(jsonStr)).toEqual({ [firstKey]: "문자열 JSON" });

    expect(sanitizeLandingTexts("broken json { [")).toEqual({});
    expect(sanitizeLandingTexts(null)).toEqual({});
    expect(sanitizeLandingTexts(undefined)).toEqual({});
    expect(sanitizeLandingTexts(123)).toEqual({});
  });
});

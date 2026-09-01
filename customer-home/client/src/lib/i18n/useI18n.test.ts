import { describe, it, expect } from "vitest";
import { interpolate, createTranslateFn, detectLanguageFromPath } from "./useI18n";
import ko from "@/locales/ko.json";
import en from "@/locales/en.json";
import ms from "@/locales/ms.json";
import vi from "@/locales/vi.json";

describe("i18n dictionary & interpolation test", () => {
  it("returns translation for existing key in target language", () => {
    expect(en["showroom.homeTour"]).toBe("3D Home Tour Showroom");
    expect(ko["showroom.homeTour"]).toBe("3D 홈투어 쇼룸");
  });

  it("falls back to KO value when key is missing in target language dictionary object", () => {
    const currentDict: Record<string, string> = { ...ms };
    delete currentDict["showroom.selectHousing"];

    const targetVal = currentDict["showroom.selectHousing"];
    const fallbackVal = targetVal || ko["showroom.selectHousing"];

    expect(targetVal).toBeUndefined();
    expect(fallbackVal).toBe("주택 평형 선택");
  });

  it("interpolates variables correctly in template strings", () => {
    const template = "월 {fee}원~ ({count}개)";
    const result = interpolate(template, { fee: "30,000", count: 2 });
    expect(result).toBe("월 30,000원~ (2개)");
  });

  it("leaves unprovided variable placeholders intact during interpolation", () => {
    const template = "월 {fee}원~ ({count}개)";
    const result = interpolate(template, { fee: "30,000" });
    expect(result).toBe("월 30,000원~ ({count}개)");
  });

  it("falls back to key string when key is missing in both target and KO dictionaries", () => {
    const key = "nonexistent.key.name";
    const currentDict: Record<string, string> = {};
    const koDict: Record<string, string> = {};
    const val = currentDict[key] || koDict[key] || key;
    expect(val).toBe("nonexistent.key.name");
  });
});

describe("i18n fallback order & dynamic key defaultValue test", () => {
  it("1. returns target language value when key exists in current language (ignores defaultValue)", () => {
    const t = createTranslateFn("en");
    const result = t("showroom.homeTour", { defaultValue: "Default Showroom" });
    expect(result).toBe("3D Home Tour Showroom");
  });

  it("2. returns KO value when key is missing in current language but present in KO (ignores defaultValue)", () => {
    const t = createTranslateFn("en", {
      en: {},
      ko: { "showroom.missingKey": "한국어 쇼룸" },
    });
    const result = t("showroom.missingKey", { defaultValue: "Default Showroom" });
    expect(result).toBe("한국어 쇼룸");
  });

  it("3. returns defaultValue when key is missing in both current language and KO", () => {
    const t = createTranslateFn("en", {
      en: {},
      ko: {},
    });
    const result = t("product.abc123.name", { defaultValue: "Dynamic Product Name" });
    expect(result).toBe("Dynamic Product Name");
  });

  it("4. returns key string when key is missing in both current language and KO and no defaultValue provided", () => {
    const t = createTranslateFn("en", {
      en: {},
      ko: {},
    });
    const result = t("product.abc123.name");
    expect(result).toBe("product.abc123.name");
  });

  it("5. does not pollute interpolate vars with defaultValue ({defaultValue} non-leakage check)", () => {
    const t = createTranslateFn("ko", {
      ko: { "test.monthlyFee": "월 {fee}원" },
    });
    const result = t("test.monthlyFee", { fee: 100, defaultValue: "XX" });
    expect(result).toBe("월 100원");
    expect(result).not.toContain("XX");
  });
});

describe("detectLanguageFromPath test", () => {
  it("detects ms for /ms path and t() returns Malay value", () => {
    const lang = detectLanguageFromPath("/ms");
    expect(lang).toBe("ms");
    const t = createTranslateFn(lang);
    expect(t("showroom.homeTour")).toBe(ms["showroom.homeTour"]);
  });

  it("detects vi for /vi path and t() returns Vietnamese value", () => {
    const lang = detectLanguageFromPath("/vi");
    expect(lang).toBe("vi");
    const t = createTranslateFn(lang);
    expect(t("showroom.homeTour")).toBe(vi["showroom.homeTour"]);
  });

  it("detects ko for / path", () => {
    expect(detectLanguageFromPath("/")).toBe("ko");
  });

  it("detects ms for subpaths like /ms/r/abc", () => {
    expect(detectLanguageFromPath("/ms/r/abc")).toBe("ms");
  });
});




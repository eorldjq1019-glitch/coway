import { describe, it, expect } from "vitest";
import {
  DEVELOPER_SECTIONS,
  DEVELOPER_SECTION_META,
  isDeveloperSection,
  resolveDeveloperSection,
} from "./developerSections";
import { adminPath } from "./adminPath";

describe("developerSections — Pure Section Resolver & Metadata", () => {
  it("정확히 6개의 개발자 섹션(home, integrations, seo, safety, features, monitoring)이 정의되어야 한다", () => {
    expect(DEVELOPER_SECTIONS).toEqual([
      "home",
      "integrations",
      "seo",
      "safety",
      "features",
      "monitoring",
    ]);
  });

  it("resolveDeveloperSection: 유효한 6개 섹션은 그대로 반환된다", () => {
    for (const section of DEVELOPER_SECTIONS) {
      expect(resolveDeveloperSection(section)).toBe(section);
    }
  });

  it("resolveDeveloperSection: 알 수 없는 값, null, undefined, 빈 문자열은 모두 'home'으로 폴백된다", () => {
    expect(resolveDeveloperSection("unknown")).toBe("home");
    expect(resolveDeveloperSection("console")).toBe("home");
    expect(resolveDeveloperSection("")).toBe("home");
    expect(resolveDeveloperSection(null)).toBe("home");
    expect(resolveDeveloperSection(undefined)).toBe("home");
  });

  it("isDeveloperSection: 6개 섹션에 대해서만 true를 반환한다", () => {
    for (const section of DEVELOPER_SECTIONS) {
      expect(isDeveloperSection(section)).toBe(true);
    }
    expect(isDeveloperSection("unknown")).toBe(false);
    expect(isDeveloperSection(123)).toBe(false);
    expect(isDeveloperSection(null)).toBe(false);
  });

  it("DEVELOPER_SECTION_META: 6개 섹션의 href가 각각 /developer/:section 패턴에 맞아야 한다", () => {
    for (const section of DEVELOPER_SECTIONS) {
      const meta = DEVELOPER_SECTION_META[section];
      expect(meta).toBeDefined();
      expect(meta.id).toBe(section);
      expect(meta.href).toBe(adminPath(`/developer/${section}`));
      expect(meta.title.length).toBeGreaterThan(0);
      expect(meta.description.length).toBeGreaterThan(0);
    }
  });
});

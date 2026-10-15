import { describe, it, expect } from "vitest";
import { resolveAdminTheme, nextAdminTheme } from "./adminTheme.logic";

describe("adminTheme.logic", () => {
  describe("resolveAdminTheme", () => {
    it("resolves green to dark", () => {
      expect(resolveAdminTheme("green")).toBe("dark");
    });

    it("resolves dark to dark", () => {
      expect(resolveAdminTheme("dark")).toBe("dark");
    });

    it("resolves light to light", () => {
      expect(resolveAdminTheme("light")).toBe("light");
    });

    it("resolves null to light", () => {
      expect(resolveAdminTheme(null)).toBe("light");
    });

    it("resolves unknown / invalid values to light", () => {
      expect(resolveAdminTheme("blue")).toBe("light");
      expect(resolveAdminTheme("")).toBe("light");
      expect(resolveAdminTheme("undefined")).toBe("light");
    });
  });

  describe("nextAdminTheme", () => {
    it("toggles between light and dark back and forth", () => {
      const start = "light";
      const next = nextAdminTheme(start);
      expect(next).toBe("dark");
      const roundTrip = nextAdminTheme(next);
      expect(roundTrip).toBe("light");
    });
  });
});

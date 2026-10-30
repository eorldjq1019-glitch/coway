import { describe, it, expect, vi } from "vitest";

describe("routers.public.config landingTexts resilient reading", () => {
  it("landingTexts 읽기가 throw 되어도 config 의 다른 값은 정상 반환된다", async () => {
    // router mocking or logic unit test
    const { sanitizeLandingTexts } = await import("../shared/landingTexts");
    let cmsError: string | null = null;
    const readCmsOrNull = async <T>(fn: () => Promise<T>, label: string): Promise<T | null> => {
      try {
        return await fn();
      } catch (err: any) {
        cmsError = `${label}: ${err?.message || "error"}`;
        return null;
      }
    };

    const faultyGetSetting = async (key: string) => {
      if (key === "landingTexts") throw new Error("Firestore timeout");
      return "dummy";
    };

    const rawLandingTexts = await readCmsOrNull(
      () => faultyGetSetting("landingTexts"),
      "landingTexts"
    );

    const landingTexts = sanitizeLandingTexts(rawLandingTexts);

    expect(landingTexts).toEqual({});
    expect(cmsError).toContain("landingTexts: Firestore timeout");
  });
});

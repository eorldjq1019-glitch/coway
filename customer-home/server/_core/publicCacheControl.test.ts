import { describe, it, expect } from "vitest";
import { publicCacheControl } from "./publicCacheControl.js";

describe("publicCacheControl", () => {
  it("products.published query returns 5s cache", () => {
    const header = publicCacheControl(["products.published"], "query", 0);
    expect(header).toBe("public, s-maxage=5, stale-while-revalidate=10");
  });

  it("featureFlags.publicFlags query returns 10s cache", () => {
    const header = publicCacheControl(["featureFlags.publicFlags"], "query", 0);
    expect(header).toBe("public, s-maxage=10, stale-while-revalidate=20");
  });

  it("other public query returns 60s cache", () => {
    const header = publicCacheControl(["systemConfigs.public"], "query", 0);
    expect(header).toBe("public, s-maxage=60, stale-while-revalidate=300");
  });

  it("returns no-store for mutations, errors, or non-public paths", () => {
    expect(publicCacheControl(["products.published"], "mutation", 0)).toBe("no-store");
    expect(publicCacheControl(["products.published"], "query", 1)).toBe("no-store");
    expect(publicCacheControl(["private.admin"], "query", 0)).toBe("no-store");
    expect(publicCacheControl([], "query", 0)).toBe("no-store");
    expect(publicCacheControl(undefined, "query", 0)).toBe("no-store");
  });
});

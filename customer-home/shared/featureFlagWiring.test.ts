import { describe, expect, it } from "vitest";
import { FLAG_WIRING_LABEL, flagWiringOf } from "./featureFlagWiring";

describe("featureFlagWiring", () => {
  it("분류", () => {
    expect(flagWiringOf("showroom_3d")).toBe("none");
    expect(flagWiringOf("excel_data_export")).toBe("server");
    expect(flagWiringOf("ai_callcenter")).toBe("menu");
    expect(flagWiringOf("unknown_key")).toBe("none");
  });
  it("라벨 3종", () => {
    for (const k of ["server", "menu", "none"] as const) expect(FLAG_WIRING_LABEL[k].length).toBeGreaterThan(0);
  });
});

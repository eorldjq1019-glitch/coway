import { describe, it, expect } from "vitest";
import { getApplianceShape } from "./applianceShape";

describe("applianceShape", () => {
  it("wide appliances", () => {
    expect(getApplianceShape("induction")).toBe("wide");
    expect(getApplianceShape("mattress")).toBe("wide");
    expect(getApplianceShape("bed-frame")).toBe("wide");
    expect(getApplianceShape("massage-bed")).toBe("wide");
    expect(getApplianceShape("onebody")).toBe("wide");
  });

  it("tall appliances", () => {
    expect(getApplianceShape("purifier")).toBe("tall");
    expect(getApplianceShape("air")).toBe("tall");
    expect(getApplianceShape("softener")).toBe("tall");
    expect(getApplianceShape("style")).toBe("tall");
    expect(getApplianceShape("bidet")).toBe("tall");
  });

  it("fallback for unknown", () => {
    expect(getApplianceShape("unknown-appliance")).toBe("tall");
  });
});

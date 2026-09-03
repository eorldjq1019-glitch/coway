import { describe, it, expect } from "vitest";
import { getRealScene } from "../components/home/1an/realsceneTypes";

describe("getRealScene fallback and routing tests", () => {
  it("should return scene_studio_* when studio and valid appliance is provided", () => {
    const scene = getRealScene("studio", "purifier");
    expect(scene).toBeDefined();
    expect(scene.image).toBe("/assets/scene_studio_purifier.jpg");
  });

  it("should fallback to scene_center_* (apt84) when studio has missing appliance image", () => {
    const scene = getRealScene("studio", "nonexistent_appliance");
    expect(scene).toBeDefined();
    expect(scene.image).toContain("scene_center_");
    expect(scene.image).toBe("/assets/scene_center_purifier.jpg");
  });

  it("should fallback to apt84 when unknown housing type is provided", () => {
    const scene = getRealScene("unknown_housing", "air");
    expect(scene).toBeDefined();
    expect(scene.image).toBe("/assets/scene_center_air.jpg");
  });

  it("should fallback to apt84 purifier when unknown appliance id is provided", () => {
    const scene = getRealScene("apt84", "unknown_appliance_id");
    expect(scene).toBeDefined();
    expect(scene.image).toBe("/assets/scene_center_purifier.jpg");
  });

  it("should never return empty string or undefined under any inputs", () => {
    const inputs = [
      [undefined, undefined],
      ["", ""],
      ["studio", ""],
      ["invalid", "invalid"],
      ["tworoom", "bidet"],
    ];

    for (const [housing, appliance] of inputs) {
      const res = getRealScene(housing, appliance);
      expect(res).toBeDefined();
      expect(typeof res.image).toBe("string");
      expect(res.image.length).toBeGreaterThan(0);
    }
  });
});

import { describe, expect, it } from "vitest";
import { getSpatialDirectionForKey, getSpatialDirections, getSpatialTarget, isTourShortcut } from "./spatialNavigation";

describe("spatial room navigation", () => {
  it("connects the living room to the adjacent bedroom, bathroom, and kitchen", () => {
    expect(getSpatialTarget("living", "left")).toBe("bedroom");
    expect(getSpatialTarget("living", "right")).toBe("bathroom");
    expect(getSpatialTarget("living", "down")).toBe("kitchen");
  });

  it("maps keyboard arrow keys to spatial directions", () => {
    expect(getSpatialDirectionForKey("ArrowLeft")).toBe("left");
    expect(getSpatialDirectionForKey("ArrowUp")).toBe("up");
    expect(getSpatialDirectionForKey("Enter")).toBeUndefined();
  });

  it("recognizes Home and Escape as global tour shortcuts", () => {
    expect(isTourShortcut("Home")).toBe(true);
    expect(isTourShortcut("Escape")).toBe(true);
    expect(isTourShortcut("Enter")).toBe(false);
  });

  it("does not expose invalid direction controls at room edges", () => {
    expect(getSpatialTarget("exterior", "left")).toBeUndefined();
    expect(getSpatialTarget("bedroom", "left")).toBeUndefined();
    expect(getSpatialDirections("kitchen")).toEqual(["left", "up"]);
  });
});

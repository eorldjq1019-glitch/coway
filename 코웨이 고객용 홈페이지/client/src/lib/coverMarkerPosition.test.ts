import { describe, expect, it } from "vitest";
import { getCoverFrame } from "./coverMarkerPosition";

describe("getCoverFrame", () => {
  it("keeps the full image height and crops the horizontal edges for a portrait viewport", () => {
    expect(getCoverFrame(2000, 1000, 600, 1200)).toEqual({ left: -900, top: 0, width: 2400, height: 1200 });
  });

  it("keeps the full image width and crops the vertical edges for a wide viewport", () => {
    expect(getCoverFrame(1000, 2000, 1600, 600)).toEqual({ left: 0, top: -1300, width: 1600, height: 3200 });
  });

  it("uses the container bounds while image dimensions are unavailable", () => {
    expect(getCoverFrame(0, 0, 800, 500)).toEqual({ left: 0, top: 0, width: 800, height: 500 });
  });
});

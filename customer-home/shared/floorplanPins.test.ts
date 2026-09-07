import { describe, it, expect } from "vitest";
import { FLOORPLAN_PINS, getPinIndexMap, APPLIANCE_LINEUP } from "./floorplanPins";

describe("shared/floorplanPins (HOTFIX20-A: 핀 순서 생활동선 규격)", () => {
  it("apt84 핀 목록이 생활 동선 순(정수기1·공기2·비데3·매트리스4·인덕션5·연수기6·의류청정7·안마8)으로 정의된다", () => {
    const pins = FLOORPLAN_PINS.apt84;
    expect(pins).toHaveLength(8);
    expect(pins.map((p) => p.id)).toEqual([
      "purifier",
      "air",
      "bidet",
      "mattress",
      "induction",
      "softener",
      "style",
      "massage",
    ]);
  });

  it("studio 핀 목록은 의류청정기를 제외한 동일한 상대 순서를 유지한다", () => {
    const pins = FLOORPLAN_PINS.studio;
    expect(pins).toHaveLength(7);
    expect(pins.map((p) => p.id)).toEqual([
      "purifier",
      "air",
      "bidet",
      "mattress",
      "induction",
      "softener",
      "massage",
    ]);
  });

  it("tworoom 핀 목록도 생활 동선 8개 순서를 유지한다", () => {
    const pins = FLOORPLAN_PINS.tworoom;
    expect(pins).toHaveLength(8);
    expect(pins.map((p) => p.id)).toEqual([
      "purifier",
      "air",
      "bidet",
      "mattress",
      "induction",
      "softener",
      "style",
      "massage",
    ]);
  });

  it("getPinIndexMap이 주거타입별로 1부터 N까지 단조 증가 인덱스를 반환한다", () => {
    const map84 = getPinIndexMap("apt84");
    expect(map84.get("purifier")).toBe(1);
    expect(map84.get("air")).toBe(2);
    expect(map84.get("bidet")).toBe(3);
    expect(map84.get("mattress")).toBe(4);
    expect(map84.get("induction")).toBe(5);
    expect(map84.get("softener")).toBe(6);
    expect(map84.get("style")).toBe(7);
    expect(map84.get("massage")).toBe(8);

    const map84a = getPinIndexMap("84a");
    expect(map84a.get("purifier")).toBe(1);

    const mapStudio = getPinIndexMap("studio");
    expect(mapStudio.get("purifier")).toBe(1);
    expect(mapStudio.get("softener")).toBe(6);
    expect(mapStudio.get("massage")).toBe(7);
  });

  it("좌표가 변경되지 않고 보존된다", () => {
    const purifier84 = FLOORPLAN_PINS.apt84.find((p) => p.id === "purifier");
    expect(purifier84).toEqual({ id: "purifier", name: "정수기", category: "정수기", x: 68, y: 39, room: "kitchen" });

    const mattress84 = FLOORPLAN_PINS.apt84.find((p) => p.id === "mattress");
    expect(mattress84).toEqual({ id: "mattress", name: "매트리스", category: "매트리스", x: 27, y: 50, room: "bedroom" });
  });
});

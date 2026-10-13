import { describe, expect, it } from "vitest";
import { sortByAppliedDesc } from "./leadFilterUtils";

describe("sortByAppliedDesc tests", () => {
  it("접수 10-01, 09-17, 10-05 -> 10-05, 10-01, 09-17 순 정렬", () => {
    const input = [
      { id: "1", createdAt: "2026-10-01T00:00:00Z" },
      { id: "2", createdAt: "2026-09-17T00:00:00Z" },
      { id: "3", createdAt: "2026-10-05T00:00:00Z" },
    ];
    const sorted = sortByAppliedDesc(input);
    expect(sorted.map((item) => item.id)).toEqual(["3", "1", "2"]);
  });

  it("ISO 문자열과 Date 섞여도 정상 정렬", () => {
    const input = [
      { id: "1", createdAt: "2026-09-20T00:00:00Z" },
      { id: "2", createdAt: new Date("2026-10-10T00:00:00Z") },
      { id: "3", createdAt: "2026-10-01T00:00:00Z" },
      { id: "4", createdAt: new Date("2026-09-15T00:00:00Z") },
    ];
    const sorted = sortByAppliedDesc(input);
    expect(sorted.map((item) => item.id)).toEqual(["2", "3", "1", "4"]);
  });

  it("createdAt 없는 항목은 맨 뒤로 정렬", () => {
    const input = [
      { id: "missing-1" },
      { id: "valid", createdAt: "2026-10-05T00:00:00Z" },
      { id: "missing-2", createdAt: null },
      { id: "missing-3", createdAt: undefined },
      { id: "missing-4", createdAt: "invalid-date" },
    ];
    const sorted = sortByAppliedDesc(input);
    expect(sorted[0].id).toBe("valid");
    expect(sorted.slice(1).map((item) => item.id)).toEqual([
      "missing-1",
      "missing-2",
      "missing-3",
      "missing-4",
    ]);
  });

  it("원본 배열 순서 불변", () => {
    const input = [
      { id: "1", createdAt: "2026-09-01T00:00:00Z" },
      { id: "2", createdAt: "2026-10-01T00:00:00Z" },
    ];
    const clone = [...input];
    const sorted = sortByAppliedDesc(input);
    expect(input).toEqual(clone);
    expect(sorted).not.toBe(input);
    expect(sorted.map((item) => item.id)).toEqual(["2", "1"]);
  });

  it("같은 값이면 원래 순서 유지", () => {
    const input = [
      { id: "a", createdAt: "2026-10-01T12:00:00Z" },
      { id: "b", createdAt: "2026-10-01T12:00:00Z" },
      { id: "c", createdAt: "2026-10-01T12:00:00Z" },
    ];
    const sorted = sortByAppliedDesc(input);
    expect(sorted.map((item) => item.id)).toEqual(["a", "b", "c"]);
  });
});

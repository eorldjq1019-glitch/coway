import { describe, it, expect } from "vitest";
import { resolveCareerScenarios } from "./careerScenarios";

describe("resolveCareerScenarios", () => {
  it("undefined 또는 빈 배열 입력 시 기본 3개 항목(cls: card-a, card-b, card-c)을 반환한다", () => {
    const fromUndefined = resolveCareerScenarios(undefined);
    expect(fromUndefined).toHaveLength(3);
    expect(fromUndefined.map((s) => s.cls)).toEqual(["card-a", "card-b", "card-c"]);

    const fromEmpty = resolveCareerScenarios([]);
    expect(fromEmpty).toHaveLength(3);
    expect(fromEmpty.map((s) => s.cls)).toEqual(["card-a", "card-b", "card-c"]);
  });

  it("4개 항목 입력 시 4개 반환, cls가 card-a, card-b, card-c, card-a로 순환하며 필드가 매핑된다", () => {
    const input = [
      { pretext: "pre-1", title: "title-1", story: "story-1", tag: "tag-1", imageUrl: "img-1.jpg", alt: "alt-1" },
      { pretext: "pre-2", title: "title-2", story: "story-2", tag: "tag-2", imageUrl: "img-2.jpg", alt: "alt-2" },
      { pretext: "pre-3", title: "title-3", story: "story-3", tag: "tag-3", imageUrl: "img-3.jpg", alt: "alt-3" },
      { pretext: "pre-4", title: "title-4", story: "story-4", tag: "tag-4", imageUrl: "img-4.jpg", alt: "alt-4" },
    ];

    const result = resolveCareerScenarios(input);
    expect(result).toHaveLength(4);
    expect(result.map((s) => s.cls)).toEqual(["card-a", "card-b", "card-c", "card-a"]);

    expect(result[0]).toEqual({
      cls: "card-a",
      pre: "pre-1",
      title: "title-1",
      story: "story-1",
      tag: "tag-1",
      image: "img-1.jpg",
      alt: "alt-1",
    });
  });
});

import { describe, expect, it } from "vitest";
import { pickProductImage, pickRandomProductImages } from "./randomProductImage";

describe("randomProductImage 테스트", () => {
  it("같은 시드 → 같은 결과 반환 (결정성 보장)", () => {
    const res1 = pickProductImage("purifier", { seed: "test-seed-xyz" });
    const res2 = pickProductImage("purifier", { seed: "test-seed-xyz" });

    expect(res1).not.toBeNull();
    expect(res2).not.toBeNull();
    expect(res1?.full).toBe(res2?.full);
    expect(res1?.modelCode).toBe(res2?.modelCode);
  });

  it("다른 시드 → 분포가 1개 값에 고정되지 않음 (100회 중 >= 2종)", () => {
    const keys = new Set<string>();
    for (let i = 0; i < 100; i++) {
      const res = pickProductImage("purifier", { seed: `seed-variance-${i}` });
      if (res) keys.add(res.full);
    }
    expect(keys.size).toBeGreaterThanOrEqual(2);
  });

  it("exclude 존중: 이미 화면에 표시된 키는 제외됨", () => {
    const first = pickProductImage("purifier", { seed: "test-exclude-1" });
    expect(first).not.toBeNull();

    const second = pickProductImage("purifier", {
      seed: "test-exclude-1",
      exclude: [first!.full, first!.thumb],
    });

    if (second) {
      expect(second.full).not.toBe(first!.full);
      expect(second.thumb).not.toBe(first!.thumb);
    }
  });

  it("빈 풀인 경우 null 반환", () => {
    const res = pickProductImage("non-existent-appliance-category", { seed: "test-empty" });
    expect(res).toBeNull();
  });

  it("preferColor 지정 시 해당 색상 우선 매칭", () => {
    const res = pickProductImage("purifier", {
      preferColor: "화이트",
      seed: "test-color-1",
    });
    if (res) {
      expect(res.colorName).toContain("화이트");
    }
  });

  it("pickRandomProductImages: 중복 없이 다중 이미지 추출", () => {
    const items = pickRandomProductImages("purifier", 3, { seed: "multi-test" });
    expect(items.length).toBe(3);
    const uniqueKeys = new Set(items.map((it) => it.full));
    expect(uniqueKeys.size).toBe(3);
  });
});

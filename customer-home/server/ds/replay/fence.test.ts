import { describe, it, expect } from "vitest";
import { decideFence } from "./fence.js";
import { ReplayFencedError } from "./types.js";

describe("ds.replay.fence (단위)", () => {
  it("저장 없음(null/undefined): update gen", () => {
    expect(decideFence({ stored: null, mine: 1 })).toEqual({ ok: true, update: true, gen: 1 });
    expect(decideFence({ stored: undefined, mine: 2 })).toEqual({ ok: true, update: true, gen: 2 });
  });

  it("저장 < 내 gen: update gen", () => {
    expect(decideFence({ stored: 1, mine: 2 })).toEqual({ ok: true, update: true, gen: 2 });
    expect(decideFence({ stored: 0, mine: 5 })).toEqual({ ok: true, update: true, gen: 5 });
  });

  it("저장 == 내 gen: proceed (갱신 불필요)", () => {
    expect(decideFence({ stored: 3, mine: 3 })).toEqual({ ok: true, update: false, gen: 3 });
  });

  it("저장 > 내 gen: ReplayFencedError", () => {
    expect(() => decideFence({ stored: 4, mine: 3 })).toThrow(ReplayFencedError);
  });

  it("저장 값이 음수, 소수, 문자열, NaN, 객체: fail-closed ReplayFencedError", () => {
    expect(() => decideFence({ stored: -1, mine: 2 })).toThrow(ReplayFencedError);
    expect(() => decideFence({ stored: 1.5, mine: 2 })).toThrow(ReplayFencedError);
    expect(() => decideFence({ stored: "2", mine: 2 })).toThrow(ReplayFencedError);
    expect(() => decideFence({ stored: NaN, mine: 2 })).toThrow(ReplayFencedError);
    expect(() => decideFence({ stored: {}, mine: 2 })).toThrow(ReplayFencedError);
  });

  it("내 gen 이 0, 음수, 소수, NaN: throws Error", () => {
    expect(() => decideFence({ stored: 0, mine: 0 })).toThrow();
    expect(() => decideFence({ stored: 0, mine: -1 })).toThrow();
    expect(() => decideFence({ stored: 0, mine: 2.5 })).toThrow();
    expect(() => decideFence({ stored: 0, mine: NaN })).toThrow();
  });
});

import { describe, it, expect } from "vitest";
import { decideApply, parseVersion } from "./version.js";

describe("ds.repl.version (단위)", () => {
  it("기존 없음 -> apply", () => {
    const inc = { version: { n: 1, us: 100 }, exists: true, hash: "h1" };
    expect(decideApply({ existing: null, incoming: inc })).toBe("apply");
  });

  it("같은 n·us 큼 -> apply, us 작음 -> stale", () => {
    const ex = { version: { n: 1, us: 100 }, exists: true, hash: "h1" };
    expect(decideApply({ existing: ex, incoming: { version: { n: 1, us: 200 }, exists: true, hash: "h2" } })).toBe("apply");
    expect(decideApply({ existing: ex, incoming: { version: { n: 1, us: 50 }, exists: true, hash: "h0" } })).toBe("stale");
  });

  it("n 큼+us 작음 -> apply, n 작음+us 큼 -> stale", () => {
    const ex = { version: { n: 1, us: 500 }, exists: true, hash: "h1" };
    expect(decideApply({ existing: ex, incoming: { version: { n: 2, us: 100 }, exists: true, hash: "h2" } })).toBe("apply");
    const ex2 = { version: { n: 2, us: 100 }, exists: true, hash: "h2" };
    expect(decideApply({ existing: ex2, incoming: { version: { n: 1, us: 900 }, exists: true, hash: "h1" } })).toBe("stale");
  });

  it("같은 v 같은 해시 -> duplicate, 같은 v 다른 해시 -> tie", () => {
    const ex = { version: { n: 1, us: 100 }, exists: true, hash: "h1" };
    expect(decideApply({ existing: ex, incoming: { version: { n: 1, us: 100 }, exists: true, hash: "h1" } })).toBe("duplicate");
    expect(decideApply({ existing: ex, incoming: { version: { n: 1, us: 100 }, exists: true, hash: "h2" } })).toBe("tie");
  });

  it("생존(1,500) 기준 들어온 삭제 (1,400)->stale, (1,600)->apply", () => {
    const ex = { version: { n: 1, us: 500 }, exists: true, hash: "h1" };
    expect(decideApply({ existing: ex, incoming: { version: { n: 1, us: 400 }, exists: false, hash: "" } })).toBe("stale");
    expect(decideApply({ existing: ex, incoming: { version: { n: 1, us: 600 }, exists: false, hash: "" } })).toBe("apply");
  });

  it("삭제(1,600) 기준 들어온 존재 (1,500)->stale, (1,700)->apply", () => {
    const ex = { version: { n: 1, us: 600 }, exists: false, hash: "" };
    expect(decideApply({ existing: ex, incoming: { version: { n: 1, us: 500 }, exists: true, hash: "h1" } })).toBe("stale");
    expect(decideApply({ existing: ex, incoming: { version: { n: 1, us: 700 }, exists: true, hash: "h2" } })).toBe("apply");
  });

  it("삭제끼리 큰 쪽 -> apply, 같은 v 생존 vs 삭제 -> tie", () => {
    const ex = { version: { n: 1, us: 500 }, exists: false, hash: "" };
    expect(decideApply({ existing: ex, incoming: { version: { n: 1, us: 600 }, exists: false, hash: "" } })).toBe("apply");
    expect(decideApply({ existing: ex, incoming: { version: { n: 1, us: 500 }, exists: false, hash: "" } })).toBe("duplicate");
    const exLive = { version: { n: 1, us: 500 }, exists: true, hash: "h1" };
    expect(decideApply({ existing: exLive, incoming: { version: { n: 1, us: 500 }, exists: false, hash: "" } })).toBe("tie");
  });

  it("기존 행 버전 (0,0) 이면 어떤 들어온 것이든 apply", () => {
    const ex = { version: { n: 0, us: 0 }, exists: true, hash: "init" };
    expect(decideApply({ existing: ex, incoming: { version: { n: 1, us: 10 }, exists: true, hash: "h1" } })).toBe("apply");
    expect(decideApply({ existing: ex, incoming: { version: { n: 1, us: 10 }, exists: false, hash: "" } })).toBe("apply");
  });

  it("parseVersion 변형 입력 검증", () => {
    expect(() => parseVersion({ n: -1, us: 100 })).toThrow(RangeError);
    expect(() => parseVersion({ n: 1.5, us: 100 })).toThrow(RangeError);
    expect(() => parseVersion({ n: Number.NaN, us: 100 })).toThrow(RangeError);
    expect(() => parseVersion({ n: Infinity, us: 100 })).toThrow(RangeError);
    expect(() => parseVersion({ n: "1", us: 100 })).toThrow(RangeError);

    expect(() => parseVersion({ n: 1, us: -1 })).toThrow(RangeError);
    expect(() => parseVersion({ n: 1, us: 1.5 })).toThrow(RangeError);
    expect(() => parseVersion({ n: 1, us: Number.NaN })).toThrow(RangeError);
    expect(() => parseVersion({ n: 1, us: 2 ** 53 })).toThrow(RangeError);

    const valid = parseVersion({ n: 1, us: "1700000000000000" });
    expect(valid).toEqual({ n: 1, us: 1700000000000000 });
    expect(parseVersion("(1,1700000000000000)")).toEqual({ n: 1, us: 1700000000000000 });
  });
});

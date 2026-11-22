// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NAV_OPEN_KEY, readNavOpen, writeNavOpen } from "./navOpenStore";

describe("MENUFLAG2 navOpenStore", () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.restoreAllMocks());

  it("저장한 것이 없으면 빈 객체", () => {
    expect(readNavOpen()).toEqual({});
  });

  it("묶음마다 펼침 여부를 저장하고 읽는다", () => {
    writeNavOpen("partners", true);
    writeNavOpen("today", false);
    expect(readNavOpen()).toEqual({ partners: true, today: false });
    writeNavOpen("partners", false);
    expect(readNavOpen()).toEqual({ partners: false, today: false });
  });

  it("깨진 값·배열·참거짓 아닌 값은 버린다", () => {
    localStorage.setItem(NAV_OPEN_KEY, "{broken");
    expect(readNavOpen()).toEqual({});
    localStorage.setItem(NAV_OPEN_KEY, "[true]");
    expect(readNavOpen()).toEqual({});
    localStorage.setItem(NAV_OPEN_KEY, JSON.stringify({ a: true, b: "yes", c: 1 }));
    expect(readNavOpen()).toEqual({ a: true });
  });

  it("저장소가 막혀도 오류를 내지 않는다", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error("blocked"); });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("blocked"); });
    expect(readNavOpen()).toEqual({});
    expect(() => writeNavOpen("today", true)).not.toThrow();
  });
});

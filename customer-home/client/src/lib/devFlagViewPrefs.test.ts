/** @vitest-environment jsdom */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  readCollapsedGroups,
  writeCollapsedGroups,
  readCompact,
  writeCompact,
} from "./devFlagViewPrefs";

describe("FLAGBULK1 devFlagViewPrefs", () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    Object.defineProperty(window, "localStorage", {
      configurable: true,
      value: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => { store.set(k, String(v)); },
        removeItem: (k: string) => { store.delete(k); },
        clear: () => { store.clear(); },
      },
    });
  });
  afterEach(() => vi.restoreAllMocks());

  it("collapsed groups round-trip", () => {
    writeCollapsedGroups(["SYSTEM", "PARTNERS"]);
    expect(readCollapsedGroups()).toEqual(["SYSTEM", "PARTNERS"]);
  });

  it("garbage collapsed value falls back to empty", () => {
    window.localStorage.setItem("coway.devFlags.collapsedGroups", "{not json");
    expect(readCollapsedGroups()).toEqual([]);
    window.localStorage.setItem("coway.devFlags.collapsedGroups", JSON.stringify([1, "SYSTEM"]));
    expect(readCollapsedGroups()).toEqual(["SYSTEM"]);
  });

  it("compact round-trip and default false", () => {
    expect(readCompact()).toBe(false);
    writeCompact(true);
    expect(readCompact()).toBe(true);
    writeCompact(false);
    expect(readCompact()).toBe(false);
  });

  it("storage errors never throw", () => {
    vi.spyOn(window.localStorage, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(window.localStorage, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(readCollapsedGroups()).toEqual([]);
    expect(readCompact()).toBe(false);
    expect(() => writeCollapsedGroups(["A"])).not.toThrow();
    expect(() => writeCompact(true)).not.toThrow();
  });
});

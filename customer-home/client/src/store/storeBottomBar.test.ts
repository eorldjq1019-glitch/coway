import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { STORE_TEXT } from "./storeTexts";

describe("StoreBottomBar order and content verification", () => {
  const filePath = path.resolve(__dirname, "StoreBottomBar.tsx");
  const code = fs.readFileSync(filePath, "utf8");

  it("다섯 글자 키 등장 순서가 menu -> search -> home -> consultApply -> cart", () => {
    const keys = [
      "STORE_TEXT.menu",
      "STORE_TEXT.search",
      "STORE_TEXT.home",
      "STORE_TEXT.consultApply",
      "STORE_TEXT.cart",
    ];

    let lastIdx = -1;
    for (const k of keys) {
      const idx = code.indexOf(k);
      expect(idx, `Key ${k} should exist in StoreBottomBar.tsx`).toBeGreaterThan(-1);
      expect(idx, `Key ${k} should appear after previous key`).toBeGreaterThan(lastIdx);
      lastIdx = idx;
    }
  });

  it("tel: 0회, /search 1회 이상", () => {
    const telMatches = code.match(/tel:/g);
    expect(telMatches).toBeNull();

    const searchMatches = code.match(/\/search/g);
    expect(searchMatches).not.toBeNull();
    expect(searchMatches!.length).toBeGreaterThanOrEqual(1);
  });
});

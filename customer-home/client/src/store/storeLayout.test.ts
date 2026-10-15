import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { showGeneralBottomBar } from "./StoreLayout";

describe("storeLayout (ST5C)", () => {
  it("showGeneralBottomBar: /product/ 경로는 false, 그 외 경로는 true 반환", () => {
    expect(showGeneralBottomBar("/product/abc")).toBe(false);
    expect(showGeneralBottomBar("/product/")).toBe(false);
    expect(showGeneralBottomBar("/")).toBe(true);
    expect(showGeneralBottomBar("/c/water")).toBe(true);
    expect(showGeneralBottomBar("/m/X1")).toBe(true);
    expect(showGeneralBottomBar("/benefits")).toBe(true);
    expect(showGeneralBottomBar("/reviews")).toBe(true);
    expect(showGeneralBottomBar("/search?q=a")).toBe(true);
  });

  it("StoreLayout.tsx 원문에 empty:hidden 과 aria-label=\"Referral Banner\" 가 같은 aside 에 있어야 함", () => {
    const layoutPath = path.resolve(__dirname, "StoreLayout.tsx");
    const content = fs.readFileSync(layoutPath, "utf8");
    const asideMatch = content.match(/<aside[\s\S]*?\/>/);
    expect(asideMatch).toBeTruthy();
    const asideTag = asideMatch![0];
    expect(asideTag.includes("empty:hidden")).toBe(true);
    expect(asideTag.includes('aria-label="Referral Banner"')).toBe(true);
  });

  it("<StoreBottomBar /> 가 showGeneralBottomBar(location) && 조건 안에만 있어야 함", () => {
    const layoutPath = path.resolve(__dirname, "StoreLayout.tsx");
    const content = fs.readFileSync(layoutPath, "utf8");
    expect(content.includes("{showGeneralBottomBar(location) && <StoreBottomBar />}")).toBe(true);

    const withoutConditional = content.replace(
      "{showGeneralBottomBar(location) && <StoreBottomBar />}",
      ""
    );
    expect(withoutConditional.includes("<StoreBottomBar")).toBe(false);
  });
});

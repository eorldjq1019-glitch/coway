import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { STORE_TEXT } from "./storeTexts";

describe("cart1 (CART1 장바구니 담기 글자 표시 & 단일 관리 방식 안내 검증)", () => {
  const storeDir = path.resolve(__dirname);
  const desktopPath = path.join(storeDir, "pages", "StoreProductBody.tsx");
  const mobilePath = path.join(storeDir, "product", "ProductMobileBottomBar.tsx");
  const optionsPath = path.join(storeDir, "product", "ProductOptions.tsx");

  it("careOnlyNotice 순수 함수 검증: careOnlyNotice('방문관리') === '이 제품은 방문관리만 가능합니다'", () => {
    expect(STORE_TEXT.careOnlyNotice("방문관리")).toBe("이 제품은 방문관리만 가능합니다");
    expect(STORE_TEXT.careOnlyNotice("자가관리")).toBe("이 제품은 자가관리만 가능합니다");
  });

  it("데스크톱 담기 버튼 소스 검증: addToCartLabel 사용 및 aria-label={STORE_TEXT.addToCart} 유지", () => {
    const desktopSource = fs.readFileSync(desktopPath, "utf8");
    expect(desktopSource).toContain("STORE_TEXT.addToCartLabel");
    expect(desktopSource).toContain("aria-label={STORE_TEXT.addToCart}");
  });

  it("휴대폰 하단 바 담기 버튼 소스 검증: addToCartShort 사용 및 aria-label={STORE_TEXT.addToCart} 유지", () => {
    const mobileSource = fs.readFileSync(mobilePath, "utf8");
    expect(mobileSource).toContain("STORE_TEXT.addToCartShort");
    expect(mobileSource).toContain("aria-label={STORE_TEXT.addToCart}");
  });

  it("ProductOptions 소스 검증: availableCareList.length === 1 조건 분기 및 careOnlyNotice 호출 존재", () => {
    const optionsSource = fs.readFileSync(optionsPath, "utf8");
    expect(optionsSource).toMatch(/availableCareList\.length\s*===\s*1/);
    expect(optionsSource).toContain("STORE_TEXT.careOnlyNotice");
  });
});

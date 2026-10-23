// @vitest-environment jsdom
import React from "react";
(globalThis as any).React = React;
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { STORE_TEXT } from "./storeTexts";

describe("PL-PX1 Regression & Gate Tests (px1.test.tsx)", () => {
  const storeHeaderPath = path.resolve(__dirname, "StoreHeader.tsx");
  const confirmIntakePath = path.resolve(__dirname, "../pages/ConfirmIntake.tsx");
  const koJsonPath = path.resolve(__dirname, "../locales/ko.json");
  const enJsonPath = path.resolve(__dirname, "../locales/en.json");
  const storeTextsPath = path.resolve(__dirname, "storeTexts.ts");
  const storeBenefitsPath = path.resolve(__dirname, "pages/StoreBenefits.tsx");
  const siteFooterPath = path.resolve(__dirname, "../components/home/SiteFooter.tsx");
  const floatingContactPath = path.resolve(__dirname, "StoreFloatingContact.tsx");
  const notFoundPath = path.resolve(__dirname, "../pages/NotFound.tsx");
  const promoPath = path.resolve(__dirname, "../pages/Promo.tsx");

  it("1. PC 분류 메뉴 Link에 whitespace-nowrap 포함 및 min-h-12 flex flex-wrap", () => {
    const headerCode = fs.readFileSync(storeHeaderPath, "utf8");
    expect(headerCode).toContain("whitespace-nowrap");
    expect(headerCode).toContain("min-h-12 flex flex-wrap items-center gap-x-5 xl:gap-x-8 relative");
    expect(headerCode).not.toContain("overflow-x-auto");
  });

  it("2. ConfirmIntake.tsx slate 고정색 대신 테마 토큰 사용 & ko.json confirmIntake 에 'AI 에이전트'·'토큰' 단어 없음", () => {
    const confirmCode = fs.readFileSync(confirmIntakePath, "utf8");
    expect(confirmCode).not.toContain("bg-slate-950 text-slate-100");
    expect(confirmCode).toContain("bg-background");

    const koJson = JSON.parse(fs.readFileSync(koJsonPath, "utf8"));
    const intakeEntries = Object.entries(koJson).filter(([k]) => k.startsWith("confirmIntake."));
    for (const [key, val] of intakeEntries) {
      if (typeof val === "string") {
        expect(val, `key ${key} should not contain 'AI 에이전트'`).not.toContain("AI 에이전트");
        expect(val, `key ${key} should not contain '토큰'`).not.toContain("토큰");
      }
    }
    expect(koJson["confirmIntake.subtitle"]).toBe("상담원이 대신 접수한 상담 내용을 확인해 주세요.");
    expect(koJson["confirmIntake.missingToken"]).toBe("링크가 올바르지 않거나 만료되었습니다. 문자로 받은 링크를 다시 눌러 주세요.");

    const enJson = JSON.parse(fs.readFileSync(enJsonPath, "utf8"));
    expect(enJson["confirmIntake.subtitle"]).toContain("consultant");
    expect(enJson["confirmIntake.missingToken"]).toBeDefined();
  });

  it("3. storeTexts.ts 혜택 빈 탭 문구 추가 및 StoreBenefits.tsx 적용", () => {
    expect((STORE_TEXT as any).benefitsPromotionEmpty).toBe("지금 진행 중인 프로모션이 없습니다");
    expect((STORE_TEXT as any).benefitsGiftEmpty).toBe("지금 준비된 사은품이 없습니다");
    const benefitsCode = fs.readFileSync(storeBenefitsPath, "utf8");
    expect(benefitsCode).toContain("STORE_TEXT.benefitsPromotionEmpty");
    expect(benefitsCode).toContain("STORE_TEXT.benefitsGiftEmpty");
  });

  it("5. 푸터 아이콘 text-slate-300 및 hover:text-white", () => {
    const footerCode = fs.readFileSync(siteFooterPath, "utf8");
    expect(footerCode).toContain("text-slate-300");
    expect(footerCode).not.toContain("PhoneCall className=\"w-3.5 h-3.5 text-primary\"");
    expect(footerCode).toContain("hover:text-white");
  });

  it("6. StoreFloatingContact.tsx min-[1440px]:flex", () => {
    const contactCode = fs.readFileSync(floatingContactPath, "utf8");
    expect(contactCode).toContain("min-[1440px]:flex");
    expect(contactCode).not.toContain("hidden md:flex fixed right-4");
  });

  it("7. NotFound.tsx StoreLayout 감싸기 및 min-h-[60vh]", () => {
    const notFoundCode = fs.readFileSync(notFoundPath, "utf8");
    expect(notFoundCode).toContain("StoreLayout");
    expect(notFoundCode).toContain("min-h-[60vh]");
  });

  it("8. Promo.tsx pb-24 lg:pb-48 & ko.json promo.benefits.note", () => {
    const promoCode = fs.readFileSync(promoPath, "utf8");
    expect(promoCode).toContain("pb-24 lg:pb-48");
    const koJson = JSON.parse(fs.readFileSync(koJsonPath, "utf8"));
    expect(koJson["promo.benefits.note"]).toBe("자세한 조건은 상담 시 안내");
  });
});

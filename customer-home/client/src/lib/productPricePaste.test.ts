import { describe, it, expect } from "vitest";
import { applyPricePaste } from "./productPricePaste";
import type { TermMonths, CareTypeConfig } from "@shared/pricing";

describe("productPricePaste - applyPricePaste", () => {
  const terms: TermMonths[] = [36, 60, 72, 84];
  const careTypes: CareTypeConfig[] = [
    { type: "visit", cycleMonths: 4, label: "방문관리" },
    { type: "self", cycleMonths: 6, label: "셀프관리" },
  ];

  it("시작 칸 60개월·자가(self)에서 2×1 붙이면 60·자가, 72·자가만 바뀜", () => {
    const cells = {
      "general:36:visit": { monthlyFee: 30000 },
      "general:60:self": { monthlyFee: 25000 },
      "general:72:self": { monthlyFee: 22000 },
      "general:84:self": { monthlyFee: 20000 },
    };

    const res = applyPricePaste({
      cells,
      terms,
      careTypes,
      channel: "general",
      startTerm: 60,
      startCare: "self",
      text: "28000\n24000\n",
    });

    expect(res["general:60:self"]).toEqual({ monthlyFee: 28000 });
    expect(res["general:72:self"]).toEqual({ monthlyFee: 24000 });
    expect(res["general:84:self"]).toEqual({ monthlyFee: 20000 });
    expect(res["general:36:visit"]).toEqual({ monthlyFee: 30000 });
  });

  it("기존 listFee, discountFee 등 칸의 다른 속성 보존", () => {
    const cells = {
      "general:60:visit": {
        monthlyFee: 30000,
        listFee: 35000,
        discountFee: 5000,
        discountMonths: 12,
      },
    };

    const res = applyPricePaste({
      cells,
      terms,
      careTypes,
      channel: "general",
      startTerm: 60,
      startCare: "visit",
      text: "32000",
    });

    expect(res["general:60:visit"]).toEqual({
      monthlyFee: 32000,
      listFee: 35000,
      discountFee: 5000,
      discountMonths: 12,
    });
  });

  it("테이블 범위 밖(행/열 초과) 값은 버림", () => {
    const cells = {};
    const res = applyPricePaste({
      cells,
      terms,
      careTypes,
      channel: "general",
      startTerm: 72,
      startCare: "self",
      text: "10000\t99999\n20000\t99999\n30000\t99999\n", // 3행 2열: 열은 self 다음 없으므로 둘째 열 버림, 행은 72, 84 이후 3번째 행 버림
    });

    expect(res["general:72:self"]).toEqual({ monthlyFee: 10000 });
    expect(res["general:84:self"]).toEqual({ monthlyFee: 20000 });
    expect(Object.keys(res)).toHaveLength(2);
  });

  it("비숫자 및 빈 칸은 건너뜀 (0으로 쓰거나 지우지 않음)", () => {
    const cells = {
      "general:36:visit": { monthlyFee: 31000 },
      "general:36:self": { monthlyFee: 29000 },
    };

    const res = applyPricePaste({
      cells,
      terms,
      careTypes,
      channel: "general",
      startTerm: 36,
      startCare: "visit",
      text: "-\t\nN/A\t",
    });

    expect(res["general:36:visit"]).toEqual({ monthlyFee: 31000 });
    expect(res["general:36:self"]).toEqual({ monthlyFee: 29000 });
  });

  it("Windows 줄바꿈 (\\r\\n) 정상 처리", () => {
    const cells = {};
    const res = applyPricePaste({
      cells,
      terms,
      careTypes,
      channel: "special",
      startTerm: 36,
      startCare: "visit",
      text: "15000\t14000\r\n13000\t12000\r\n",
    });

    expect(res["special:36:visit"]).toEqual({ monthlyFee: 15000 });
    expect(res["special:36:self"]).toEqual({ monthlyFee: 14000 });
    expect(res["special:60:visit"]).toEqual({ monthlyFee: 13000 });
    expect(res["special:60:self"]).toEqual({ monthlyFee: 12000 });
  });

  it("'\\t100' 선두 탭(빈칸) 보존하여 둘째 열에 적용", () => {
    const cells = {
      "general:36:visit": { monthlyFee: 30000 },
    };

    const res = applyPricePaste({
      cells,
      terms,
      careTypes,
      channel: "general",
      startTerm: 36,
      startCare: "visit",
      text: "\t100",
    });

    expect(res["general:36:visit"]).toEqual({ monthlyFee: 30000 });
    expect(res["general:36:self"]).toEqual({ monthlyFee: 100 });
  });

  it("AdminProductPriceTableTab 안의 모든 <button> 태그가 type 속성을 가짐", async () => {
    const fs = await import("node:fs");
    const path = await import("node:path");
    const file = path.resolve(__dirname, "../components/admin/AdminProductPriceTableTab.tsx");
    const content = fs.readFileSync(file, "utf8");
    const buttonTags = content.match(/<button[^>]*>/g) || [];
    expect(buttonTags.length).toBeGreaterThan(0);
    for (const tag of buttonTags) {
      expect(tag).toMatch(/type=["'][^"']+["']/);
    }
  });
});

import { describe, it, expect } from "vitest";
import { renderSalesCopy, getObjectionScript } from "./ctiSalesCopilotCalc";

describe("ctiSalesCopilotCalc - renderSalesCopy", () => {
  it("1. {monthlyFee} 및 {dailyFee} 치환 정상 동작", () => {
    const template = "제휴카드 시 {monthlyFee}에, 하루 {dailyFee} 꼴로 이용 가능합니다.";
    const result = renderSalesCopy(template, { monthlyFee: 19900, dailyFee: 660 });
    expect(result).toBe("제휴카드 시 19,900원에, 하루 660원 꼴로 이용 가능합니다.");
  });

  it("2. pricing이 null 또는 누락 시 빈 문자열 치환", () => {
    const template = "렌탈료는 {monthlyFee}입니다.";
    expect(renderSalesCopy(template, null)).toBe("렌탈료는 입니다.");
    expect(renderSalesCopy(template, {})).toBe("렌탈료는 입니다.");
  });

  it("3. 치환 변수가 없는 텍스트는 그대로 반환", () => {
    const template = "의무사용기간 만료 시 소유권이 이전됩니다.";
    expect(renderSalesCopy(template, { monthlyFee: 20000 })).toBe(template);
  });

  it("4. 빈 템플릿 전달 시 빈 문자열 반환", () => {
    expect(renderSalesCopy("")).toBe("");
  });

  it("5. 하드코딩 상수 삭제 후 getObjectionScript는 null 반환", () => {
    expect(getObjectionScript("price")).toBeNull();
  });
});

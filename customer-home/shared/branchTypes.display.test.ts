import { describe, it, expect } from "vitest";
import { unitDisplayName } from "./branchTypes";

describe("unitDisplayName 단위 표시 이름 (SJ4 사장님 지시)", () => {
  it("headquarters '부산지점' → '부산지점 (본사)'", () => {
    expect(unitDisplayName({ name: "부산지점", unitType: "headquarters" })).toBe("부산지점 (본사)");
  });

  it("이름에 이미 '본사' 있으면 그대로 반환", () => {
    expect(unitDisplayName({ name: "서울본사", unitType: "headquarters" })).toBe("서울본사");
    expect(unitDisplayName({ name: "코웨이 본사", unitType: "headquarters" })).toBe("코웨이 본사");
    expect(unitDisplayName({ name: "부산지점 (본사)", unitType: "headquarters" })).toBe("부산지점 (본사)");
  });

  it("branch 단위는 이름 그대로 반환", () => {
    expect(unitDisplayName({ name: "부산지점", unitType: "branch" })).toBe("부산지점");
    expect(unitDisplayName({ name: "강남지점", unitType: "branch" })).toBe("강남지점");
  });

  it("unitType이 undefined 또는 null이면 이름 그대로 반환", () => {
    expect(unitDisplayName({ name: "부산지점", unitType: undefined })).toBe("부산지점");
    expect(unitDisplayName({ name: "부산지점", unitType: null })).toBe("부산지점");
    expect(unitDisplayName({ name: "부산지점" })).toBe("부산지점");
  });

  it("tier 속성이 headquarters일 때도 동일하게 (본사) 표시 지원", () => {
    expect(unitDisplayName({ name: "부산지점", tier: "headquarters" })).toBe("부산지점 (본사)");
    expect(unitDisplayName({ name: "부산지점", tier: "branch" })).toBe("부산지점");
  });
});

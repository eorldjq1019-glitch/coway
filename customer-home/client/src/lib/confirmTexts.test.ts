import { describe, it, expect } from "vitest";
import { normalizePartners } from "./confirmTexts";

describe("confirmTexts normalizePartners (NAV1)", () => {
  it("판매인코드가 없으면 partnerId를 code로 사용한다 (CW85BBG6)", () => {
    const rawData = [
      {
        partnerId: "CW85BBG6",
        name: "홍길동",
      },
    ];
    const [result] = normalizePartners(rawData);
    expect(result.partnerId).toBe("CW85BBG6");
    expect(result.code).toBe("CW85BBG6");
  });

  it("판매인코드(cowaySellerCode)가 있으면 우선 적용된다", () => {
    const rawData = [
      {
        partnerId: "CW85BBG6",
        cowaySellerCode: "SELLER77",
        name: "김영희",
      },
    ];
    const [result] = normalizePartners(rawData);
    expect(result.code).toBe("SELLER77");
  });

  it("판매인코드와 partnerId가 모두 없고 code만 있으면 code를 사용한다", () => {
    const rawData = [
      {
        code: "LEGACY_CODE",
        name: "이철수",
      },
    ];
    const [result] = normalizePartners(rawData);
    expect(result.code).toBe("LEGACY_CODE");
  });

  it("모든 코드가 없으면 '-'로 대체된다", () => {
    const rawData = [
      {
        name: "박민수",
      },
    ];
    const [result] = normalizePartners(rawData);
    expect(result.code).toBe("-");
  });
});

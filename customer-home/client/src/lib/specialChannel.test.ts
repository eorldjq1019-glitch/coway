import { describe, it, expect, beforeEach } from "vitest";
import {
  parseSpecialCodeFromSearch,
  getStoredSpecialChannel,
  setStoredSpecialChannel,
  clearSpecialChannel,
  isSpecialChannelActive,
} from "./specialChannel";

describe("specialChannel lib 단위 테스트", () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  it("parseSpecialCodeFromSearch: ?sp=VIP2026 파싱 및 대문자 정규화", () => {
    expect(parseSpecialCodeFromSearch("?sp=vip2026")).toBe("VIP2026");
    expect(parseSpecialCodeFromSearch("?other=123&sp=COWAY_VIP")).toBe("COWAY_VIP");
    expect(parseSpecialCodeFromSearch("?special=PROMO1")).toBe("PROMO1");
    expect(parseSpecialCodeFromSearch("")).toBeNull();
    expect(parseSpecialCodeFromSearch("?foo=bar")).toBeNull();
  });

  it("sessionStorage 저장, 조회 및 활성 상태 확인", () => {
    expect(getStoredSpecialChannel()).toBeNull();
    expect(isSpecialChannelActive()).toBe(false);

    setStoredSpecialChannel({
      code: "VIP2026",
      label: "VIP 임직원 특판",
      active: true,
    });

    const stored = getStoredSpecialChannel();
    expect(stored?.code).toBe("VIP2026");
    expect(stored?.label).toBe("VIP 임직원 특판");
    expect(isSpecialChannelActive()).toBe(true);

    clearSpecialChannel();
    expect(getStoredSpecialChannel()).toBeNull();
    expect(isSpecialChannelActive()).toBe(false);
  });

  it("비활성(active=false)인 경우 isSpecialChannelActive는 false", () => {
    setStoredSpecialChannel({
      code: "OLD_CODE",
      label: "만료된 코드",
      active: false,
    });

    expect(isSpecialChannelActive()).toBe(false);
  });
});

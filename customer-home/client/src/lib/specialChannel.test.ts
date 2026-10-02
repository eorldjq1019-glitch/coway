// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from "vitest";
import {
  parseSpecialCodeFromSearch,
  getStoredSpecialChannel,
  setStoredSpecialChannel,
  clearSpecialChannel,
  isSpecialChannelActive,
  handleSpecialCodeSearch,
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

  it("handleSpecialCodeSearch: 유효 코드 시 onValid 콜백 및 세션 저장", async () => {
    let validInfo: any = null;
    const validateFn = async (code: string) => ({
      active: true,
      code,
      label: "임직원 특별할인",
    });

    const success = await handleSpecialCodeSearch("?sp=VALID123", validateFn, {
      onValid: (info) => { validInfo = info; },
    });

    expect(success).toBe(true);
    expect(validInfo?.code).toBe("VALID123");
    expect(getStoredSpecialChannel()?.code).toBe("VALID123");
  });

  it("handleSpecialCodeSearch: 무효 코드 시 안내 콜백(onInvalid) 호출 및 세션 초기화", async () => {
    setStoredSpecialChannel({ code: "PREV", label: "기존", active: true });
    let invalidCode = "";
    const validateFn = async () => null;

    const success = await handleSpecialCodeSearch("?sp=INVALID_CODE", validateFn, {
      onInvalid: (code) => { invalidCode = code; },
    });

    expect(success).toBe(false);
    expect(invalidCode).toBe("INVALID_CODE");
    expect(getStoredSpecialChannel()).toBeNull();
  });

  it("handleSpecialCodeSearch: 서버 호출이 오류를 던지면 onError 호출, 무효 안내(onInvalid)·세션 초기화는 하지 않는다", async () => {
    setStoredSpecialChannel({ code: "PREV", label: "기존", active: true });
    let invalid = false;
    let errorCode = "";
    const validateFn = async () => {
      throw new Error("429");
    };

    const success = await handleSpecialCodeSearch("?sp=TRY1", validateFn, {
      onInvalid: () => {
        invalid = true;
      },
      onError: (c) => {
        errorCode = c;
      },
    });

    expect(success).toBe(false);
    expect(errorCode).toBe("TRY1");
    expect(invalid).toBe(false);
    expect(getStoredSpecialChannel()?.code).toBe("PREV");
  });

  it("handleSpecialCodeSearch: 오류를 던져도 callbacks 없이 호출하면 예외 없이 false", async () => {
    const validateFn = async () => {
      throw new Error("500");
    };

    await expect(handleSpecialCodeSearch("?sp=TRY2", validateFn)).resolves.toBe(false);
  });
});

import { describe, expect, it, beforeEach, afterEach, vi } from "vitest";
import {
  isContractAccepted,
  saveContractAcceptance,
  clearContractAcceptance,
  getContractDetails,
  CONTRACT_VERSION,
} from "./partnerContract";

describe("공식대리점 계약 체결 및 수수료 구조 합의 워크플로우 테스트 (P-B/P4)", () => {
  const localMap = new Map<string, string>();

  beforeEach(() => {
    localMap.clear();
    const mockLocalStorage = {
      getItem: (k: string) => localMap.get(k) ?? null,
      setItem: (k: string, v: string) => localMap.set(k, v),
      removeItem: (k: string) => localMap.delete(k),
      clear: () => localMap.clear(),
    };
    vi.stubGlobal("localStorage", mockLocalStorage);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("계약 정보(수수료 5만원, 익월 10일 정산, 3.3% 원천징수)가 정상 반환되어야 한다", () => {
    const details = getContractDetails();
    expect(details.commissionRate).toBe(50000);
    expect(details.taxRate).toContain("3.3%");
    expect(details.paymentDay).toContain("10일");
    expect(details.version).toBe(CONTRACT_VERSION);
  });

  it("동의 전에는 isContractAccepted가 false를 반환해야 한다", () => {
    expect(isContractAccepted("partner-test-1")).toBe(false);
  });

  it("서명 성명과 함께 saveContractAcceptance 호출 시 동의 상태가 저장되고 true로 전이되어야 한다", () => {
    const agreement = saveContractAcceptance("partner-test-1", "홍길동");

    expect(agreement.partnerId).toBe("partner-test-1");
    expect(agreement.signerName).toBe("홍길동");
    expect(agreement.version).toBe(CONTRACT_VERSION);
    expect(isContractAccepted("partner-test-1")).toBe(true);
  });

  it("서명자 성명이 누락된 경우 저장이 거부되어야 한다", () => {
    expect(() => saveContractAcceptance("partner-test-1", "")).toThrow(
      "파트너 식별자와 서명자 성명이 필요합니다."
    );
  });

  it("clearContractAcceptance 호출 시 상태가 초기화되어야 한다", () => {
    saveContractAcceptance("partner-test-1", "홍길동");
    expect(isContractAccepted("partner-test-1")).toBe(true);

    clearContractAcceptance("partner-test-1");
    expect(isContractAccepted("partner-test-1")).toBe(false);
  });
});

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  buildReferralLink,
  buildReferralShareText,
  FTC_DISCLOSURE_NOTICE,
} from "./referralLink";

describe("referralLink — 고객용 링크 및 공정위 고지 문구 생성", () => {
  beforeEach(() => {
    vi.stubGlobal("window", {
      location: { origin: "https://coway.test" },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("1. buildReferralLink: 주어진 origin과 코드로 /m/<코드> URL을 생성한다", () => {
    const link = buildReferralLink("CW9X4K2A", "https://example.com");
    expect(link).toBe("https://example.com/m/CW9X4K2A");
  });

  it("2. buildReferralLink: origin 생략 시 window.location.origin을 기본값으로 사용한다", () => {
    const link = buildReferralLink("CW9X4K2A");
    expect(link).toBe("https://coway.test/m/CW9X4K2A");
  });

  it("3. buildReferralLink: 특수문자가 포함된 코드(예: 구버전 GN_01 또는 공백)를 URI 인코딩한다", () => {
    const link = buildReferralLink("GN_01", "https://example.com");
    expect(link).toBe("https://example.com/m/GN_01");

    const encoded = buildReferralLink("CODE 123", "https://example.com");
    expect(encoded).toBe("https://example.com/m/CODE%20123");
  });

  it("4. buildReferralShareText: 링크와 공정위 경제적 이해관계 고지 문구를 결합한다", () => {
    const shareText = buildReferralShareText("CW9X4K2A", "https://example.com");
    expect(shareText).toContain("https://example.com/m/CW9X4K2A");
    expect(shareText).toContain(FTC_DISCLOSURE_NOTICE);
    expect(shareText).toContain("공정위 지침 준수");
    expect(shareText).toContain("소정의 수수료");
  });

  it("5. 고객 화면 및 고지 문구에 금지 단어 '파트너스'가 포함되지 않는다", () => {
    const shareText = buildReferralShareText("CW9X4K2A");
    expect(shareText).not.toContain("파트너스");
  });
});

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildSharePayload, share, SHARE_DISCLAIMER } from "./share";

let mockReferralCode: string | undefined = undefined;

vi.mock("./attribution", () => ({
  getAttribution: () => ({
    referralCode: mockReferralCode,
  }),
}));

describe("share helper", () => {
  beforeEach(() => {
    mockReferralCode = undefined;
  });

  it("attaches ref query parameter when referralCode is present", () => {
    mockReferralCode = "PARTNER99";
    const payload = buildSharePayload({ url: "https://coway-partners.co.kr/strength" });

    expect(payload.url).toBe("https://coway-partners.co.kr/strength?ref=PARTNER99");
    expect(payload.text).toContain(SHARE_DISCLAIMER);
    expect(payload.text).toContain("추천인에게 수수료");
  });

  it("does not attach ref query parameter when referralCode is absent", () => {
    mockReferralCode = undefined;
    const payload = buildSharePayload({ url: "https://coway-partners.co.kr/strength" });

    expect(payload.url).toBe("https://coway-partners.co.kr/strength");
    expect(payload.text).toContain(SHARE_DISCLAIMER);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("copies to clipboard with disclaimer and ref URL when navigator.share is unavailable", async () => {
    mockReferralCode = "HERO123";
    const writeTextMock = vi.fn().mockResolvedValue(undefined);

    vi.stubGlobal("navigator", {
      clipboard: {
        writeText: writeTextMock,
      },
    });

    const result = await share({ url: "https://coway-partners.co.kr" });
    expect(result.success).toBe(true);
    expect(result.method).toBe("clipboard");
    expect(writeTextMock).toHaveBeenCalled();
    const copiedContent = writeTextMock.mock.calls[0][0];
    expect(copiedContent).toContain("ref=HERO123");
    expect(copiedContent).toContain("추천인에게 수수료가 발생할 수 있습니다");
  });
});

import { describe, expect, it } from "vitest";
import { partnerOwnerOf } from "./partnerOwner.js";

describe("partnerOwnerOf", () => {
  it("partnerId만 있는 경우 partnerId 반환", () => {
    expect(partnerOwnerOf({ partnerId: "CID_123" })).toBe("CID_123");
  });

  it("ownerConsultationId만 있는 경우 ownerConsultationId 반환", () => {
    expect(partnerOwnerOf({ ownerConsultationId: "CID_456" })).toBe("CID_456");
  });

  it("둘 다 있는 경우 partnerId 우선 반환", () => {
    expect(
      partnerOwnerOf({ partnerId: "CID_PRIMARY", ownerConsultationId: "CID_SECONDARY" })
    ).toBe("CID_PRIMARY");
  });

  it("ownerId만 있는 경우 ownerId 반환", () => {
    expect(partnerOwnerOf({ ownerId: "CID_OWNER" })).toBe("CID_OWNER");
  });

  it("없거나 빈 문자열인 경우 null 반환", () => {
    expect(partnerOwnerOf(null)).toBeNull();
    expect(partnerOwnerOf(undefined)).toBeNull();
    expect(partnerOwnerOf({})).toBeNull();
    expect(partnerOwnerOf({ partnerId: "" })).toBeNull();
    expect(partnerOwnerOf({ partnerId: "   " })).toBeNull();
    expect(partnerOwnerOf({ ownerConsultationId: "" })).toBeNull();
    expect(partnerOwnerOf({ ownerConsultationId: "   " })).toBeNull();
    expect(partnerOwnerOf({ ownerId: "" })).toBeNull();
  });
});

import { describe, it, expect } from "vitest";
import { formatAuditLogMessage, MASKING_REASON_CODES } from "./maskingReasonCalc";

describe("maskingReasonCalc", () => {
  it("formats audit log message correctly", () => {
    const msg = formatAuditLogMessage("📞 렌탈 상담 통화 진행");
    expect(msg).toBe('[개인정보보호법 WORM 감사기록] 조회 사유: "📞 렌탈 상담 통화 진행" 승인 완료');
  });

  it("contains 4 valid masking reason codes", () => {
    expect(MASKING_REASON_CODES).toHaveLength(4);
    expect(MASKING_REASON_CODES).toContain("consultation_call");
  });
});

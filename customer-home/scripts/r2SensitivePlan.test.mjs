import { describe, it, expect } from "vitest";
import {
  parseArgs,
  isDeletablePrefix,
  shortenSensitiveKey,
  SENSITIVE_PREFIXES,
  DELETABLE_PREFIXES,
} from "./r2SensitivePlan.mjs";

describe("r2SensitivePlan - arguments and deletion policy", () => {
  it("(a) auditLogs/ 삭제 거부 (5년 법정 보관 원칙)", () => {
    expect(isDeletablePrefix("auditLogs/")).toBe(false);
    expect(isDeletablePrefix("auditLogs/sub/")).toBe(false);
    expect(DELETABLE_PREFIXES).not.toContain("auditLogs/");
    expect(SENSITIVE_PREFIXES).toContain("auditLogs/");
    expect(isDeletablePrefix("partner-docs/")).toBe(true);
    expect(isDeletablePrefix("hq-reports/")).toBe(true);
  });

  it("(b) --delete 단독 거부 (--confirm-bucket 누락 시 canDelete: false)", () => {
    const res = parseArgs(["--delete"], "coway-bucket");
    expect(res.isDelete).toBe(true);
    expect(res.canDelete).toBe(false);
    expect(res.deleteError).toMatch(/--confirm-bucket/);
  });

  it("(c) 버킷 이름 불일치 거부 (confirm-bucket !== bucket)", () => {
    const res = parseArgs(
      ["--delete", "--confirm-bucket", "other-bucket"],
      "coway-bucket"
    );
    expect(res.isDelete).toBe(true);
    expect(res.canDelete).toBe(false);
    expect(res.deleteError).toMatch(/일치하지 않습니다/);
  });

  it("(d) --help 판정 (R2 접속 없이 exit 0)", () => {
    const resHelp = parseArgs(["--help"], "coway-bucket");
    expect(resHelp.help).toBe(true);
    expect(resHelp.isDelete).toBe(false);
    expect(resHelp.canDelete).toBe(false);

    const resH = parseArgs(["-h"], "coway-bucket");
    expect(resH.help).toBe(true);
  });

  it("(e) 키 줄임 함수: 접두사/…/<마지막 8자> 형식 축약 (2건 단언)", () => {
    const shortened1 = shortenSensitiveKey(
      "partner-docs/2026-10-11/confidential-id-card-user12345.pdf",
      "partner-docs/"
    );
    expect(shortened1).toBe("partner-docs/…/2345.pdf");

    const shortened2 = shortenSensitiveKey(
      "hq-reports/exports/monthly-settlement-202610.xlsx",
      "hq-reports/"
    );
    expect(shortened2).toBe("hq-reports/…/610.xlsx");
  });

  it("정상 삭제 승인: --delete 및 일치하는 --confirm-bucket 제공 시 canDelete: true", () => {
    const res = parseArgs(
      ["--delete", "--confirm-bucket", "coway-bucket", "--show-keys"],
      "coway-bucket"
    );
    expect(res.isDelete).toBe(true);
    expect(res.canDelete).toBe(true);
    expect(res.showKeys).toBe(true);
    expect(res.deleteError).toBeNull();
  });
});

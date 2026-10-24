import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";
import { auditActionLabel } from "../../lib/adminAuditActionLabels";
import { legalAuthorLabel } from "../../lib/legalAuthorLabel";

describe("dev1.plainWords", () => {
  it("(a) maps 8 action codes to Korean labels", () => {
    expect(auditActionLabel("capacity.save_limits")).toBe("용량 한도 저장");
    expect(auditActionLabel("consultation.unassign_system_account")).toBe("시스템 계정 배정 해제");
    expect(auditActionLabel("operation_note.delete")).toBe("운영 메모 삭제");
    expect(auditActionLabel("operation_note.update")).toBe("운영 메모 수정");
    expect(auditActionLabel("settlement.policy_change")).toBe("정산 정책 변경");
    expect(auditActionLabel("system_config.save")).toBe("시스템 설정 저장");
    expect(auditActionLabel("system_config.sensitive_retention_update")).toBe("민감정보 보관 기간 변경");
    expect(auditActionLabel("user.create_system_account")).toBe("시스템 계정 생성");
  });

  it("(b) keeps unknown action codes as-is", () => {
    expect(auditActionLabel("unknown.action.code")).toBe("unknown.action.code");
  });

  it("(c) eliminates developer terms in target files", () => {
    const legalDocs = fs.readFileSync(path.resolve(__dirname, "../../pages/AdminLegalDocs.tsx"), "utf-8");
    expect(legalDocs).not.toMatch(/by \{h\.updatedBy\}/);
    expect(legalDocs).not.toMatch(/WORM/);

    const purgeModal = fs.readFileSync(path.resolve(__dirname, "AdminUserPurgeLeadModal.tsx"), "utf-8");
    expect(purgeModal).not.toMatch(/WORM/);

    const partnerTexts = fs.readFileSync(path.resolve(__dirname, "partner-leads/partnerLeadTexts.ts"), "utf-8");
    expect(partnerTexts).not.toMatch(/WORM/);

    const salesCopy = fs.readFileSync(path.resolve(__dirname, "AdminSalesCopyEditor.tsx"), "utf-8");
    expect(salesCopy).not.toMatch(/\(shareText\)/);
    expect(salesCopy).not.toMatch(/\(corePitch\)/);
  });

  it("(d) formats legalAuthorLabel correctly", () => {
    expect(legalAuthorLabel("claude_publish_20260918")).toBe("시스템");
    expect(legalAuthorLabel("system_init")).toBe("시스템");
    expect(legalAuthorLabel("qa-check@x")).toBe("시스템");
    expect(legalAuthorLabel("홍길동")).toBe("홍길동");
    expect(legalAuthorLabel("")).toBe("시스템");
    expect(legalAuthorLabel(undefined)).toBe("시스템");
    expect(legalAuthorLabel(null)).toBe("시스템");
  });
});

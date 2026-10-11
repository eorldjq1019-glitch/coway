import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { auditActionLabel } from "./adminAuditActionLabels";

describe("auditActionLabel", () => {
  it("translates known audit action codes into Korean labels", () => {
    expect(auditActionLabel("product.reorder")).toBe("제품 순서 변경");
    expect(auditActionLabel("marketing.export")).toBe("마케팅 동의자 내보내기");
    expect(auditActionLabel("llm.translate")).toBe("AI 번역");
    expect(auditActionLabel("asset.upload")).toBe("이미지 업로드");
    expect(auditActionLabel("partner.approve")).toBe("파트너 승인");
    expect(auditActionLabel("partner.reject")).toBe("파트너 거절");
    expect(auditActionLabel("consultation.view_detail")).toBe("상담 상세 열람");
    expect(auditActionLabel("consultation.unmask_phone")).toBe("전화번호 원문 열람");
    expect(auditActionLabel("sms.send")).toBe("문자 발송");
    expect(auditActionLabel("user.force_logout")).toBe("강제 로그아웃");
  });

  it("returns original code for unknown actions", () => {
    expect(auditActionLabel("unknown.action.code")).toBe("unknown.action.code");
    expect(auditActionLabel("foo_bar")).toBe("foo_bar");
  });

  it("handles falsy codes gracefully", () => {
    expect(auditActionLabel("")).toBe("");
  });

  it("matches all production action codes extracted from server", () => {
    const serverDir = path.resolve(__dirname, "../../../server");
    function walk(dir: string): string[] {
      let r: string[] = [];
      for (const f of fs.readdirSync(dir)) {
        const p = path.join(dir, f);
        if (fs.statSync(p).isDirectory()) r.push(...walk(p));
        else if (/\.(ts|js|mjs)$/.test(p)) r.push(p);
      }
      return r;
    }

    const ignored = new Set([
      "string", "mock", "apply", "async", "public", "input", "z",
      "a1", "a2", "test", "skip", "all", "convert", "resendSms"
    ]);

    const extracted = new Set<string>();
    for (const f of walk(serverDir)) {
      const c = fs.readFileSync(f, "utf8");
      const m = c.matchAll(/action:\s*["']([a-zA-Z0-9_.-]+)["']/g);
      for (const x of m) {
        const v = x[1];
        if (!ignored.has(v) && !v.startsWith("d.") && !v.startsWith("input.")) {
          extracted.add(v);
        }
      }
    }

    for (const code of extracted) {
      const label = auditActionLabel(code);
      expect(label).toBeTruthy();
      expect(label).not.toBe(code);
    }
  });
});

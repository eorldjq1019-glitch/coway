import { describe, it, expect } from "vitest";
import { miniMarkdown, escapeHtml } from "./miniMarkdown.js";

describe("M31: miniMarkdown 파서 및 escape 보안 검증", () => {
  it("1. HTML escape 함수가 악성 스크립트 특수문자를 올바르게 이스케이프해야 함", () => {
    const raw = `<script>alert('xss');</script> & "quotes"`;
    const escaped = escapeHtml(raw);
    expect(escaped).toBe("&lt;script&gt;alert(&#039;xss&#039;);&lt;/script&gt; &amp; &quot;quotes&quot;");
    expect(escaped).not.toContain("<script>");
  });

  it("2. 제목 및 강조 태그 변환 검증", () => {
    const md = "# 대제목\n## 중제목\n### 소제목\n**강조텍스트**";
    const html = miniMarkdown(md);
    expect(html).toContain("<h1>대제목</h1>");
    expect(html).toContain("<h2>중제목</h2>");
    expect(html).toContain("<h3>소제목</h3>");
    expect(html).toContain("<strong>강조텍스트</strong>");
  });

  it("3. 리스트 변환 검증", () => {
    const md = "- 항목 1\n- 항목 2\n\n일반 문단";
    const html = miniMarkdown(md);
    expect(html).toContain("<ul>");
    expect(html).toContain("<li>항목 1</li>");
    expect(html).toContain("<li>항목 2</li>");
    expect(html).toContain("</ul>");
    expect(html).toContain("<p>일반 문단</p>");
  });

  it("4. 마크다운 내 인라인 악성 태그 escape 무결성", () => {
    const malicious = "## 약관 안내\n<img src=x onerror=alert(1)> **동의**";
    const html = miniMarkdown(malicious);
    expect(html).not.toContain("<img");
    expect(html).toContain("&lt;img src=x onerror=alert(1)&gt;");
    expect(html).toContain("<strong>동의</strong>");
  });
});

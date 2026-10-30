import { describe, it, expect } from "vitest";
import { guideMarkdownToHtml, escapeHtml } from "./guideMarkdown.js";

describe("guideMarkdownToHtml", () => {
  it("HTML 태그 및 스크립트 이스케이프", () => {
    const input = `<script>alert("xss")</script><img src="x" onerror="alert(1)">`;
    const html = guideMarkdownToHtml(input);
    expect(html).not.toContain("<script>");
    expect(html).not.toContain("<img");
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain("&lt;img");
  });

  it("위험한 URL(javascript:, data:, http:) 링크 비활성화 및 글자만 표시", () => {
    const input = `[위험1](javascript:alert(1)) 및 [위험2](data:text/html,abc) 및 [일반http](http://insecure.com)`;
    const html = guideMarkdownToHtml(input);
    expect(html).not.toContain("<a href");
    expect(html).not.toContain("javascript:");
    expect(html).toContain("위험1 및 위험2 및 일반http");
  });

  it("안전한 내부 경로(/) 및 https:// 링크는 a 태그로 렌더링", () => {
    const input = `[내부 링크](/guide/rental-vs-buy) 및 [안내 사이트](https://coway.cowaygoodlife.kr)`;
    const html = guideMarkdownToHtml(input);
    expect(html).toContain(`<a href="/guide/rental-vs-buy">내부 링크</a>`);
    expect(html).toContain(`<a href="https://coway.cowaygoodlife.kr">안내 사이트</a>`);
  });

  it("제목(h2, h3) 및 굵게(**) 변환", () => {
    const input = `## 주요 혜택\n### 세부 사항\n**초기비용** 없음`;
    const html = guideMarkdownToHtml(input);
    expect(html).toContain("<h2>주요 혜택</h2>");
    expect(html).toContain("<h3>세부 사항</h3>");
    expect(html).toContain("<strong>초기비용</strong> 없음");
  });

  it("순서 없는 목록(-) 및 번호 목록(1.) 변환", () => {
    const input = `- 항목 A\n- 항목 B\n\n1. 첫 번째 단계\n2. 두 번째 단계`;
    const html = guideMarkdownToHtml(input);
    expect(html).toContain("<ul>\n<li>항목 A</li>\n<li>항목 B</li>\n</ul>");
    expect(html).toContain("<ol>\n<li>첫 번째 단계</li>\n<li>두 번째 단계</li>\n</ol>");
  });

  it("마크다운 표(| a | b | + 구분선) 파싱", () => {
    const input = `| 비교 항목 | 렌탈 | 일시불 구매 |\n| --- | --- | --- |\n| 초기 비용 | 낮음 | 높음 |\n| 정기 관리 | 무상 제공 | 유상 관리 |`;
    const html = guideMarkdownToHtml(input);
    expect(html).toContain("<table><thead><tr><th>비교 항목</th><th>렌탈</th><th>일시불 구매</th></tr></thead>");
    expect(html).toContain("<tbody><tr><td>초기 비용</td><td>낮음</td><td>높음</td></tr>");
    expect(html).toContain("<tr><td>정기 관리</td><td>무상 제공</td><td>유상 관리</td></tr></tbody></table>");
  });

  it("빈 입력 처리", () => {
    expect(guideMarkdownToHtml("")).toBe("");
    expect(guideMarkdownToHtml("   ")).toBe("");
    expect(guideMarkdownToHtml(null as unknown as string)).toBe("");
  });
});

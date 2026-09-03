/**
 * 서드파티 라이브러리 없는 경량 안전 마크다운 파서 (50줄 이내)
 * XSS 방지를 위해 HTML 특수문자를 escape하고, h1-h3, p, ul/li, bold, table만 안전하게 렌더합니다.
 */

export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

export function miniMarkdown(md: string): string {
  if (!md) return "";

  const escaped = escapeHtml(md);
  const lines = escaped.split("\n");
  const htmlOut: string[] = [];
  let inList = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();

    if (!line) {
      if (inList) {
        htmlOut.push("</ul>");
        inList = false;
      }
      continue;
    }

    // Headings
    if (line.startsWith("### ")) {
      if (inList) { htmlOut.push("</ul>"); inList = false; }
      htmlOut.push(`<h3>${line.slice(4)}</h3>`);
    } else if (line.startsWith("## ")) {
      if (inList) { htmlOut.push("</ul>"); inList = false; }
      htmlOut.push(`<h2>${line.slice(3)}</h2>`);
    } else if (line.startsWith("# ")) {
      if (inList) { htmlOut.push("</ul>"); inList = false; }
      htmlOut.push(`<h1>${line.slice(2)}</h1>`);
    } else if (line.startsWith("- ") || line.startsWith("* ")) {
      if (!inList) {
        htmlOut.push("<ul>");
        inList = true;
      }
      const item = line.slice(2).replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
      htmlOut.push(`<li>${item}</li>`);
    } else {
      if (inList) { htmlOut.push("</ul>"); inList = false; }
      const formatted = line.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
      htmlOut.push(`<p>${formatted}</p>`);
    }
  }

  if (inList) htmlOut.push("</ul>");
  return htmlOut.join("\n");
}

export default miniMarkdown;

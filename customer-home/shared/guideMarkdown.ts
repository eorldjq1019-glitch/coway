const ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

export function escapeHtml(str: string): string {
  return str.replace(/[&<>"']/g, (c) => ESCAPES[c] ?? c);
}

function replaceLinks(str: string): string {
  let result = "";
  let i = 0;
  while (i < str.length) {
    if (str[i] === "[") {
      const closeBracket = str.indexOf("]", i);
      if (closeBracket !== -1 && str[closeBracket + 1] === "(") {
        const text = str.slice(i + 1, closeBracket);
        let depth = 1;
        let j = closeBracket + 2;
        while (j < str.length && depth > 0) {
          if (str[j] === "(") depth++;
          else if (str[j] === ")") depth--;
          j++;
        }
        if (depth === 0) {
          const rawUrl = str.slice(closeBracket + 2, j - 1).trim();
          if (rawUrl.startsWith("/") || rawUrl.startsWith("https://")) {
            result += `<a href="${rawUrl}">${text}</a>`;
          } else {
            result += text;
          }
          i = j;
          continue;
        }
      }
    }
    result += str[i];
    i++;
  }
  return result;
}

function formatInline(str: string): string {
  const withBold = str.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  return replaceLinks(withBold);
}

function parseCells(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((c) => c.trim());
}

function isSeparatorRow(cells: string[]): boolean {
  return cells.length > 0 && cells.every((c) => /^:?-+:?$/.test(c));
}

export function guideMarkdownToHtml(md: string): string {
  if (!md || !md.trim()) return "";

  const escaped = escapeHtml(md);
  const lines = escaped.split(/\r?\n/);
  const htmlOut: string[] = [];

  let listType: "ul" | "ol" | null = null;
  let pBuffer: string[] = [];
  let tableBuffer: string[][] = [];

  const flushParagraph = () => {
    if (pBuffer.length > 0) {
      htmlOut.push(`<p>${pBuffer.map(formatInline).join(" ")}</p>`);
      pBuffer = [];
    }
  };

  const flushList = () => {
    if (listType === "ul") htmlOut.push("</ul>");
    else if (listType === "ol") htmlOut.push("</ol>");
    listType = null;
  };

  const flushTable = () => {
    if (tableBuffer.length >= 2 && isSeparatorRow(tableBuffer[1] ?? [])) {
      const headers = tableBuffer[0] ?? [];
      const dataRows = tableBuffer.slice(2);
      const headHtml = `<thead><tr>${headers.map((h) => `<th>${formatInline(h)}</th>`).join("")}</tr></thead>`;
      const bodyHtml =
        dataRows.length > 0
          ? `<tbody>${dataRows.map((r) => `<tr>${r.map((c) => `<td>${formatInline(c)}</td>`).join("")}</tr>`).join("")}</tbody>`
          : "";
      htmlOut.push(`<table>${headHtml}${bodyHtml}</table>`);
    } else if (tableBuffer.length > 0) {
      for (const row of tableBuffer) {
        htmlOut.push(`<p>${formatInline(row.join(" | "))}</p>`);
      }
    }
    tableBuffer = [];
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();

    if (!line) {
      flushParagraph();
      flushList();
      flushTable();
      continue;
    }

    if (line.startsWith("|") && line.endsWith("|")) {
      flushParagraph();
      flushList();
      tableBuffer.push(parseCells(line));
      continue;
    }
    flushTable();

    if (line.startsWith("### ")) {
      flushParagraph();
      flushList();
      htmlOut.push(`<h3>${formatInline(line.slice(4))}</h3>`);
    } else if (line.startsWith("## ")) {
      flushParagraph();
      flushList();
      htmlOut.push(`<h2>${formatInline(line.slice(3))}</h2>`);
    } else if (line.startsWith("- ") || line.startsWith("* ")) {
      flushParagraph();
      if (listType === "ol") flushList();
      if (listType === null) {
        htmlOut.push("<ul>");
        listType = "ul";
      }
      htmlOut.push(`<li>${formatInline(line.slice(2))}</li>`);
    } else if (/^\d+\.\s+/.test(line)) {
      flushParagraph();
      if (listType === "ul") flushList();
      if (listType === null) {
        htmlOut.push("<ol>");
        listType = "ol";
      }
      const itemContent = line.replace(/^\d+\.\s+/, "");
      htmlOut.push(`<li>${formatInline(itemContent)}</li>`);
    } else {
      flushList();
      pBuffer.push(line);
    }
  }

  flushParagraph();
  flushList();
  flushTable();

  return htmlOut.join("\n");
}

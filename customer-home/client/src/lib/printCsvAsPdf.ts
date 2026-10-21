import { fmtKst } from "./adminDate";

export function parseCsv(text: string): string[][] {
  const src = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = "";
  let inQuotes = false;
  let i = 0;
  const len = src.length;

  while (i < len) {
    const char = src[i];
    if (inQuotes) {
      if (char === '"') {
        if (i + 1 < len && src[i + 1] === '"') {
          currentField += '"';
          i += 2;
          continue;
        }
        inQuotes = false;
        i++;
        continue;
      }
      currentField += char;
      i++;
      continue;
    }
    if (char === '"') {
      inQuotes = true;
      i++;
    } else if (char === ",") {
      currentRow.push(currentField);
      currentField = "";
      i++;
    } else if (char === "\r" || char === "\n") {
      if (char === "\r" && i + 1 < len && src[i + 1] === "\n") i++;
      currentRow.push(currentField);
      rows.push(currentRow);
      currentRow = [];
      currentField = "";
      i++;
    } else {
      currentField += char;
      i++;
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField);
    rows.push(currentRow);
  }
  if (rows.length > 0 && rows[rows.length - 1].length === 1 && rows[rows.length - 1][0] === "") {
    rows.pop();
  }
  return rows;
}

export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const isNumeric = (val: string): boolean => {
  const t = val.trim();
  if (!t || t === "-" || t === "—") return false;
  return /^-?[\d,]+(?:\.\d+)?(?:원|건|%|명)?$/.test(t);
};

export interface PrintCsvOptions {
  title: string;
  csvText: string;
  subtitle?: string;
}

export function generatePrintHtml({ title, subtitle, csvText }: PrintCsvOptions): string {
  const rows = parseCsv(csvText);
  if (rows.length === 0) return "";
  const [headerRow, ...bodyRows] = rows;

  const isColNumeric = headerRow.map((_, colIdx) => {
    let hasNum = false;
    for (const row of bodyRows) {
      const val = row[colIdx];
      if (val !== undefined && val.trim() !== "") {
        if (isNumeric(val)) {
          hasNum = true;
        } else if (!row.some((c) => c.trim().startsWith("소계") || c.trim().startsWith("합계"))) {
          return false;
        }
      }
    }
    return hasNum;
  });

  const printTimeKst = fmtKst(new Date());
  const displaySubtitle = subtitle
    ? (subtitle.includes("출력 시각") || subtitle.includes("KST") ? subtitle : `${subtitle} · 출력 시각: ${printTimeKst}`)
    : `출력 시각: ${printTimeKst}`;

  const theadHtml = `<thead><tr>${headerRow
    .map((h, i) => `<th class="${isColNumeric[i] ? "num" : ""}">${escapeHtml(h)}</th>`)
    .join("")}</tr></thead>`;

  const tbodyHtml = `<tbody>${bodyRows
    .map((row) => {
      const isTotal = row.some((c) => c.trim().startsWith("소계") || c.trim().startsWith("합계"));
      const trClass = isTotal ? "total-row" : "";
      const trStyle = isTotal ? "font-weight: bold; background-color: #f3f4f6;" : "";
      const cells = row
        .map((cell, i) => {
          const numClass = isColNumeric[i] || isNumeric(cell) ? "num" : "";
          return `<td class="${numClass}">${escapeHtml(cell)}</td>`;
        })
        .join("");
      return `<tr class="${trClass}" style="${trStyle}">${cells}</tr>`;
    })
    .join("")}</tbody>`;

  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${escapeHtml(title)}</title>
<style>
@page { size: A4 landscape; margin: 10mm; }
body { font-family: -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Pretendard", "Malgun Gothic", "맑은 고딕", sans-serif; color: #111827; margin: 0; padding: 12px; font-size: 11px; line-height: 1.4; }
h1 { font-size: 16px; margin: 0 0 4px 0; }
.sub { font-size: 11px; color: #4b5563; margin-bottom: 12px; }
table { width: 100%; border-collapse: collapse; page-break-inside: auto; }
thead { display: table-header-group; }
tr { page-break-inside: avoid; page-break-after: auto; }
th, td { border: 1px solid #d1d5db; padding: 5px 7px; font-size: 11px; }
th { background-color: #f9fafb; font-weight: 600; text-align: center; }
.num { text-align: right; }
.total-row { font-weight: bold; background-color: #f3f4f6; }
.total-row td { font-weight: bold; }
</style></head>
<body><h1>${escapeHtml(title)}</h1><div class="sub">${escapeHtml(displaySubtitle)}</div><table>${theadHtml}${tbodyHtml}</table></body></html>`;
}

export function printCsvAsPdf(options: PrintCsvOptions): void {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  const html = generatePrintHtml(options);
  if (!html) return;

  const iframe = document.createElement("iframe");
  Object.assign(iframe.style, { position: "fixed", right: "0", bottom: "0", width: "0", height: "0", border: "none", visibility: "hidden" });
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document || iframe.contentDocument;
  if (!doc) {
    if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
    return;
  }
  doc.open();
  doc.write(html);
  doc.close();

  try {
    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();
  } catch (err) {
    console.error("print failed", err);
  } finally {
    setTimeout(() => {
      if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
    }, 1000);
  }
}

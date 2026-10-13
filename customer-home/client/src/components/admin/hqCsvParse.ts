export type HqCsvRow = { sellerCode: string; receivedAt: string; amount: number; modelName: string; status: string };

function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (quoted && line[i + 1] === '"') { cur += '"'; i++; } else quoted = !quoted;
    } else if (ch === "," && !quoted) { out.push(cur.trim()); cur = ""; } else cur += ch;
  }
  out.push(cur.trim());
  return out;
}

export function parseHqCsv(text: string): { rows: HqCsvRow[]; skipped: number } {
  const lines = text.trim().split(/\r?\n/).filter((l) => l.trim().length > 0);
  const rows: HqCsvRow[] = [];
  let skipped = 0;
  for (const line of lines.slice(1)) {
    const [sellerCode = "", receivedAt = "", amountStr = "", modelName = "", status = ""] = splitCsvLine(line);
    const cleaned = amountStr.replace(/[,\s원]/g, "");
    if (!sellerCode || !receivedAt || !/^-?\d+(\.\d+)?$/.test(cleaned)) { skipped++; continue; }
    rows.push({ sellerCode, receivedAt, amount: Math.round(Number(cleaned)), modelName, status });
  }
  return { rows, skipped };
}

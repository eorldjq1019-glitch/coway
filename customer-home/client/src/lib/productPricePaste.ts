import type { TermMonths, Channel, CareTypeConfig } from "@shared/pricing";

export interface ApplyPricePasteParams {
  cells: Record<string, any>;
  terms: TermMonths[];
  careTypes: CareTypeConfig[];
  channel: Channel;
  startTerm: TermMonths;
  startCare: string;
  text: string;
}

export function applyPricePaste({
  cells,
  terms,
  careTypes,
  channel,
  startTerm,
  startCare,
  text,
}: ApplyPricePasteParams): Record<string, any> {
  const startRow = terms.indexOf(startTerm);
  const startCol = careTypes.findIndex((c) => c.type === startCare);
  if (startRow === -1 || startCol === -1) return { ...cells };

  // 마지막 줄바꿈 하나만 떼고 행·열 모양 보존 (\r\n 또는 \n 또는 \r)
  const trimmed = text.endsWith("\r\n")
    ? text.slice(0, -2)
    : text.endsWith("\n") || text.endsWith("\r")
    ? text.slice(0, -1)
    : text;

  const lines = trimmed.split(/\r\n|\r|\n/);
  const nextCells = { ...cells };

  lines.forEach((line, rIdx) => {
    const targetRow = startRow + rIdx;
    if (targetRow < 0 || targetRow >= terms.length) return;
    const t = terms[targetRow];

    const row = line.split("\t");
    row.forEach((val, cIdx) => {
      const targetCol = startCol + cIdx;
      if (targetCol < 0 || targetCol >= careTypes.length) return;
      const c = careTypes[targetCol];

      const digits = val.replace(/[^0-9]/g, "");
      if (!digits) return; // 숫자 아닌 칸·빈 칸 건너뜀 (0으로 쓰지 않음)
      const num = parseInt(digits, 10);
      if (isNaN(num)) return;

      const key = `${channel}:${t}:${c.type}`;
      const existing = nextCells[key] ?? {};
      nextCells[key] = { ...existing, monthlyFee: num };
    });
  });

  return nextCells;
}

/** "YYYY-MM-DD" (한국 날짜) → 그날 00:00 / 23:59:59.999 KST 의 Date */
function parse(ymd: string): [number, number, number] {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  if (!m) throw new Error(`Invalid date: ${ymd}`);
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const chk = new Date(Date.UTC(y, mo - 1, d));
  if (chk.getUTCFullYear() !== y || chk.getUTCMonth() !== mo - 1 || chk.getUTCDate() !== d) throw new Error(`Invalid date: ${ymd}`);
  return [y, mo, d];
}

export function kstDayStart(ymd: string): Date {
  const [y, mo, d] = parse(ymd);
  return new Date(Date.UTC(y, mo - 1, d) - 9 * 3600000);
}

export function kstDayEnd(ymd: string): Date {
  const [y, mo, d] = parse(ymd);
  return new Date(Date.UTC(y, mo - 1, d) + 24 * 3600000 - 9 * 3600000 - 1);
}

export function visitorRange(days: number, nowMs: number): { from: number; to: number } {
  const to = Math.floor(nowMs / 60000) * 60000;
  return { from: to - days * 86400000, to };
}

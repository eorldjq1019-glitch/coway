// 온라인 대리점 기준: 계약 체결 이후 모든 단계를 계약으로 센다(사장님 10-21). 설치 완료를 따로 세지 않는다
export const WON_STAGES = [
  "won",
  "contract_ready",
  "submitted-to-hq",
  "hq-review",
  "contract-sent",
  "install-scheduled",
  "installed",
] as const;
export type WonStage = (typeof WON_STAGES)[number];

export function isWonStage(stage: unknown): stage is WonStage {
  return typeof stage === "string" && (WON_STAGES as readonly string[]).includes(stage);
}

export function stageOf(lead: any): string | null {
  return lead?.leadStage ?? lead?.status ?? null;
}

export function isWon(lead: any): boolean {
  return isWonStage(stageOf(lead));
}

export function toDate(v: any): Date | null {
  if (!v) return null;
  const d = typeof v.toDate === "function" ? v.toDate() : v instanceof Date ? v : new Date(v);
  return isNaN(d.getTime()) ? null : d;
}

export function calculateMedian(nums: number[]): number | null {
  if (!nums.length) return null;
  const s = [...nums].sort((a, b) => a - b), m = Math.floor(s.length / 2);
  return s.length % 2 !== 0 ? Math.round(s[m]) : Math.round((s[m - 1] + s[m]) / 2);
}

export function getProductName(pId: string, src: any): string {
  if (!src) return "삭제된 제품";
  if (src instanceof Map) return src.get(pId) || "삭제된 제품";
  if (Array.isArray(src)) return src.find((p) => p.id === pId)?.name || "삭제된 제품";
  return (typeof src === "object" && src[pId]) || "삭제된 제품";
}

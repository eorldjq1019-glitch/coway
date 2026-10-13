import { getSystemConfig } from "./admin.systemConfig.js";

const inRange = (v: unknown, min: number, max: number, dflt: number): number =>
  typeof v === "number" && Number.isInteger(v) && v >= min && v <= max ? v : dflt;

/** 시스템 설정 sla 값에서 처리 기한(분)을 뽑는다. urgent·high 는 긴급 시간. */
export function slaMinutesFrom(valueJson: unknown, priority?: string | null): number {
  const vj = (valueJson && typeof valueJson === "object" ? valueJson : {}) as Record<string, unknown>;
  const urgent = priority === "urgent" || priority === "high";
  return urgent ? inRange(vj.emergencySla, 5, 120, 30) : inRange(vj.normalSla, 30, 1440, 240);
}

export async function getSlaMinutes(priority?: string | null): Promise<number> {
  try {
    const cfg = await getSystemConfig("sla");
    return slaMinutesFrom(cfg?.valueJson, priority);
  } catch {
    return slaMinutesFrom(undefined, priority);
  }
}

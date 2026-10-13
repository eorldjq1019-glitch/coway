import { listFeatureFlags } from "./featureFlags.js";

const TTL_MS = 30_000;
const TIMEOUT_MS = 1_500;
let cached: { value: boolean; at: number } | null = null;

export function __resetLockFlagCache(): void {
  cached = null;
}

/** 개발자 센터 "consultation_lock" 스위치. 항목 없음·조회 실패·타임아웃이면 true(잠금 유지). */
export async function isConsultationLockEnabled(): Promise<boolean> {
  const now = Date.now();
  if (cached && now - cached.at < TTL_MS) return cached.value;
  let value = true;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const flags = await Promise.race([
      listFeatureFlags(),
      new Promise<null>((resolve) => { timer = setTimeout(() => resolve(null), TIMEOUT_MS); }),
    ]);
    const flag = flags?.find((f) => f.key === "consultation_lock");
    if (flag) value = flag.isEnabled !== false;
  } catch {
    value = true;
  } finally {
    if (timer) clearTimeout(timer);
  }
  cached = { value, at: Date.now() };
  return value;
}

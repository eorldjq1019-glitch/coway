const HHMM_REGEX = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

export function isWithinWorkHours(nowHHMM: string, start?: string, end?: string): boolean {
  if (!start || !end || typeof start !== "string" || typeof end !== "string") {
    return true;
  }
  const s = start.trim();
  const e = end.trim();
  if (!HHMM_REGEX.test(s) || !HHMM_REGEX.test(e)) {
    return true;
  }
  if (s === e) {
    return true;
  }
  if (s < e) {
    return nowHHMM >= s && nowHHMM < e;
  }
  return nowHHMM >= s || nowHHMM < e;
}

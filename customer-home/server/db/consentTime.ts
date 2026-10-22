/** 동의 시각 저장값(Date·Firestore Timestamp·문자열)을 Date 로 해석한다. 해석 불가 값은 null (shared/kst.ts toKstDate 처럼 현재 시각으로 대체하지 않는다). */
export function toConsentDate(v: unknown): Date | null {
  if (v instanceof Date) return Number.isFinite(v.getTime()) ? v : null;
  if (v && typeof v === "object" && typeof (v as { toDate?: unknown }).toDate === "function") {
    const d = (v as { toDate: () => unknown }).toDate();
    return d instanceof Date && Number.isFinite(d.getTime()) ? d : null;
  }
  if (typeof v !== "string") return null;
  const s = v.trim();
  if (!s || !Number.isFinite(Date.parse(s))) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (m) {
    const y = Number(m[1]);
    const mo = Number(m[2]);
    const day = Number(m[3]);
    if (mo < 1 || mo > 12 || day < 1 || day > new Date(Date.UTC(y, mo, 0)).getUTCDate()) return null;
  }
  return new Date(Date.parse(s));
}

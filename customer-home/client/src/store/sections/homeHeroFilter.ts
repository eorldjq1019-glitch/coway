export interface HeroBannerLike {
  endAt?: string | Date | null;
}

export function isHeroBannerVisible(b?: HeroBannerLike | null, now: Date = new Date()): boolean {
  if (!b || !b.endAt) return true;
  const targetTime = new Date(b.endAt).getTime();
  if (Number.isNaN(targetTime)) return false;
  if (targetTime <= now.getTime()) return false;
  return true;
}

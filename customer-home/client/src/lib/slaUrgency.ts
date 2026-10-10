export function isSlaUrgent(slaDueAt: unknown, now = Date.now()): boolean {
  if (slaDueAt === null || slaDueAt === undefined || slaDueAt === "") {
    return false;
  }
  const due = new Date(slaDueAt as any).getTime();
  if (Number.isNaN(due)) {
    return false;
  }
  return due - now < 3600000;
}

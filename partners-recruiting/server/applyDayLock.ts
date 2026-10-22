import { TRPCError } from "@trpc/server";
import { getSetting } from "./db/core.js";
import { captureServerError } from "./_core/monitoring.js";

export function kstWeekday(now: Date = new Date()): number {
  const kstTime = new Date(now.getTime() + 9 * 60 * 60 * 1000);
  return kstTime.getUTCDay();
}

export async function assertApplyDayOpen(now: Date = new Date()): Promise<void> {
  let raw: string | undefined;
  try {
    raw = await getSetting("applyLockedWeekdays");
  } catch (err) {
    await captureServerError(err, { stage: "applyDayLock.read" });
    return;
  }
  if (!raw) return;
  let lockedDays: number[] = [];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.every((n) => typeof n === "number" && Number.isInteger(n) && n >= 0 && n <= 6)) {
      lockedDays = parsed;
    }
  } catch {
    return;
  }

  const today = kstWeekday(now);
  if (lockedDays.includes(today)) {
    throw new TRPCError({
      code: "PRECONDITION_FAILED",
      message: "오늘은 세컨드잡 신청을 받지 않는 날입니다. 다른 요일에 다시 신청해 주세요.",
    });
  }
}

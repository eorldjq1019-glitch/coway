/**
 * KST (Korea Standard Time, UTC+9) Date Formatting Utilities
 */

export function toKstDate(input: Date | string | number | { toDate?: () => Date } = new Date()): Date {
  if (input && typeof (input as any).toDate === "function") {
    return (input as any).toDate();
  }
  const d = input instanceof Date ? input : new Date(input as any);
  if (isNaN(d.getTime())) return new Date();
  return d;
}

export function monthKeyKst(input: Date | string | number = new Date()): string {
  const d = toKstDate(input);
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
  });
  return formatter.format(d).slice(0, 7);
}

export function ymdKst(input: Date | string | number = new Date()): string {
  const d = toKstDate(input);
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return formatter.format(d);
}

export function hourKst(input: Date | string | number = new Date()): number {
  const d = toKstDate(input);
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Seoul",
    hour: "numeric",
    hour12: false,
  });
  return parseInt(formatter.format(d), 10);
}

export function startOfDayKst(input: Date | string | number = new Date()): Date {
  const ymd = ymdKst(input);
  return new Date(`${ymd}T00:00:00+09:00`);
}

export function toKstDateString(input: Date | string | number = new Date()): string {
  return ymdKst(input);
}

export function hhmmKst(input: Date | string | number = new Date()): string {
  const d = toKstDate(input);
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Seoul",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(d).replace(/\D/g, "");
}


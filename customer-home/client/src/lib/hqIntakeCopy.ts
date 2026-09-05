import krHolidaysData from "../../../shared/krHolidays.json";

export interface IntakeFieldItem {
  field: {
    key: string;
    label: string;
    type?: string;
    hqOrder: number;
  };
  value: any;
}

export function buildHqIntakeCopy(
  fields: IntakeFieldItem[],
  options: { revealSensitive?: boolean } = {}
): string {
  const sorted = [...fields].sort((a, b) => (a.field.hqOrder ?? 999) - (b.field.hqOrder ?? 999));
  const lines = sorted.map(({ field, value }) => {
    let valStr = value != null ? String(value).trim() : "";
    if (field.type === "sensitive") {
      if (!options.revealSensitive) {
        valStr = valStr ? `****-****-${valStr.slice(-4)}` : "미입력";
      }
    }
    return `${field.label}: ${valStr || "-"}`;
  });
  return lines.join("\n");
}

import { ymdKst, hourKst, startOfDayKst } from "../../../shared/kst.js";

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

export function isKrHoliday(date: Date): boolean {
  const ymd = ymdKst(date);
  const [year] = ymd.split("-");
  const holidays: string[] = (krHolidaysData as Record<string, string[]>)[year] || [];
  return holidays.includes(ymd);
}

export function getNextBusinessDay(fromDate: Date = new Date()): Date {
  const hKst = hourKst(fromDate);
  let curMs = startOfDayKst(fromDate).getTime();
  if (hKst >= 16) {
    curMs += ONE_DAY_MS;
  }
  curMs += ONE_DAY_MS;
  while (true) {
    const curDate = new Date(curMs);
    const ymd = ymdKst(curDate);
    const dow = new Date(`${ymd}T12:00:00+09:00`).getDay();
    if (dow !== 0 && dow !== 6 && !isKrHoliday(curDate)) {
      return new Date(`${ymd}T09:00:00+09:00`);
    }
    curMs += ONE_DAY_MS;
  }
}

export function getHqDeliveryNotice(submittedAt: Date = new Date()): string {
  const nextDay = getNextBusinessDay(submittedAt);
  const ymd = ymdKst(nextDay);
  const [, m, d] = ymd.split("-").map(Number);
  const dow = new Date(`${ymd}T12:00:00+09:00`).getDay();
  const days = ["일", "월", "화", "수", "목", "금", "토"];
  const dayName = days[dow];
  return `16시 이전 접수 완료건은 익영업일(${m}월 ${d}일 ${dayName}요일)에 본사 설치기사가 배정되어 고객님께 사전 연락드립니다.`;
}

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

export function isKrHoliday(date: Date): boolean {
  const year = date.getFullYear().toString();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  const ymd = `${year}-${m}-${d}`;
  const holidays: string[] = (krHolidaysData as Record<string, string[]>)[year] || [];
  return holidays.includes(ymd);
}

export function getNextBusinessDay(fromDate: Date = new Date()): Date {
  const cur = new Date(fromDate.getTime());
  // 16시 이후 접수면 다음날부터 기산
  const kstHours = (cur.getUTCHours() + 9) % 24;
  if (kstHours >= 16) {
    cur.setDate(cur.getDate() + 1);
  }

  // 익영업일 찾기 (최소 1일 뒤)
  cur.setDate(cur.getDate() + 1);
  while (cur.getDay() === 0 || cur.getDay() === 6 || isKrHoliday(cur)) {
    cur.setDate(cur.getDate() + 1);
  }
  return cur;
}

export function getHqDeliveryNotice(submittedAt: Date = new Date()): string {
  const nextDay = getNextBusinessDay(submittedAt);
  const m = nextDay.getMonth() + 1;
  const d = nextDay.getDate();
  const days = ["일", "월", "화", "수", "목", "금", "토"];
  const dayName = days[nextDay.getDay()];
  return `16시 이전 접수 완료건은 익영업일(${m}월 ${d}일 ${dayName}요일)에 본사 설치기사가 배정되어 고객님께 사전 연락드립니다.`;
}

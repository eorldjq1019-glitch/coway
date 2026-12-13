/**
 * 구글시트 업로드 → 유입 인원 행 만들기. 순수 함수(파일·DB·React 없음).
 * 유입 경로 2개: 메타 광고 시트(A) = meta_sheet, 카톡 상담 시트(B) = kakao_sheet.
 */
import { normalizePhoneKr } from "./phoneNormalize.js";
import type { LeadImportColumnMap, LeadImportField } from "./leadImportColumns.js";

export const LEAD_IMPORT_SOURCES = ["meta_sheet", "kakao_sheet"] as const;
export type LeadImportSource = (typeof LEAD_IMPORT_SOURCES)[number];
export const LEAD_IMPORT_SOURCE_LABELS: Record<LeadImportSource, string> = {
  meta_sheet: "메타 광고",
  kakao_sheet: "카톡 상담",
};

export const LEAD_IMPORT_MAX_ROWS = 500;
export const LEAD_IMPORT_NAME_FALLBACK = "이름 미기재";

export type LeadImportRow = {
  rowNo: number;
  name: string;
  phone: string;
  note?: string;
  receivedAt?: string;
  product?: string;
  region?: string;
  campaign?: string;
};

export type LeadImportIssue = { rowNo: number; reason: "invalid_phone" | "duplicate_in_file" };

/** 메타 리드 내보내기의 "p:+8210..." 형식까지 받아 숫자만 남긴다. */
export function cleanPhoneCell(raw: string): string {
  const s = raw.trim().replace(/^p:\s*/i, "");
  return normalizePhoneKr(s);
}

export function isValidKrPhone(digits: string): boolean {
  return /^0\d{8,10}$/.test(digits);
}

/**
 * 시트 날짜 문자열 → ISO. 시간대가 없으면 한국 시간(+09:00)으로 본다.
 * 받는 형식: 2026-12-01 13:22(:11), 2026/12/01, 2026. 12. 1 오후 1:22:11, ISO(시간대 포함).
 */
export function parseReceivedAt(raw: string): string | undefined {
  const s = raw.trim();
  if (!s) return undefined;
  if (/[T ]\d{1,2}:\d{2}.*(Z|[+-]\d{2}:?\d{2})$/.test(s)) {
    const d = new Date(s.replace(/([+-]\d{2})(\d{2})$/, "$1:$2"));
    return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
  }
  const m = s.match(/^(\d{4})[-./]\s*(\d{1,2})[-./]\s*(\d{1,2})\.?(?:\s+(오전|오후|AM|PM)?\s*(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(오전|오후|AM|PM)?)?$/i);
  if (!m) return undefined;
  const [, y, mo, d, ap1, hh, mi, ss, ap2] = m;
  let hour = Number(hh ?? 0);
  const ampm = (ap1 ?? ap2 ?? "").toUpperCase();
  if ((ampm === "오후" || ampm === "PM") && hour < 12) hour += 12;
  if ((ampm === "오전" || ampm === "AM") && hour === 12) hour = 0;
  const pad = (v: number | string) => String(v).padStart(2, "0");
  const iso = `${y}-${pad(mo ?? 1)}-${pad(d ?? 1)}T${pad(hour)}:${pad(mi ?? 0)}:${pad(ss ?? 0)}+09:00`;
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

function cellOf(row: string[], map: LeadImportColumnMap, field: LeadImportField, max: number): string | undefined {
  const idx = map[field];
  if (idx === undefined) return undefined;
  const v = (row[idx] ?? "").trim();
  return v ? v.slice(0, max) : undefined;
}

/**
 * 표(첫 줄 = 머리글) → 업로드할 행 + 문제 행. 같은 파일 안 같은 번호는 첫 줄만 남긴다.
 * rowNo 는 시트에서 보이는 줄 번호(머리글 = 1)다.
 */
export function buildImportRows(table: string[][], map: LeadImportColumnMap): { rows: LeadImportRow[]; issues: LeadImportIssue[] } {
  const rows: LeadImportRow[] = [];
  const issues: LeadImportIssue[] = [];
  const seen = new Set<string>();
  table.slice(1).forEach((cells, i) => {
    const rowNo = i + 2;
    const phone = cleanPhoneCell(cellOf(cells, map, "phone", 40) ?? "");
    if (!isValidKrPhone(phone)) {
      issues.push({ rowNo, reason: "invalid_phone" });
      return;
    }
    if (seen.has(phone)) {
      issues.push({ rowNo, reason: "duplicate_in_file" });
      return;
    }
    seen.add(phone);
    const rawDate = cellOf(cells, map, "receivedAt", 60);
    rows.push({
      rowNo,
      name: cellOf(cells, map, "name", 80) ?? LEAD_IMPORT_NAME_FALLBACK,
      phone,
      note: cellOf(cells, map, "note", 2000),
      receivedAt: rawDate ? parseReceivedAt(rawDate) : undefined,
      product: cellOf(cells, map, "product", 120),
      region: cellOf(cells, map, "region", 120),
      campaign: cellOf(cells, map, "campaign", 120),
    });
  });
  return { rows, issues };
}

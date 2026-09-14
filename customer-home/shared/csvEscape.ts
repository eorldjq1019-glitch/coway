/**
 * Spreadsheet cell and CSV escaping utilities
 * - Neutralizes formula injection (=, +, -, @, \t, \r) by prepending a single quote (')
 * - Escapes double quotes and encloses in quotes for CSV compliance
 */

export function escapeSpreadsheetCell(val: unknown): string {
  if (val === null || val === undefined) return "";
  const str = typeof val === "object" ? JSON.stringify(val) : String(val);
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

export function escapeCsv(val: unknown): string {
  if (val === null || val === undefined) return '""';
  const escaped = escapeSpreadsheetCell(val);
  return `"${escaped.replace(/"/g, '""')}"`;
}

export const escapeCsvCell = escapeCsv;

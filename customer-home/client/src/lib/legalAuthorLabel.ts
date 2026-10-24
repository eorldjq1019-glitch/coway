export function legalAuthorLabel(v?: string | null): string {
  if (!v) return "시스템";
  if (/^(claude|system|qa)/i.test(v) || v.includes("@")) {
    return "시스템";
  }
  return v;
}

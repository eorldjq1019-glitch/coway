/**
 * RFC 5545 Text Value Escaping
 * Replaces backslash, semicolon, comma, and newlines. Removes CR.
 */
export function escapeIcsText(text: string | null | undefined): string {
  if (!text) return "";
  return text
    .replace(/\r/g, "")
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\n/g, "\\n");
}

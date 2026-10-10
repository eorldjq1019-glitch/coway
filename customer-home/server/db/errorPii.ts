import { maskEmail } from "../../shared/pii.js";
import { maskTokenPath } from "../../shared/tokenPath.js";

export function maskErrorPii(text?: string | null): string {
  if (!text || typeof text !== "string") return "";
  return maskTokenPath(text)
    .replace(/(?<!\d)(\d{6})[-–.\s]?[0-9]\d{6}(?!\d)/g, "$1-*******")
    .replace(/(?:(\+82[- ]?)?0?(1[016789]))[- ]?(\d{3,4})[- ]?(\d{4})/g, (_m, p1, p2, _p3, p4) => `${p1 ? `${p1}${p2}` : `0${p2}`}-****-${p4}`)
    .replace(/(?<!\d)(\+82[-. ]?\d{1,2})[-. )]?(\d{3,4})[-. ]?(\d{4})(?!\d)/g, "$1-****-$3")
    .replace(/(?<!\d)(0\d{1,2})[-. )]?(\d{3,4})[-. ]?(\d{4})(?!\d)/g, "$1-****-$3")
    .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, (match) => maskEmail(match));
}

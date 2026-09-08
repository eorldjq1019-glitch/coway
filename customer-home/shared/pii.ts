/**
 * 🔒 PII Masking & Privacy Utilities (PIPA Compliance)
 * - Masks sensitive personal information: phone, email, name, address, etc.
 * - Used in logs, Sentry monitoring, and public responses.
 */

export function maskPhoneNumber(phone?: string | null): string {
  if (!phone || typeof phone !== "string") return "****";
  const trimmed = phone.trim();
  if (!trimmed) return "****";

  const cleaned = trimmed.replace(/[^0-9]/g, "");
  if (cleaned.startsWith("02") && cleaned.length === 10) {
    return `${cleaned.slice(0, 2)}-****-${cleaned.slice(6)}`;
  }
  if (cleaned.length === 11) {
    return `${cleaned.slice(0, 3)}-****-${cleaned.slice(7)}`;
  }
  if (cleaned.length === 10) {
    return `${cleaned.slice(0, 3)}-***-${cleaned.slice(6)}`;
  }
  if (cleaned.length >= 8 && cleaned.length <= 12) {
    return `${cleaned.slice(0, 3)}****${cleaned.slice(-4)}`;
  }
  return "****";
}

export function maskEmail(email?: string | null): string {
  if (!email || typeof email !== "string" || !email.includes("@")) return "*****";
  const trimmed = email.trim();
  const [local, domain] = trimmed.split("@");
  if (!local || !domain) return "*****";
  if (local.length <= 2) {
    return `${local[0]}*@${domain}`;
  }
  const visible = local.slice(0, 2);
  return `${visible}${"*".repeat(local.length - 2)}@${domain}`;
}

export function maskName(name?: string | null): string {
  if (!name || typeof name !== "string") return "****";
  const trimmed = name.trim();
  if (!trimmed) return "****";
  if (trimmed.length <= 1) return "*";
  if (trimmed.length === 2) return `${trimmed[0]}*`;
  return `${trimmed[0]}${"*".repeat(trimmed.length - 2)}${trimmed.slice(-1)}`;
}

export function maskAddress(address?: string | null): string {
  if (!address || typeof address !== "string") return "";
  const trimmed = address.trim();
  if (!trimmed) return "";
  const parts = trimmed.split(" ");
  if (parts.length <= 2) return `${parts[0]} ***`;
  return `${parts.slice(0, 2).join(" ")} *****`;
}

const PII_KEY_REGEX = /(?:phone|email|name|address|customerName|customerPhone|contact|residentNumber|rrn)/i;

export function maskPii<T = any>(data: T): T {
  if (data === null || data === undefined) return data;

  if (typeof data === "string") {
    if (/^01[016789]-?\d{3,4}-?\d{4}$/.test(data)) {
      return maskPhoneNumber(data) as unknown as T;
    }
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data)) {
      return maskEmail(data) as unknown as T;
    }
    return data;
  }

  if (Array.isArray(data)) {
    return data.map((item) => maskPii(item)) as unknown as T;
  }

  if (typeof data === "object") {
    const result: Record<string, any> = {};
    for (const [key, value] of Object.entries(data)) {
      if (PII_KEY_REGEX.test(key)) {
        if (typeof value === "string") {
          if (/phone|contact/i.test(key)) {
            result[key] = maskPhoneNumber(value);
          } else if (/email/i.test(key)) {
            result[key] = maskEmail(value);
          } else if (/address/i.test(key)) {
            result[key] = maskAddress(value);
          } else {
            result[key] = maskName(value);
          }
        } else {
          result[key] = maskPii(value);
        }
      } else {
        result[key] = maskPii(value);
      }
    }
    return result as T;
  }

  return data;
}

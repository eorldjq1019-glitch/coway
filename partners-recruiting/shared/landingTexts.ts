import fieldsData from "./landingTextFields.json" with { type: "json" };

export interface LandingTextField {
  key: string;
  section: string;
  label: string;
  default: string;
  max: number;
  multiline?: boolean;
  highlightClass?: string;
}

export const LANDING_TEXT_FIELDS: readonly LandingTextField[] = fieldsData as readonly LandingTextField[];

export const LANDING_TEXT_FIELD_MAP = new Map<string, LandingTextField>(
  LANDING_TEXT_FIELDS.map((f) => [f.key, f])
);

export const LANDING_TEXT_DEFAULTS: Record<string, string> = Object.fromEntries(
  LANDING_TEXT_FIELDS.map((f) => [f.key, f.default])
);

export function sanitizeLandingTexts(raw: unknown): Record<string, string> {
  if (!raw) return {};

  let obj: Record<string, unknown> | null = null;
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        obj = parsed as Record<string, unknown>;
      }
    } catch {
      return {};
    }
  } else if (typeof raw === "object" && !Array.isArray(raw)) {
    obj = raw as Record<string, unknown>;
  }

  if (!obj) return {};

  const result: Record<string, string> = {};
  for (const [key, val] of Object.entries(obj)) {
    const field = LANDING_TEXT_FIELD_MAP.get(key);
    if (!field) continue;
    if (typeof val !== "string") continue;
    const trimmed = val.trim();
    if (!trimmed) continue;
    if (trimmed.length > field.max) continue;
    result[key] = trimmed;
  }

  return result;
}

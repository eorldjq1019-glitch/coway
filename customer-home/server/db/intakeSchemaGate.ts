import { listFeatureFlags } from "./featureFlags.js";
import { getIntakeSchema } from "./intakePackets.js";
import type { IntakeSchema } from "../../shared/intakeRules.js";

export async function isRrnCollectionEnabled(): Promise<boolean> {
  try {
    const flags = await listFeatureFlags();
    const flag = flags.find((f) => f.key === "rrn_collection");
    return flag?.isEnabled === true;
  } catch {
    return false;
  }
}

export function filterSensitiveFields<T extends { fields: Array<{ type?: string; [key: string]: any }> }>(
  schema: T,
  enabled: boolean
): T {
  if (enabled) return schema;
  return {
    ...schema,
    fields: schema.fields.filter((f) => f.type !== "sensitive"),
  };
}

export function stripSensitiveValues(
  values: Record<string, any>,
  rawSchema: { fields: Array<{ key: string; type?: string }> },
  enabled: boolean
): Record<string, any> {
  if (enabled || !values || typeof values !== "object") return values;
  const sensitiveKeys = new Set(
    rawSchema.fields.filter((f) => f.type === "sensitive").map((f) => f.key)
  );
  if (sensitiveKeys.size === 0) return values;
  const cleaned: Record<string, any> = {};
  for (const [k, v] of Object.entries(values)) {
    if (!sensitiveKeys.has(k)) {
      cleaned[k] = v;
    }
  }
  return cleaned;
}

export async function getEffectiveIntakeSchema(): Promise<IntakeSchema> {
  const schema = await getIntakeSchema();
  const enabled = await isRrnCollectionEnabled();
  return filterSensitiveFields(schema, enabled);
}


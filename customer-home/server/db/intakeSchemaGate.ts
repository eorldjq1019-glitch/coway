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

export async function getEffectiveIntakeSchema(): Promise<IntakeSchema> {
  const schema = await getIntakeSchema();
  const enabled = await isRrnCollectionEnabled();
  return filterSensitiveFields(schema, enabled);
}

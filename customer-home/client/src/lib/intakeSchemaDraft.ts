import { ADMIN_STATE_TEXT } from "./adminStateText";
import type { IntakeSchemaField } from "@shared/intakeRules";

export interface ValidateDraftResult {
  ok: boolean;
  error?: string;
}

export function validateIntakeSchemaDraft(
  fields: IntakeSchemaField[]
): ValidateDraftResult {
  for (const field of fields) {
    if (field.type === "select") {
      const validOptions = (field.options || []).filter(
        (opt) => typeof opt === "string" && opt.trim().length > 0
      );
      if (validOptions.length === 0) {
        return {
          ok: false,
          error: ADMIN_STATE_TEXT.selectOptionsEmptyError,
        };
      }
    }
  }
  return { ok: true };
}

import {
  evaluateIntakePacket,
  type IntakeSchema,
  type ContractorType,
  type IntakeSchemaField,
} from "../../shared/intakeRules.js";
import type { IntakePacket } from "./intakePackets.js";

export function rebuildHqOrderedFields(
  schema: IntakeSchema,
  contractorType: ContractorType,
  values: Record<string, any>
): Array<{ field: IntakeSchemaField; value: any }> {
  return evaluateIntakePacket(schema, contractorType, values).hqOrderedFields;
}

export function buildPacketView(
  schema: IntakeSchema,
  data: Record<string, any>,
  values?: Record<string, any>
): IntakePacket {
  const contractorType: ContractorType = data.contractorType || "individual";
  const sourceValues = values !== undefined ? values : data.values;
  const effectiveValues =
    sourceValues && typeof sourceValues === "object" && !Array.isArray(sourceValues)
      ? sourceValues
      : {};
  const evalResult = evaluateIntakePacket(schema, contractorType, effectiveValues);
  const { hqOrderedFields: _h, isReady: _r, missingKeys: _m, schemaVersion: _s, ...rest } = data;

  return {
    ...rest,
    consultationId: data.consultationId,
    contractorType,
    schemaVersion: schema.version,
    isReady: evalResult.isReady,
    missingKeys: evalResult.missingFields.map((f) => f.key),
    values: effectiveValues,
    hqOrderedFields: evalResult.hqOrderedFields,
    updatedAt: data.updatedAt?.toDate
      ? data.updatedAt.toDate()
      : (data.updatedAt instanceof Date ? data.updatedAt : new Date()),
  };
}



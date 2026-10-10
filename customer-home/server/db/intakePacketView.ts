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
  values: Record<string, any>
): IntakePacket {
  const contractorType: ContractorType = data.contractorType || "individual";
  const evalResult = evaluateIntakePacket(schema, contractorType, values);
  const { hqOrderedFields: _h, isReady: _r, missingKeys: _m, schemaVersion: _s, ...rest } = data;

  const hasStoredValues = data.values !== undefined;
  const isReady = hasStoredValues ? evalResult.isReady : (data.isReady ?? evalResult.isReady);
  const missingKeys = hasStoredValues
    ? evalResult.missingFields.map((f) => f.key)
    : (data.missingKeys ?? evalResult.missingFields.map((f) => f.key));
  const schemaVersion = hasStoredValues ? schema.version : (data.schemaVersion ?? schema.version);

  return {
    ...rest,
    consultationId: data.consultationId,
    contractorType,
    schemaVersion,
    isReady,
    missingKeys,
    values,
    hqOrderedFields: evalResult.hqOrderedFields,
    updatedAt: data.updatedAt?.toDate
      ? data.updatedAt.toDate()
      : (data.updatedAt instanceof Date ? data.updatedAt : new Date()),
  };
}

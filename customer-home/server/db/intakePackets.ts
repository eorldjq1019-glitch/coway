import { firestore } from "../_core/firestore.js";
import { Timestamp } from "@google-cloud/firestore";
import {
  DEFAULT_INTAKE_SCHEMA,
  evaluateIntakePacket,
  IntakeSchema,
  ContractorType,
  IntakeSchemaField,
} from "../../shared/intakeRules.js";
import { validateSensitiveFieldType } from "../_core/sensitiveEnvelope.js";
import { deleteSensitiveEnvelope } from "./sensitiveEnvelopes.js";

export interface IntakePacket {
  consultationId: string;
  contractorType: ContractorType;
  schemaVersion: number;
  isReady: boolean;
  missingKeys: string[];
  values: Record<string, any>;
  hqOrderedFields: Array<{ field: IntakeSchemaField; value: any }>;
  updatedAt: Date;
}

export async function getIntakeSchema(): Promise<IntakeSchema> {
  try {
    const snap = await firestore.collection("systemConfigs").doc("intakeSchema").get();
    if (snap.exists && Array.isArray(snap.data()?.fields)) {
      return snap.data() as IntakeSchema;
    }
  } catch {}
  return DEFAULT_INTAKE_SCHEMA;
}

export async function saveIntakeSchema(
  schema: IntakeSchema,
  actor: { id: string; name: string }
): Promise<IntakeSchema> {
  // sensitive 타입 필드 검사 (카드 불가)
  for (const f of schema.fields) {
    if (f.type === "sensitive") {
      validateSensitiveFieldType("sensitive", `${f.key} ${f.label}`);
    }
  }

  const newVersion = (schema.version || 1) + 1;
  const updatedSchema: IntakeSchema = {
    ...schema,
    version: newVersion,
  };

  await firestore.collection("systemConfigs").doc("intakeSchema").set(updatedSchema);
  await firestore.collection("auditLogs").add({
    action: "intake_schema_update",
    actorId: actor.id,
    actorName: actor.name,
    version: newVersion,
    createdAt: Timestamp.now(),
  }).catch(() => {});

  return updatedSchema;
}

export async function buildOrUpdateIntakePacket(
  consultationId: string,
  newValues: Record<string, any> = {},
  contractorType: ContractorType = "individual"
): Promise<IntakePacket> {
  const leadDoc = await firestore.collection("consultationRequests").doc(consultationId).get();
  const leadData = (leadDoc.exists ? leadDoc.data() : {}) as any;

  const schema = await getIntakeSchema();

  const existingPacketDoc = await firestore.collection("intakePackets").doc(consultationId).get();
  const existingValues = existingPacketDoc.exists ? (existingPacketDoc.data()?.values || {}) : {};

  // 상담 리드 및 비대면 설치 요청 데이터 자동 병합
  const combinedValues: Record<string, any> = {
    contractorName: leadData.customerName || leadData.name || "",
    phone: leadData.phone || "",
    installAddress: leadData.installAddress || leadData.remoteRequest?.installAddress || "",
    preferredDate1: leadData.preferredDate1 || leadData.remoteRequest?.preferredDate1 || "",
    preferredDate2: leadData.preferredDate2 || leadData.remoteRequest?.preferredDate2 || "",
    ...existingValues,
    ...newValues,
  };

  const evalResult = evaluateIntakePacket(schema, contractorType, combinedValues);

  const packetData = {
    consultationId,
    contractorType,
    schemaVersion: schema.version,
    isReady: evalResult.isReady,
    missingKeys: evalResult.missingFields.map((f) => f.key),
    values: combinedValues,
    hqOrderedFields: evalResult.hqOrderedFields,
    updatedAt: Timestamp.now(),
  };

  await firestore.collection("intakePackets").doc(consultationId).set(packetData);

  return {
    ...packetData,
    updatedAt: new Date(),
  };
}

export async function getIntakePacket(consultationId: string): Promise<IntakePacket | null> {
  const snap = await firestore.collection("intakePackets").doc(consultationId).get();
  if (!snap.exists) return null;
  const data = snap.data() as any;
  return {
    ...data,
    updatedAt: data.updatedAt?.toDate ? data.updatedAt.toDate() : new Date(),
  };
}

export async function submitIntakeToHq(
  consultationId: string,
  actor: { id: string; name: string; role: string }
): Promise<{ success: boolean; schemaVersion: number }> {
  const packet = await getIntakePacket(consultationId);
  if (!packet || !packet.isReady) {
    throw new Error("접수 필수 항목이 아직 완결되지 않아 본사 접수를 진행할 수 없습니다.");
  }

  const now = Timestamp.now();
  await firestore.collection("consultationRequests").doc(consultationId).update({
    leadStage: "submitted-to-hq",
    status: "submitted-to-hq",
    submittedToHqAt: now,
    submittedBy: actor.id,
    schemaVersion: packet.schemaVersion,
  });

  // 활동 로그
  await firestore.collection("consultationActivities").add({
    consultationId,
    type: "stage_changed",
    channel: "internal",
    actorId: actor.id,
    body: "본사 접수 준비 완료(수동 이관 대기)",
    createdAt: now,
  }).catch(() => {});

  return { success: true, schemaVersion: packet.schemaVersion };
}

export async function confirmHqTransferred(
  consultationId: string,
  actor: { id: string; name: string; role: string }
): Promise<{ success: boolean }> {
  const now = Timestamp.now();
  await firestore.collection("consultationRequests").doc(consultationId).update({
    leadStage: "hq-transferred",
    status: "hq-transferred",
    hqTransferredAt: now,
    hqTransferredBy: actor.id,
  });

  await firestore.collection("consultationActivities").add({
    consultationId,
    type: "stage_changed",
    channel: "internal",
    actorId: actor.id,
    body: "본사 이관 완료 확인 (봉투 파기 완료)",
    createdAt: now,
  }).catch(() => {});

  // 상담원이 전산 입력을 확인한 시점에 민감정보 봉투 영구 파기
  await deleteSensitiveEnvelope(consultationId, "hq_transferred").catch(() => {});

  return { success: true };
}

export async function updateLeadHqStage(
  consultationId: string,
  stage: "submitted-to-hq" | "hq-review" | "contract-sent" | "install-scheduled" | "installed",
  actor: { id: string; name: string }
): Promise<void> {
  const now = Timestamp.now();
  await firestore.collection("consultationRequests").doc(consultationId).update({
    leadStage: stage,
    updatedAt: now,
  });

  await firestore.collection("consultationActivities").add({
    consultationId,
    type: "stage_changed",
    channel: "internal",
    actorId: actor.id,
    body: `진행 단계 변경: ${stage}`,
    createdAt: now,
  }).catch(() => {});
}

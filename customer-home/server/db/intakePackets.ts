import { TRPCError } from "@trpc/server";
import { firestore } from "../_core/firestore.js";
import { Timestamp } from "firebase-admin/firestore";
import {
  DEFAULT_INTAKE_SCHEMA, evaluateIntakePacket, IntakeSchema,
  ContractorType, IntakeSchemaField, isAllowedSensitiveField,
} from "../../shared/intakeRules.js";
import { validateSensitiveFieldType } from "../_core/sensitiveEnvelope.js";
import { clearEnvelopeExpiresAt } from "./sensitiveEnvelopes.js";
import { captureServerError } from "../_core/monitoring.js";
import { normalizePhoneKr } from "../../shared/phoneNormalize.js";
import { decryptLeadField } from "./leadCrypto.js";

export interface IntakePacket {
  consultationId: string; contractorType: ContractorType; schemaVersion: number;
  isReady: boolean; missingKeys: string[]; values: Record<string, any>;
  hqOrderedFields: Array<{ field: IntakeSchemaField; value: any }>; updatedAt: Date;
}

export async function getIntakeSchema(): Promise<IntakeSchema> {
  try {
    const snap = await firestore.collection("systemConfigs").doc("intakeSchema").get();
    if (snap.exists && Array.isArray(snap.data()?.fields)) return snap.data() as IntakeSchema;
  } catch (e) { captureServerError(e, { stage: "intakePackets.getSchema" }); }
  return DEFAULT_INTAKE_SCHEMA;
}

export async function saveIntakeSchema(
  schema: IntakeSchema, actor: { id: string; name: string }
): Promise<IntakeSchema> {
  for (const f of schema.fields) {
    if (f.type === "sensitive") {
      validateSensitiveFieldType("sensitive", `${f.key} ${f.label}`);
      if (!isAllowedSensitiveField(f.key, f.label)) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "주민등록번호 및 외국인등록번호만 민감정보 봉투(sensitive)로 설정할 수 있습니다." });
      }
    }
  }
  const newVersion = (schema.version || 1) + 1;
  const updatedSchema: IntakeSchema = { ...schema, version: newVersion };
  await firestore.collection("systemConfigs").doc("intakeSchema").set(updatedSchema);
  try {
    await firestore.collection("auditLogs").add({
      action: "intake_schema_update", actorId: actor.id, actorName: actor.name,
      version: newVersion, createdAt: Timestamp.now(),
    });
  } catch (e) { captureServerError(e, { stage: "intakePackets.auditLog" }); }
  return updatedSchema;
}

/** 항목5: 병합 후 저장될 객체의 모든 문자열 값을 재귀적으로 검사 (배열 포함) */
export function assertNoSensitivePatterns(obj: Record<string, any>, _path = ""): void {
  const rrnPattern = /\d{6}[-–. ]?[1-8]?\d{6,7}/;
  for (const [k, v] of Object.entries(obj)) {
    if (["residentRegistrationNumber", "rrn", "주민번호"].includes(k) && v && String(v).trim()) {
      throw new TRPCError({ code: "BAD_REQUEST", message: "주민등록번호 등 민감정보는 일반 저장할 수 없습니다." });
    }
    if (k === "accountNumber" && v && String(v).trim()) throw new TRPCError({ code: "BAD_REQUEST", message: "계좌번호 등 민감정보는 일반 저장할 수 없습니다." });
    if (v && typeof v === "object") {
      if (Array.isArray(v)) {
        for (const item of v) {
          if (item && typeof item === "object") assertNoSensitivePatterns(item, `${_path}${k}.`);
          else if (typeof item === "string") assertNoSensitivePatterns({ [k]: item }, `${_path}${k}.`);
        }
      } else { assertNoSensitivePatterns(v as Record<string, any>, `${_path}${k}.`); }
      continue;
    }
    if (typeof v !== "string" || !v.trim()) continue;
    const str = v.trim(), norm = normalizePhoneKr(str);
    const isMobile = (s: string) => /^01[016789]\d{7,8}$/.test(s);
    const isLandline = (s: string) => /^0[2-6][1-5]?\d{6,8}$/.test(s);
    if ((k === "phone" || k === "emergencyPhone") && (isMobile(norm) || isLandline(norm))) continue;
    if (rrnPattern.test(str) || (k === "birthOrRegNo" && /^\d{13}$/.test(str.replace(/[^0-9]/g, "")))) {
      throw new TRPCError({ code: "BAD_REQUEST", message: "민감정보 패턴이 감지되었습니다. 민감정보는 보안 입력란에만 입력해 주세요." });
    }
    const digitRuns = str.match(/\d{10,14}/g);
    if (digitRuns) {
      for (const run of digitRuns) {
        const normRun = normalizePhoneKr(run);
        const isMob = isMobile(run) || isMobile(normRun);
        const isLand = isLandline(run) || isLandline(normRun);
        if ((k === "phone" || k === "emergencyPhone") && (isMob || isLand)) continue;
        if (run.length >= 12 || (!isMob && !isLand)) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "민감정보 패턴(계좌번호)이 감지되었습니다. 민감정보는 보안 입력란에만 입력해 주세요." });
        }
      }
    }
  }
}

// 하위 호환 alias
const validateNoSensitiveData = (values: Record<string, any>): void => assertNoSensitivePatterns(values);

export async function buildOrUpdateIntakePacket(
  consultationId: string,
  newValues: Record<string, any> = {},
  contractorType: ContractorType = "individual"
): Promise<IntakePacket> {
  // 새 값 먼저 검사
  validateNoSensitiveData(newValues);

  const schema = await getIntakeSchema();
  const leadRef = firestore.collection("consultationRequests").doc(consultationId);
  const packetRef = firestore.collection("intakePackets").doc(consultationId);
  const now = new Date();
  let packetData!: any;

  await firestore.runTransaction(async (tx) => {
    const [leadDoc, packetDoc] = await Promise.all([tx.get(leadRef), tx.get(packetRef)]);
    const leadData = (leadDoc.exists ? leadDoc.data() : {}) as any;
    const existingValues = packetDoc.exists ? (packetDoc.data()?.values || {}) : {};

    const combinedValues: Record<string, any> = {
      ...existingValues, ...newValues,
      installAddress: newValues.installAddress || existingValues.installAddress || leadData.installAddress || leadData.remoteRequest?.installAddress || "",
      preferredDate1: newValues.preferredDate1 || existingValues.preferredDate1 || leadData.preferredDate1 || leadData.remoteRequest?.preferredDate1 || "",
      preferredDate2: newValues.preferredDate2 || existingValues.preferredDate2 || leadData.preferredDate2 || leadData.remoteRequest?.preferredDate2 || "",
      contractorName: decryptLeadField(leadData.customerName || leadData.name) || existingValues.contractorName || newValues.contractorName || "",
      phone: decryptLeadField(leadData.phone) || existingValues.phone || newValues.phone || "",
    };

    // 항목5: 병합 후 저장될 전체 객체 재귀 검사 (저장 직전 1회)
    assertNoSensitivePatterns(combinedValues);

    const evalResult = evaluateIntakePacket(schema, contractorType, combinedValues);
    packetData = {
      consultationId, contractorType, schemaVersion: schema.version, isReady: evalResult.isReady,
      missingKeys: evalResult.missingFields.map((f) => f.key), values: combinedValues,
      hqOrderedFields: evalResult.hqOrderedFields, updatedAt: Timestamp.fromDate(now),
    };
    tx.set(packetRef, packetData);
  });

  return { ...packetData, updatedAt: now };
}

export async function getIntakePacket(consultationId: string): Promise<IntakePacket | null> {
  const snap = await firestore.collection("intakePackets").doc(consultationId).get();
  if (!snap.exists) return null;
  const data = snap.data() as any;
  const values = { ...(data.values || {}) };
  try {
    const leadSnap = await firestore.collection("consultationRequests").doc(consultationId).get();
    if (leadSnap.exists) {
      const lead = leadSnap.data() as any;
      if (!values.installAddress) values.installAddress = lead.installAddress || lead.remoteRequest?.installAddress || "";
      if (!values.preferredDate1) values.preferredDate1 = lead.preferredDate1 || lead.remoteRequest?.preferredDate1 || "";
      if (!values.birthOrRegNo) values.birthOrRegNo = lead.birthOrRegNo || lead.birthDate || "";
      if (!values.contractorName) values.contractorName = decryptLeadField(lead.customerName || lead.name) || "";
      if (!values.phone) values.phone = decryptLeadField(lead.phone) || "";
    }
  } catch (e) { captureServerError(e, { stage: "intakePackets.getIntakePacketFallback" }); }
  return { ...data, values, updatedAt: data.updatedAt?.toDate ? data.updatedAt.toDate() : new Date() };
}

export async function submitIntakeToHq(
  consultationId: string, actor: { id: string; name: string; role: string }
): Promise<{ success: boolean; schemaVersion: number }> {
  const packet = await getIntakePacket(consultationId);
  if (!packet || !packet.isReady) throw new Error("접수 필수 항목이 아직 완결되지 않아 본사 접수를 진행할 수 없습니다.");
  const now = Timestamp.now();
  await firestore.collection("consultationRequests").doc(consultationId).update({
    leadStage: "submitted-to-hq", status: "submitted-to-hq", submittedToHqAt: now, submittedBy: actor.id, schemaVersion: packet.schemaVersion,
  });
  await clearEnvelopeExpiresAt(consultationId);
  try {
    await firestore.collection("consultationActivities").add({
      consultationId, type: "stage_changed", channel: "internal", actorId: actor.id, body: "본사 접수 준비 완료(수동 이관 대기)", createdAt: now,
    });
  } catch (e) { captureServerError(e, { stage: "intakePackets.submitToHqActivity" }); }
  return { success: true, schemaVersion: packet.schemaVersion };
}

export async function confirmHqTransferred(
  consultationId: string, actor: { id: string; name: string; role: string }
): Promise<{ success: boolean }> {
  const now = Timestamp.now();
  await firestore.collection("consultationRequests").doc(consultationId).update({
    leadStage: "hq-transferred", status: "hq-transferred", hqTransferredAt: now, hqTransferredBy: actor.id,
  });
  await clearEnvelopeExpiresAt(consultationId);
  try {
    await firestore.collection("consultationActivities").add({
      consultationId, type: "stage_changed", channel: "internal", actorId: actor.id, body: "본사 이관 완료 확인 (주민번호는 야간 배치에서 자동 파기)", createdAt: now,
    });
  } catch (e) { captureServerError(e, { stage: "intakePackets.confirmHqActivity" }); }
  return { success: true };
}

export async function updateLeadHqStage(
  consultationId: string, stage: "submitted-to-hq" | "hq-review" | "contract-sent" | "install-scheduled" | "installed", actor: { id: string; name: string }
): Promise<void> {
  const now = Timestamp.now();
  await firestore.collection("consultationRequests").doc(consultationId).update({ leadStage: stage, updatedAt: now });
  try {
    await firestore.collection("consultationActivities").add({
      consultationId, type: "stage_changed", channel: "internal", actorId: actor.id, body: `진행 단계 변경: ${stage}`, createdAt: now,
    });
  } catch (e) { captureServerError(e, { stage: "intakePackets.updateStageActivity" }); }
}

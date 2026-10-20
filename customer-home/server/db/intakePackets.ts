import { TRPCError } from "@trpc/server";
import { contractedAtPatch } from "../../shared/contractedAt.js";
import { firestore } from "../_core/firestore.js";
import { Timestamp } from "firebase-admin/firestore";
import { DEFAULT_INTAKE_SCHEMA, evaluateIntakePacket, type IntakeSchema, type ContractorType, type IntakeSchemaField, isAllowedSensitiveField } from "../../shared/intakeRules.js";
import { validateSensitiveFieldType } from "../_core/sensitiveEnvelope.js";
import { clearEnvelopeExpiresAt } from "./sensitiveEnvelopes.js";
import { captureServerError } from "../_core/monitoring.js";
import { normalizePhoneKr } from "../../shared/phoneNormalize.js";
import { decryptLeadField, encryptLeadField } from "./leadCrypto.js";
import { buildPacketView, rebuildHqOrderedFields } from "./intakePacketView.js";
import { getEffectiveIntakeSchema, isRrnCollectionEnabled, stripSensitiveValues } from "./intakeSchemaGate.js";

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
    if (typeof v !== "string" || !v.trim() || v.startsWith("enc:v1:")) continue;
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
        const isMob = isMobile(run) || isMobile(normRun), isLand = isLandline(run) || isLandline(normRun);
        if ((k === "phone" || k === "emergencyPhone") && (isMob || isLand)) continue;
        if (run.length >= 12 || (!isMob && !isLand)) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "민감정보 패턴(계좌번호)이 감지되었습니다. 민감정보는 보안 입력란에만 입력해 주세요." });
        }
      }
    }
  }
}
export async function buildOrUpdateIntakePacket(
  consultationId: string,
  newValues: Record<string, any> = {},
  contractorType: ContractorType = "individual"
): Promise<IntakePacket> {
  // 새 값 먼저 검사
  assertNoSensitivePatterns(newValues);

  const schema = await getEffectiveIntakeSchema();
  const leadRef = firestore.collection("consultationRequests").doc(consultationId);
  const packetRef = firestore.collection("intakePackets").doc(consultationId);
  const now = new Date();
  let packetData!: any, combinedValues: Record<string, any> = {};

  await firestore.runTransaction(async (tx) => {
    const [leadDoc, packetDoc] = await Promise.all([tx.get(leadRef), tx.get(packetRef)]);
    const leadData = (leadDoc.exists ? leadDoc.data() : {}) as any;
    const rawExisting = packetDoc.exists ? (packetDoc.data()?.values || {}) : {};
    const existingValues: Record<string, any> = {};
    for (const [k, v] of Object.entries(rawExisting)) {
      existingValues[k] = (typeof v === "string" && v.startsWith("enc:v1:")) ? (decryptLeadField(v) ?? "(복호화 실패)") : v;
    }

    combinedValues = {
      ...existingValues, ...newValues,
      installAddress: newValues.installAddress || existingValues.installAddress || leadData.installAddress || leadData.remoteRequest?.installAddress || "",
      preferredDate1: newValues.preferredDate1 || existingValues.preferredDate1 || leadData.preferredDate1 || leadData.remoteRequest?.preferredDate1 || "",
      preferredDate2: newValues.preferredDate2 || existingValues.preferredDate2 || leadData.preferredDate2 || leadData.remoteRequest?.preferredDate2 || "",
      contractorName: decryptLeadField(leadData.customerName || leadData.name) || existingValues.contractorName || newValues.contractorName || "",
      phone: decryptLeadField(leadData.phone) || existingValues.phone || newValues.phone || "",
    };

    assertNoSensitivePatterns(combinedValues);
    const evalResult = evaluateIntakePacket(schema, contractorType, combinedValues);
    const encryptedValues: Record<string, any> = {};
    for (const [k, v] of Object.entries(combinedValues)) {
      encryptedValues[k] = (typeof v === "string") ? (v.startsWith("enc:v1:") ? v : encryptLeadField(v)) : v;
    }

    packetData = {
      consultationId, contractorType, schemaVersion: schema.version, isReady: evalResult.isReady,
      missingKeys: evalResult.missingFields.map((f) => f.key), values: encryptedValues,
      updatedAt: Timestamp.fromDate(now),
    };
    tx.set(packetRef, packetData);
  });
  return { ...packetData, values: combinedValues, hqOrderedFields: rebuildHqOrderedFields(schema, contractorType, combinedValues), updatedAt: now };
}

export async function getIntakePacket(consultationId: string): Promise<IntakePacket | null> {
  const snap = await firestore.collection("intakePackets").doc(consultationId).get();
  if (!snap.exists) return null;
  const data = snap.data() as any, rawValues = data.values || {}, values: Record<string, any> = {};
  for (const [k, v] of Object.entries(rawValues)) {
    values[k] = (typeof v === "string" && v.startsWith("enc:v1:")) ? (decryptLeadField(v) ?? "(복호화 실패)") : v;
  }
  try {
    const leadSnap = await firestore.collection("consultationRequests").doc(consultationId).get();
    if (leadSnap.exists) {
      const lead = leadSnap.data() as any;
      if (!values.installAddress) values.installAddress = decryptLeadField(lead.installAddress || lead.remoteRequest?.installAddress) || "";
      if (!values.preferredDate1) values.preferredDate1 = lead.preferredDate1 || lead.remoteRequest?.preferredDate1 || "";
      if (!values.birthOrRegNo) values.birthOrRegNo = decryptLeadField(lead.birthOrRegNo || lead.birthDate) || "";
      if (!values.contractorName) values.contractorName = decryptLeadField(lead.customerName || lead.name) || "";
      if (!values.phone) values.phone = decryptLeadField(lead.phone) || "";
    }
  } catch (e) { captureServerError(e, { stage: "intakePackets.getIntakePacketFallback" }); }
  const schema = await getEffectiveIntakeSchema(), rawSchema = await getIntakeSchema(), enabled = await isRrnCollectionEnabled();
  return buildPacketView(schema, data, stripSensitiveValues(values, rawSchema, enabled));
}

export async function submitIntakeToHq(
  consultationId: string, actor: { id: string; name: string; role: string }
): Promise<{ success: boolean; schemaVersion: number }> {
  const packet = await getIntakePacket(consultationId);
  if (!packet || !packet.isReady) throw new Error("접수 필수 항목이 아직 완결되지 않아 본사 접수를 진행할 수 없습니다.");
  const leadRef = firestore.collection("consultationRequests").doc(consultationId); let leadData: any; try { leadData = (await leadRef.get()).data(); } catch (e) { captureServerError(e, { stage: "intakePackets.submitToHqLeadGet" }); }
  const now = Timestamp.now();
  await firestore.collection("consultationRequests").doc(consultationId).update({
    leadStage: "submitted-to-hq", status: "submitted-to-hq", submittedToHqAt: now, submittedBy: actor.id, schemaVersion: packet.schemaVersion, ...contractedAtPatch(leadData?.leadStage, "submitted-to-hq", leadData?.contractedAt, now),
  });
  await clearEnvelopeExpiresAt(consultationId);
  try {
    await firestore.collection("consultationActivities").add({ consultationId, type: "stage_changed", channel: "internal", actorId: actor.id, body: "본사 접수 준비 완료(수동 이관 대기)", createdAt: now });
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
    await firestore.collection("consultationActivities").add({ consultationId, type: "stage_changed", channel: "internal", actorId: actor.id, body: "본사 이관 완료 확인 (주민번호는 야간 배치에서 자동 파기)", createdAt: now });
  } catch (e) { captureServerError(e, { stage: "intakePackets.confirmHqActivity" }); }
  return { success: true };
}

export async function updateLeadHqStage(
  consultationId: string, stage: "submitted-to-hq" | "hq-review" | "contract-sent" | "install-scheduled" | "installed", actor: { id: string; name: string }
): Promise<void> {
  const now = Timestamp.now();
  const leadRef = firestore.collection("consultationRequests").doc(consultationId); let leadData: any; try { leadData = (await leadRef.get()).data(); } catch (e) { captureServerError(e, { stage: "intakePackets.submitToHqLeadGet" }); }
  await leadRef.update({ leadStage: stage, updatedAt: now, ...contractedAtPatch(leadData?.leadStage, stage, leadData?.contractedAt, now) });
  try {
    await firestore.collection("consultationActivities").add({ consultationId, type: "stage_changed", channel: "internal", actorId: actor.id, body: `진행 단계 변경: ${stage}`, createdAt: now });
  } catch (e) { captureServerError(e, { stage: "intakePackets.updateStageActivity" }); }
}

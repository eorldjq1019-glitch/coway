import { TRPCError } from "@trpc/server";
import { firestore } from "../_core/firestore.js";
import { createAuditLog } from "./auditLogs.js";
import { ymdKst } from "../../shared/kst.js";
import type { SpecialCode } from "../../shared/pricing.js";

function toKstYmd(raw: any): string | null {
  if (raw === undefined || raw === null) return null;
  const s = String(raw).trim();
  if (!s) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const [y, m, d] = s.split("-").map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d ? s : null;
  }
  const dt = new Date(s);
  return Number.isNaN(dt.getTime()) ? null : ymdKst(dt);
}

export function isSpecialCodeValid(
  codeData: { active?: boolean; validFrom?: string; validTo?: string } | null | undefined,
  now: Date = new Date()
): boolean {
  if (!codeData || !codeData.active) return false;
  const today = ymdKst(now);
  let fromYmd: string | null = null;
  if (codeData.validFrom !== undefined && codeData.validFrom !== null) {
    fromYmd = toKstYmd(codeData.validFrom);
    if (!fromYmd || fromYmd > today) return false;
  }
  let toYmd: string | null = null;
  if (codeData.validTo !== undefined && codeData.validTo !== null) {
    toYmd = toKstYmd(codeData.validTo);
    if (!toYmd || today > toYmd) return false;
  }
  if (fromYmd && toYmd && fromYmd > toYmd) return false;
  return true;
}

export async function createSpecialCode(input: SpecialCode, actor: { id: string; email?: string | null }) {
  const normalizedCode = input.code.trim().toUpperCase();
  const docRef = firestore.collection("special_codes").doc(normalizedCode);
  const dataToStore = { ...input, code: normalizedCode };
  try {
    await docRef.create(dataToStore);
  } catch (err: any) {
    if (err?.code === 6 || err?.code === "ALREADY_EXISTS" || err?.message?.includes("ALREADY_EXISTS") || err?.message?.includes("already exists")) {
      throw new TRPCError({ code: "CONFLICT", message: "이미 있는 특판 코드입니다." });
    }
    throw err;
  }
  await createAuditLog({
    action: "special_code.create", actorId: actor.id, actorEmail: actor.email ?? null,
    entityType: "special_code", entityId: normalizedCode, afterJson: { code: normalizedCode, active: input.active },
  });
  return { success: true };
}

export async function updateSpecialCode(input: SpecialCode, actor: { id: string; email?: string | null }) {
  const normalizedCode = input.code.trim().toUpperCase();
  const docRef = firestore.collection("special_codes").doc(normalizedCode);
  const dataToStore = { ...input, code: normalizedCode };
  try {
    await docRef.update(dataToStore);
  } catch (err: any) {
    if (err?.code === 5 || err?.code === "NOT_FOUND" || err?.message?.includes("NOT_FOUND") || err?.message?.includes("not found")) {
      throw new TRPCError({ code: "NOT_FOUND", message: "존재하지 않는 특판 코드입니다." });
    }
    throw err;
  }
  await createAuditLog({
    action: "special_code.update", actorId: actor.id, actorEmail: actor.email ?? null,
    entityType: "special_code", entityId: normalizedCode, afterJson: { code: normalizedCode, active: input.active },
  });
  return { success: true };
}

export async function deleteSpecialCode(code: string, actor: { id: string; email?: string | null }) {
  const normalizedCode = code.trim().toUpperCase();
  await firestore.collection("special_codes").doc(normalizedCode).delete();
  await createAuditLog({
    action: "special_code.delete", actorId: actor.id, actorEmail: actor.email ?? null,
    entityType: "special_code", entityId: normalizedCode, afterJson: { deleted: true },
  });
  return { success: true };
}

export async function listSpecialCodes(): Promise<SpecialCode[]> {
  const snap = await firestore.collection("special_codes").get();
  return snap.docs.map((d) => {
    const data = d.data();
    return {
      code: d.id,
      label: String(data?.label ?? ""),
      channel: "special" as const,
      validFrom: String(data?.validFrom ?? ""),
      validTo: String(data?.validTo ?? ""),
      active: Boolean(data?.active ?? true),
    };
  });
}

export async function validateSpecialCodeEntry(code: string) {
  const normalizedCode = code.trim().toUpperCase();
  if (!normalizedCode) return null;
  try {
    const doc = await firestore.collection("special_codes").doc(normalizedCode).get();
    if (!doc.exists) return null;
    const data = doc.data() as any;
    if (!isSpecialCodeValid(data)) return null;
    return {
      code: String(data.code || doc.id),
      label: String(data.label || ""),
      channel: (data.channel ?? "special") as "special",
      active: Boolean(data.active),
      validFrom: data.validFrom !== undefined ? String(data.validFrom) : undefined,
      validTo: data.validTo !== undefined ? String(data.validTo) : undefined,
    };
  } catch {
    return null;
  }
}

export async function resolveConsultationSpecialCode(
  rawCode: string | undefined | null,
  quoteSnapshot: any,
  now: Date
): Promise<{ finalSpecialCode: string | undefined; finalSnapshot: any }> {
  let finalSnapshot = quoteSnapshot;
  let finalSpecialCode: string | undefined;
  const normalized = rawCode?.trim().toUpperCase();
  if (!normalized) {
    if (finalSnapshot) {
      const { specialCode: _drop, ...rest } = finalSnapshot;
      finalSnapshot = { ...rest, channel: "general" };
    }
    return { finalSpecialCode, finalSnapshot };
  }
  try {
    const spDoc = await firestore.collection("special_codes").doc(normalized).get();
    const spData = spDoc.exists ? (spDoc.data() as any) : null;
    if (!isSpecialCodeValid(spData, now)) {
      if (finalSnapshot) {
        const { specialCode: _drop, ...rest } = finalSnapshot;
        finalSnapshot = { ...rest, channel: "general" };
      }
      return { finalSpecialCode, finalSnapshot };
    }
    finalSpecialCode = normalized;
    return {
      finalSpecialCode,
      finalSnapshot: finalSnapshot ? { ...finalSnapshot, specialCode: normalized } : finalSnapshot,
    };
  } catch {
    if (finalSnapshot) {
      const { specialCode: _drop, ...rest } = finalSnapshot;
      finalSnapshot = { ...rest, channel: "general" };
    }
    return { finalSpecialCode, finalSnapshot };
  }
}

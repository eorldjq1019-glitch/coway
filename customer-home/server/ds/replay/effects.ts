import crypto from "node:crypto";
import { FieldValue } from "firebase-admin/firestore";

export function effectId(kind: string, key: string, effect: string): string {
  if (
    typeof kind !== "string" ||
    kind.length === 0 ||
    typeof key !== "string" ||
    key.length === 0 ||
    typeof effect !== "string" ||
    effect.length === 0
  ) {
    throw new Error("effectId components must be non-empty strings");
  }

  if (kind.includes("|") || key.includes("|") || effect.includes("|")) {
    throw new Error("effectId components cannot contain delimiter '|'");
  }

  const raw = `${kind}|${key}|${effect}`;
  return crypto.createHash("sha256").update(raw, "utf8").digest("hex");
}

export function validateEffectPath(pathStr: string): void {
  if (typeof pathStr !== "string" || pathStr.trim().length === 0) {
    throw new Error("Effect document path cannot be empty");
  }
  if (pathStr.includes("//") || pathStr.includes("..")) {
    throw new Error(`Invalid effect path: cannot contain '//' or '..': ${pathStr}`);
  }
}

export interface EffectTxReader {
  get(ref: any): Promise<{ exists: boolean }>;
}

export interface EffectTxWriter {
  create(ref: any, data: unknown): any;
}

export async function readAbsentEffects<TRef>(
  tx: EffectTxReader,
  pathOf: (id: string) => TRef,
  effectIds: string[]
): Promise<string[]> {
  const absent: string[] = [];
  for (const id of effectIds) {
    const ref = pathOf(id);
    if (typeof (ref as any)?.path === "string") {
      validateEffectPath((ref as any).path);
    } else if (typeof ref === "string") {
      validateEffectPath(ref);
    }
    const snap = await tx.get(ref);
    if (!snap.exists) {
      absent.push(id);
    }
  }
  return absent;
}

export function writeEffects<TRef>(
  tx: EffectTxWriter,
  pathOf: (id: string) => TRef,
  absentEffectIds: string[],
  metadata?: Record<string, unknown>
): void {
  for (const id of absentEffectIds) {
    const ref = pathOf(id);
    if (typeof (ref as any)?.path === "string") {
      validateEffectPath((ref as any).path);
    } else if (typeof ref === "string") {
      validateEffectPath(ref);
    }
    tx.create(ref, {
      effectId: id,
      appliedAt: FieldValue.serverTimestamp(),
      ...(metadata ?? {}),
    });
  }
}

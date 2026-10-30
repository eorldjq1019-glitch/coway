import { Timestamp } from "firebase-admin/firestore";
import { TRPCError } from "@trpc/server";
import { firestore } from "../_core/firestore.js";
import fieldsData from "../../shared/landingTextFields.json" with { type: "json" };

export interface LandingTextFieldDef {
  key: string;
  section: string;
  label: string;
  default: string;
  max: number;
  multiline?: boolean;
}

const FIELD_DEFS: readonly LandingTextFieldDef[] = fieldsData as readonly LandingTextFieldDef[];
const FIELD_MAP = new Map<string, LandingTextFieldDef>(FIELD_DEFS.map((f) => [f.key, f]));

export async function getLandingTexts(): Promise<Record<string, string>> {
  try {
    const doc = await firestore.collection("siteSettings").doc("landingTexts").get();
    if (!doc.exists) return {};
    const rawVal = doc.data()?.settingValue;
    if (typeof rawVal !== "string" || !rawVal.trim()) return {};
    const parsed = JSON.parse(rawVal);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const res: Record<string, string> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (FIELD_MAP.has(k) && typeof v === "string") {
        res[k] = v;
      }
    }
    return res;
  } catch {
    return {};
  }
}

export async function mergeLandingTexts(patch: Record<string, string | null>): Promise<{ success: true }> {
  for (const [key, val] of Object.entries(patch)) {
    const field = FIELD_MAP.get(key);
    if (!field) {
      throw new TRPCError({ code: "BAD_REQUEST", message: `알 수 없는 문구 키: ${key}` });
    }
    if (val !== null && typeof val !== "string") {
      throw new TRPCError({ code: "BAD_REQUEST", message: `잘못된 값 타입: ${key}` });
    }
    if (typeof val === "string") {
      const trimmed = val.trim();
      if (trimmed.length > field.max) {
        throw new TRPCError({ code: "BAD_REQUEST", message: `최대 글자수 초과 (${trimmed.length}/${field.max}): ${key}` });
      }
    }
  }

  const docRef = firestore.collection("siteSettings").doc("landingTexts");

  await firestore.runTransaction(async (tx) => {
    const snap = await tx.get(docRef);
    let currentMap: Record<string, string> = {};
    if (snap.exists) {
      const rawVal = snap.data()?.settingValue;
      if (typeof rawVal === "string" && rawVal.trim()) {
        try {
          const parsed = JSON.parse(rawVal);
          if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
            for (const [k, v] of Object.entries(parsed)) {
              if (FIELD_MAP.has(k) && typeof v === "string") {
                currentMap[k] = v;
              }
            }
          }
        } catch {
          currentMap = {};
        }
      }
    }

    for (const [key, val] of Object.entries(patch)) {
      if (val === null) {
        delete currentMap[key];
      } else {
        const trimmed = val.trim();
        if (!trimmed) {
          delete currentMap[key];
        } else {
          currentMap[key] = trimmed;
        }
      }
    }

    tx.set(docRef, {
      settingKey: "landingTexts",
      settingValue: JSON.stringify(currentMap),
      updatedAt: Timestamp.fromDate(new Date()),
    }, { merge: true });
  });

  return { success: true };
}

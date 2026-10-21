// 파트너스 앱에는 Supabase/Postgres 연결 풀이 없어 Firestore _ds/control 만 단독으로 읽는다.
import { firestore } from "../_core/firestore.js";
import { DS_CONTROL_PATH } from "./protocol.js";
import { parseControl, type ControlRecord } from "./control.js";

export interface PartnersControlSourceResult {
  record: ControlRecord | null;
  status: "ok" | "missing" | "invalid" | "unreadable";
  source: "fs" | "none";
}

export interface PartnersControlSource {
  get(): Promise<PartnersControlSourceResult>;
}

let defaultSource: PartnersControlSource | null = null;

export function getControlSource(): PartnersControlSource {
  if (!defaultSource) {
    defaultSource = {
      async get(): Promise<PartnersControlSourceResult> {
        try {
          const snap = await firestore.doc(DS_CONTROL_PATH).get();
          if (!snap.exists) {
            return { record: null, status: "missing", source: "none" };
          }
          const parsed = parseControl(snap.data());
          if (!parsed) {
            return { record: null, status: "invalid", source: "none" };
          }
          return { record: parsed, status: "ok", source: "fs" };
        } catch {
          return { record: null, status: "unreadable", source: "none" };
        }
      },
    };
  }
  return defaultSource;
}

export function resetControlSourceForTest(): void {
  defaultSource = null;
}

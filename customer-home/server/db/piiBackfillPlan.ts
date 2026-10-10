import { encryptLeadField } from "./leadCrypto.js";
import { APPOINTMENT_PII_FIELDS } from "./appointmentCrypto.js";

export type IntakePacketBackfillAction =
  | { kind: "skip"; reason: "clean" }
  | { kind: "update"; update: { hqOrderedFields: "__DELETE__" } };

export function planIntakePacketBackfill(
  data: Record<string, unknown> | undefined
): IntakePacketBackfillAction {
  if (data && "hqOrderedFields" in data && data.hqOrderedFields !== undefined) {
    return { kind: "update", update: { hqOrderedFields: "__DELETE__" } };
  }
  return { kind: "skip", reason: "clean" };
}

export type AppointmentBackfillAction =
  | { kind: "skip"; reason: "clean" }
  | { kind: "update"; update: Record<string, string> };

export function planAppointmentBackfill(
  data: Record<string, unknown> | undefined,
  enc: (v: string) => string = encryptLeadField
): AppointmentBackfillAction {
  if (!data) return { kind: "skip", reason: "clean" };
  const update: Record<string, string> = {};
  for (const field of APPOINTMENT_PII_FIELDS) {
    const val = data[field];
    if (typeof val === "string" && val.length > 0 && !val.startsWith("enc:v1:")) {
      update[field] = enc(val);
    }
  }
  if (Object.keys(update).length > 0) {
    return { kind: "update", update };
  }
  return { kind: "skip", reason: "clean" };
}

export interface BackfillCliArgs {
  isApply: boolean;
  mode: "apply" | "dry-run";
  collection?: "intakePackets" | "appointments";
  project?: string;
  limit: number;
  page: number;
}

export function parseBackfillArgs(argv: string[]): BackfillCliArgs {
  let isApply = false;
  let project: string | undefined;
  let collection: "intakePackets" | "appointments" | undefined;
  let limit = Number.POSITIVE_INFINITY;
  let page = 200;

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--apply") {
      isApply = true;
    } else if (a === "--project") {
      project = argv[++i];
    } else if (a === "--collection") {
      const col = argv[++i];
      if (col !== "intakePackets" && col !== "appointments") {
        throw new Error("[오류] --collection 값은 intakePackets 또는 appointments 여야 합니다.");
      }
      collection = col;
    } else if (a === "--limit") {
      limit = Number.parseInt(argv[++i] ?? "", 10);
      if (Number.isNaN(limit) || limit <= 0) {
        throw new Error("[오류] --limit 값은 양의 정수여야 합니다.");
      }
    } else if (a === "--page") {
      page = Number.parseInt(argv[++i] ?? "", 10);
      if (Number.isNaN(page) || page <= 0 || page > 400) {
        throw new Error("[오류] --page 값은 1~400 사이의 양의 정수여야 합니다.");
      }
    } else {
      throw new Error(`[오류] 알 수 없는 인자: ${a}`);
    }
  }

  if (isApply && !project) {
    throw new Error("[오류] --apply 플래그는 --project <id>와 반드시 함께 지정해야 합니다.");
  }
  if (argv.length > 0 && !collection) {
    throw new Error("[오류] --collection 누락: intakePackets 또는 appointments를 지정해야 합니다.");
  }

  return {
    isApply,
    mode: isApply ? "apply" : "dry-run",
    collection,
    project,
    limit,
    page,
  };
}

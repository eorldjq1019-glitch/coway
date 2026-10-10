import { encryptLeadField } from "./leadCrypto.js";
import { APPOINTMENT_PII_FIELDS } from "./appointmentCrypto.js";

export type IntakePacketBackfillAction = { kind: "skip"; reason: "clean" } | { kind: "update"; update: { hqOrderedFields: "__DELETE__" } };

export function planIntakePacketBackfill(data: Record<string, unknown> | undefined): IntakePacketBackfillAction {
  if (data && "hqOrderedFields" in data && data.hqOrderedFields !== undefined) {
    return { kind: "update", update: { hqOrderedFields: "__DELETE__" } };
  }
  return { kind: "skip", reason: "clean" };
}

export type AppointmentBackfillAction = { kind: "skip"; reason: "clean" } | { kind: "update"; update: Record<string, string> };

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
  return Object.keys(update).length > 0 ? { kind: "update", update } : { kind: "skip", reason: "clean" };
}

export type BackfillAction = { kind: "skip"; reason: "clean" } | { kind: "update"; update: Record<string, any> };

export function planSettlementBackfill(
  data: Record<string, unknown> | undefined,
  enc: (v: string) => string = encryptLeadField
): BackfillAction {
  if (!data) return { kind: "skip", reason: "clean" };
  const snap = data.snapshot as Record<string, unknown> | undefined;
  const acc = snap?.accountNumber ?? data["snapshot.accountNumber"];
  if (typeof acc === "string" && acc.length > 0 && acc !== "계좌 미등록" && !acc.startsWith("enc:v1:")) {
    return { kind: "update", update: { "snapshot.accountNumber": enc(acc) } };
  }
  return { kind: "skip", reason: "clean" };
}

export function planReferralUsageBackfill(
  data: Record<string, unknown> | undefined,
  enc: (v: string) => string = encryptLeadField
): BackfillAction {
  if (!data) return { kind: "skip", reason: "clean" };
  const name = data.customerName;
  if (typeof name === "string" && name.length > 0 && !name.startsWith("enc:v1:")) {
    return { kind: "update", update: { customerName: enc(name) } };
  }
  return { kind: "skip", reason: "clean" };
}

export function planSatisfactionBackfill(
  data: Record<string, unknown> | undefined,
  enc: (v: string) => string = encryptLeadField
): BackfillAction {
  if (!data) return { kind: "skip", reason: "clean" };
  const update: Record<string, string> = {};
  if (typeof data.customerName === "string" && data.customerName.length > 0 && !data.customerName.startsWith("enc:v1:")) {
    update.customerName = enc(data.customerName);
  }
  if (typeof data.comment === "string" && data.comment.length > 0 && !data.comment.startsWith("enc:v1:")) {
    update.comment = enc(data.comment);
  }
  return Object.keys(update).length > 0 ? { kind: "update", update } : { kind: "skip", reason: "clean" };
}

export function planConsultationSatisfactionBackfill(
  data: Record<string, unknown> | undefined,
  enc: (v: string) => string = encryptLeadField
): BackfillAction {
  if (!data) return { kind: "skip", reason: "clean" };
  const satisfaction = data.satisfaction as Record<string, unknown> | undefined;
  const comment = satisfaction?.comment ?? data["satisfaction.comment"];
  if (typeof comment === "string" && comment.length > 0 && !comment.startsWith("enc:v1:")) {
    return { kind: "update", update: { "satisfaction.comment": enc(comment) } };
  }
  return { kind: "skip", reason: "clean" };
}

export type BackfillCollection =
  | "intakePackets"
  | "appointments"
  | "partnerSettlements"
  | "referralUsages"
  | "satisfactionSurveys"
  | "consultationRequests";

export interface BackfillCliArgs {
  isApply: boolean;
  mode: "apply" | "dry-run";
  collection?: BackfillCollection;
  project?: string;
  limit: number;
  page: number;
}

export function parseBackfillArgs(argv: string[]): BackfillCliArgs {
  let isApply = false;
  let project: string | undefined;
  let collection: BackfillCollection | undefined;
  let limit = Number.POSITIVE_INFINITY;
  let page = 200;

  const validCols: BackfillCollection[] = [
    "intakePackets",
    "appointments",
    "partnerSettlements",
    "referralUsages",
    "satisfactionSurveys",
    "consultationRequests",
  ];

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--apply") {
      isApply = true;
    } else if (a === "--project") {
      project = argv[++i];
    } else if (a === "--collection") {
      const col = argv[++i] as BackfillCollection;
      if (!validCols.includes(col)) {
        throw new Error(`[오류] --collection 값은 ${validCols.join(" 또는 ")} 여야 합니다.`);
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
    throw new Error("[오류] --collection 누락: 지정이 필요합니다.");
  }

  return { isApply, mode: isApply ? "apply" : "dry-run", collection, project, limit, page };
}

export function decideExitCode(
  summary: { conflicts?: number; errors?: number; remainingAfter?: number | null },
  mode: "apply" | "dry-run"
): number {
  if (mode === "apply") {
    const conflicts = summary.conflicts ?? 0;
    const errors = summary.errors ?? 0;
    const remainingAfter = summary.remainingAfter ?? 0;
    if (conflicts > 0 || errors > 0 || remainingAfter > 0) return 1;
  }
  return 0;
}

export function shouldStop(
  counters: { written?: number; conflicts?: number; errors?: number; candidates?: number },
  limit: number,
  mode: "apply" | "dry-run"
): boolean {
  if (!Number.isFinite(limit)) return false;
  if (mode === "apply") {
    const attempts = (counters.written ?? 0) + (counters.conflicts ?? 0) + (counters.errors ?? 0);
    return attempts >= limit;
  }
  return (counters.candidates ?? 0) >= limit;
}

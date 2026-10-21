import { dsBootStatus } from "./boot.js";
import { type ControlSourceResult } from "./controlSource.js";

export interface DsHealthResult {
  statusCode: number;
  code?: "DS_NOT_READY";
  warnings: string[];
  publicPayload: {
    code?: "DS_NOT_READY";
  };
  checksDs: {
    primary: string | null;
    n: number | null;
    open: boolean | null;
    protocol: number | null;
    release: string | null;
    rehearsal: unknown | null;
    replicationLagMs: number | null;
    inboxPending: number | null;
  };
}

export function buildDsHealth(
  controlResult: ControlSourceResult,
  env: { DATA_PRIMARY?: string } = process.env
): DsHealthResult {
  const boot = dsBootStatus({
    record: controlResult.record,
    readError: controlResult.status === "unreadable",
  });

  const warnings: string[] = [];
  if (boot.warning) {
    warnings.push(boot.warning);
  }

  const rawDp = env.DATA_PRIMARY;
  const dp = typeof rawDp === "string" ? rawDp : "";
  if (dp !== "") {
    if (dp !== "firestore" && dp !== "supabase") {
      warnings.push("ds_data_primary_invalid");
    } else if (controlResult.record && dp !== controlResult.record.primary) {
      warnings.push("ds_primary_mismatch");
    }
  }

  const statusCode = boot.ok ? 200 : 503;
  const code = boot.code;

  const publicPayload: { code?: "DS_NOT_READY" } = {};
  if (code) {
    publicPayload.code = code;
  }

  const checksDs = {
    primary: controlResult.record?.primary ?? null,
    n: controlResult.record?.n ?? null,
    open: controlResult.record?.open ?? null,
    protocol: controlResult.record?.protocol ?? null,
    release: null,
    rehearsal: controlResult.record?.rehearsal ?? null,
    replicationLagMs: null,
    inboxPending: null,
  };

  return {
    statusCode,
    code,
    warnings,
    publicPayload,
    checksDs,
  };
}

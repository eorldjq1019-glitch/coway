// DS 복사본 쌍: customer-home/server/ds ↔ partners-recruiting/server/ds — 바이트 동일 유지(partners copyParity.test.ts)

import { SUPABASE_PRIMARY_READY } from "./protocol.js";
import { type ControlRecord } from "./control.js";

export interface DsBootStatusInput {
  record: ControlRecord | null | undefined;
  ready?: boolean;
  nowUs?: number | bigint;
  readError?: boolean;
}

export interface DsBootStatusResult {
  ok: boolean;
  code?: "DS_NOT_READY";
  warning?: string;
}

export function dsBootStatus(input: DsBootStatusInput): DsBootStatusResult {
  if (input.readError) {
    return { ok: true, warning: "ds_control_unreadable" };
  }

  if (input.record === null || input.record === undefined) {
    return { ok: true, warning: "ds_control_missing" };
  }

  const { record } = input;
  if (record.primary === "firestore") {
    return { ok: true };
  }

  if (record.primary === "supabase") {
    const isReady = input.ready ?? SUPABASE_PRIMARY_READY;
    if (isReady) {
      return { ok: true };
    }

    if (!record.rehearsal) {
      return { ok: false, code: "DS_NOT_READY" };
    }

    const now = Number(input.nowUs ?? (Date.now() * 1000));
    if (now < record.rehearsal.startedAtUs || now >= record.rehearsal.deadlineUs) {
      return { ok: false, code: "DS_NOT_READY" };
    }

    return { ok: true };
  }

  return { ok: true };
}

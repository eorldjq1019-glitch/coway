export interface SyncPayloadOk { ok: true; payload: Record<string, unknown>; }
export interface SyncPayloadFail { ok: false; reason: string; }

export function buildConsultationSyncPayload(
  consultationId: string,
  consult: Record<string, any>,
): SyncPayloadOk | SyncPayloadFail {
  if (!consult.name) {
    return { ok: false, reason: "missing_required_field" };
  }
  if (!consult.phone) {
    return { ok: false, reason: "missing_required_field" };
  }

  return {
    ok: true,
    payload: {
      id: String(consultationId),
      name: consult.name,
      phone: consult.phone,
      email: consult.email ?? null,
      preferred_at: consult.preferredAt?.toDate
        ? consult.preferredAt.toDate().toISOString()
        : new Date().toISOString(),
      monthly_total: consult.planJson?.monthlyTotal || 0,
      term: consult.planJson?.term ?? "5년",
      product_count: consult.planJson?.productIds?.length || 0,
      channel: consult.preferredChannel || "phone",
      created_at: consult.createdAt?.toDate
        ? consult.createdAt.toDate().toISOString()
        : new Date().toISOString(),
    },
  };
}

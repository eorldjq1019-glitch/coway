import { Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { ENV } from "../_core/env.js";
import type { AnalyticsBatch } from "../../shared/analytics.js";
import { withIndexFallback } from "./indexFallback.js";

interface EventRecord {
  app: string;
  sid: string;
  ts: number;
  type: string;
  name: string;
  props: Record<string, unknown>;
  ua_class: string;
  ip_hash: string;
}

export function analyticsExpireAt(base: Date): Date {
  const d = new Date(base.getTime());
  d.setMonth(d.getMonth() + 13);
  return d;
}

export async function saveAnalyticsBatch(
  batch: AnalyticsBatch,
  meta: { ipHash: string; uaClass: string }
): Promise<{ count: number; storage: "supabase" | "firestore" }> {
  const records: EventRecord[] = batch.events.map((e) => ({
    app: batch.app,
    sid: batch.sid,
    ts: e.ts,
    type: e.type,
    name: e.name,
    props: (e.props as Record<string, unknown>) ?? {},
    ua_class: meta.uaClass,
    ip_hash: meta.ipHash,
  }));

  // 1. Try Supabase first if configured
  if (ENV.supabaseUrl && ENV.supabaseServiceRoleKey) {
    try {
      const resp = await fetch(`${ENV.supabaseUrl}/rest/v1/analytics_events`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: ENV.supabaseServiceRoleKey,
          Authorization: `Bearer ${ENV.supabaseServiceRoleKey}`,
          Prefer: "return=minimal",
        },
        body: JSON.stringify(records),
      });
      if (resp.ok) {
        return { count: records.length, storage: "supabase" };
      }
    } catch {
      // Fallback to Firestore
    }
  }

  // 2. Fallback to Firestore
  const batchWriter = firestore.batch();
  const colRef = firestore.collection("analytics_events");
  for (const r of records) {
    const doc = colRef.doc();
    const createdAt = new Date(r.ts);
    batchWriter.set(doc, {
      ...r,
      createdAt,
      expireAt: analyticsExpireAt(createdAt),
    });
  }
  await batchWriter.commit();
  return { count: records.length, storage: "firestore" };
}

function queryEventsNewest(app: string, fromTs: number, toTs: number, limit = 1001) {
  return firestore
    .collection("analytics_events")
    .where("app", "==", app)
    .where("ts", ">=", fromTs)
    .where("ts", "<=", toTs)
    .orderBy("ts", "desc")
    .limit(limit)
    .get();
}

function queryEventsLegacy(app: string, fromTs: number, toTs: number, limit = 1001) {
  return firestore
    .collection("analytics_events")
    .where("app", "==", app)
    .where("ts", ">=", fromTs)
    .where("ts", "<=", toTs)
    .limit(limit)
    .get();
}

export async function getAnalyticsEventsWithMeta(params: {
  app: "customer" | "partners";
  fromTs: number;
  toTs: number;
}): Promise<{ events: EventRecord[]; truncated: boolean }> {
  // 1. Try Supabase
  if (ENV.supabaseUrl && ENV.supabaseServiceRoleKey) {
    try {
      const url = `${ENV.supabaseUrl}/rest/v1/analytics_events?app=eq.${params.app}&ts=gte.${params.fromTs}&ts=lte.${params.toTs}&order=ts.desc&limit=5001`;
      const resp = await fetch(url, {
        headers: {
          apikey: ENV.supabaseServiceRoleKey,
          Authorization: `Bearer ${ENV.supabaseServiceRoleKey}`,
        },
      });
      if (resp.ok) {
        const data = (await resp.json()) as EventRecord[];
        const truncated = data.length > 5000;
        return { events: truncated ? data.slice(0, 5000) : data, truncated };
      }
    } catch {
      // Fallback to Firestore
    }
  }

  // 2. Fallback Firestore
  const snap = await withIndexFallback(
    () => queryEventsNewest(params.app, params.fromTs, params.toTs, 1001),
    () => queryEventsLegacy(params.app, params.fromTs, params.toTs, 1001),
    "analyticsEvents.list"
  );

  const docs = snap?.docs || [];
  const truncated = docs.length > 1000;
  const sliced = truncated ? docs.slice(0, 1000) : docs;
  return {
    events: sliced.map((d) => d.data() as EventRecord),
    truncated,
  };
}

export async function getAnalyticsEvents(params: {
  app: "customer" | "partners";
  fromTs: number;
  toTs: number;
}): Promise<EventRecord[]> {
  const { events } = await getAnalyticsEventsWithMeta(params);
  return events;
}

export async function purgeExpiredAnalyticsEvents(now = new Date()): Promise<number> {
  let totalDeleted = 0;
  for (let round = 0; round < 20; round++) {
    const snap = await firestore
      .collection("analytics_events")
      .where("expireAt", "<", Timestamp.fromDate(now))
      .limit(500)
      .get();
    if (!snap || !snap.docs || snap.docs.length === 0) break;
    const batch = firestore.batch();
    snap.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();
    totalDeleted += snap.docs.length;
    if (snap.docs.length < 500) break;
  }
  return totalDeleted;
}

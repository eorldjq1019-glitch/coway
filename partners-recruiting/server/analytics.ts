import { and, asc, desc, eq, sql } from "drizzle-orm";
import {
  appNotifications,
  campaigns,
  consultations,
  contentItems,
  trackingEvents,
} from "../drizzle/schema.js";
import { getDb } from "./db.js";

export const contentTypes = ["education", "resource", "notice", "event", "region", "product", "comparison"] as const;
export type ContentType = (typeof contentTypes)[number];

export async function listContent(type?: ContentType, locale = "ko", publishedOnly = false) {
  const db = await getDb();
  if (!db) return [];
  const filters = [eq(contentItems.locale, locale)];
  if (type) filters.push(eq(contentItems.contentType, type));
  if (publishedOnly) filters.push(eq(contentItems.published, true));
  return db.select().from(contentItems).where(and(...filters)).orderBy(asc(contentItems.sortOrder), desc(contentItems.createdAt));
}

export async function upsertContent(input: { id?: number; contentType: ContentType; locale: string; title: string; summary?: string; body?: string; tags?: string; region?: string; resourceUrl?: string; eventStartsAt?: Date | null; eventEndsAt?: Date | null; published: boolean; sortOrder?: number }) {
  const db = await getDb();
  if (!db) throw new Error("데이터베이스 연결을 확인할 수 없습니다.");
  if (input.id) {
    const { id, ...values } = input;
    await db.update(contentItems).set(values).where(eq(contentItems.id, id));
    return id;
  }
  const result = await db.insert(contentItems).values(input);
  return Number(result[0].insertId);
}

export async function listCampaigns() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(campaigns).orderBy(desc(campaigns.createdAt));
}

export async function getCampaign(slug: string) {
  const db = await getDb();
  if (!db) return null;
  return (await db.select().from(campaigns).where(and(eq(campaigns.slug, slug), eq(campaigns.enabled, true))).limit(1))[0] ?? null;
}

export async function upsertCampaign(input: { id?: number; name: string; slug: string; headline: string; subheadline?: string; referralCode?: string; utmCampaign?: string; spendKrw: number; enabled: boolean }) {
  const db = await getDb();
  if (!db) throw new Error("데이터베이스 연결을 확인할 수 없습니다.");
  if (input.id) {
    const { id, ...values } = input;
    await db.update(campaigns).set(values).where(eq(campaigns.id, id));
    return id;
  }
  const result = await db.insert(campaigns).values(input);
  return Number(result[0].insertId);
}

export async function listAppNotifications(role: "agent" | "manager" | "admin") {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(appNotifications).where(and(eq(appNotifications.targetRole, role), eq(appNotifications.isRead, false))).orderBy(desc(appNotifications.createdAt)).limit(50);
}

export async function createAppNotification(input: { targetRole: "agent" | "manager" | "admin"; type: string; title: string; body?: string; actionUrl?: string }) {
  const db = await getDb();
  if (!db) return;
  await db.insert(appNotifications).values(input);
}

export async function markAppNotificationRead(id: number) {
  const db = await getDb();
  if (!db) throw new Error("데이터베이스 연결을 확인할 수 없습니다.");
  await db.update(appNotifications).set({ isRead: true }).where(eq(appNotifications.id, id));
}

export async function getAdvancedAnalytics() {
  const db = await getDb();
  if (!db) return { statuses: [], channels: [], campaigns: [], funnels: [], channelsBySource: [] };
  const [statuses, channels, campaignRows, trackingRows] = await Promise.all([
    db.select({ key: consultations.status, total: sql<number>`count(*)` }).from(consultations).groupBy(consultations.status),
    db.select({ key: consultations.preferredContactMethod, total: sql<number>`count(*)` }).from(consultations).groupBy(consultations.preferredContactMethod),
    db.select({ id: campaigns.id, name: campaigns.name, slug: campaigns.slug, spendKrw: campaigns.spendKrw, utmCampaign: campaigns.utmCampaign, referralCode: campaigns.referralCode }).from(campaigns),
    db.select({ referralCode: trackingEvents.referralCode, utmSource: trackingEvents.utmSource, eventType: trackingEvents.eventType, total: sql<number>`count(*)` }).from(trackingEvents).groupBy(trackingEvents.referralCode, trackingEvents.utmSource, trackingEvents.eventType),
  ]);
  const campaignStats = await Promise.all(campaignRows.map(async (campaign) => {
    const filters = [];
    if (campaign.utmCampaign) filters.push(eq(consultations.utmCampaign, campaign.utmCampaign));
    if (campaign.referralCode) filters.push(eq(consultations.referralCode, campaign.referralCode));
    const result = filters.length ? await db.select({ leads: sql<number>`count(*)`, completed: sql<number>`sum(case when ${consultations.status} = 'closed' then 1 else 0 end)` }).from(consultations).where(filters.length === 1 ? filters[0] : sql`(${filters[0]}) OR (${filters[1]})`) : [{ leads: 0, completed: 0 }];
    return { ...campaign, leads: Number(result[0]?.leads ?? 0), completed: Number(result[0]?.completed ?? 0) };
  }));
  const funnelMap = new Map<string, { key: string; visits: number; ctaClicks: number; formStarts: number; submitted: number }>();
  const sourceMap = new Map<string, { key: string; visits: number; ctaClicks: number; formStarts: number; submitted: number }>();
  for (const row of trackingRows) {
    const key = row.referralCode || "직접 유입";
    const source = row.utmSource || "직접 유입";
    const target = funnelMap.get(key) ?? { key, visits: 0, ctaClicks: 0, formStarts: 0, submitted: 0 };
    const sourceTarget = sourceMap.get(source) ?? { key: source, visits: 0, ctaClicks: 0, formStarts: 0, submitted: 0 };
    const count = Number(row.total);
    if (row.eventType === "page_view" || row.eventType === "referral_visit") { target.visits += count; sourceTarget.visits += count; }
    if (row.eventType === "cta_click") { target.ctaClicks += count; sourceTarget.ctaClicks += count; }
    if (row.eventType === "form_started") { target.formStarts += count; sourceTarget.formStarts += count; }
    if (row.eventType === "form_submitted") { target.submitted += count; sourceTarget.submitted += count; }
    funnelMap.set(key, target); sourceMap.set(source, sourceTarget);
  }
  return { statuses: statuses.map((row) => ({ key: row.key, total: Number(row.total) })), channels: channels.map((row) => ({ key: row.key, total: Number(row.total) })), campaigns: campaignStats, funnels: Array.from(funnelMap.values()), channelsBySource: Array.from(sourceMap.values()) };
}
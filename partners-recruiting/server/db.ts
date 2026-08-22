import { count, desc, eq, gte, inArray, sql } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { drizzle } from "drizzle-orm/mysql2";
import { consultationEvents, consultations, InsertUser, referralCodes, siteSettings, trackingEvents, users } from "../drizzle/schema.js";
import { ENV } from './_core/env.js';

let _db: ReturnType<typeof drizzle> | null = null;

// Lazily create the drizzle instance so local tooling can run without a DB.
export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }

  try {
    const values: InsertUser = {
      openId: user.openId,
    };
    const updateSet: Record<string, unknown> = {};

    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];

    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };

    textFields.forEach(assignNullable);

    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = 'admin';
      updateSet.role = 'admin';
    }

    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date();
    }

    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date();
    }

    await db.insert(users).values(values).onDuplicateKeyUpdate({
      set: updateSet,
    });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);

  return result.length > 0 ? result[0] : undefined;
}

export function getRoundRobinAssignee(staffIds: number[], activeLeadCount: number) {
  if (!staffIds.length) return null;
  return staffIds[activeLeadCount % staffIds.length] ?? null;
}

export async function createConsultation(input: {
  name: string; phone: string; preferredTime: string; preferredTimeSlot: string; preferredContactMethod: "전화" | "문자 메시지" | "카카오톡"; preferredDays?: string; referralCode?: string; utmSource?: string; utmMedium?: string; utmCampaign?: string;
}) {
  const db = await getDb();
  if (!db) throw new Error("데이터베이스 연결을 확인할 수 없습니다.");
  const createdAt = new Date();
  const completionToken = randomUUID();
  const customerToken = randomUUID();
  const staff = await db.select({ id: users.id }).from(users).where(inArray(users.role, ["agent", "manager"])).orderBy(users.id);
  const [leadCountRow] = await db.select({ total: count() }).from(consultations).where(inArray(consultations.status, ["new", "contacted", "qualified"]));
  const assignedToUserId = getRoundRobinAssignee(staff.map((member) => member.id), Number(leadCountRow?.total ?? 0));
  const result = await db.insert(consultations).values({ ...input, assignedToUserId, completionToken, customerToken, consentAgreedAt: createdAt, createdAt });
  const id = Number(result[0].insertId);
  await db.insert(consultationEvents).values({ consultationId: id, eventType: "submitted", detail: "상담 신청이 접수되었습니다." });
  if (assignedToUserId) await db.insert(consultationEvents).values({ consultationId: id, actorUserId: assignedToUserId, eventType: "auto_assigned", detail: "활성 상담원·팀장 순환 배정" });
  return { id, createdAt, completionToken, customerToken, assignedToUserId };
}

export async function getConsultationCompletion(completionToken: string) {
  const db = await getDb();
  if (!db) throw new Error("데이터베이스 연결을 확인할 수 없습니다.");
  const result = await db.select({ preferredTime: consultations.preferredTime, preferredTimeSlot: consultations.preferredTimeSlot, preferredContactMethod: consultations.preferredContactMethod, assigneeName: users.name }).from(consultations).leftJoin(users, eq(consultations.assignedToUserId, users.id)).where(eq(consultations.completionToken, completionToken)).limit(1);
  return result[0] ?? null;
}

export async function recordTrackingEvent(input: {
  eventType: "page_view" | "cta_click" | "form_started" | "form_submitted" | "kakao_click" | "referral_visit";
  path: string; visitorId: string; referralCode?: string; utmSource?: string; utmMedium?: string; utmCampaign?: string;
}) {
  const db = await getDb();
  if (!db) return;
  await db.insert(trackingEvents).values(input);
}

export async function listConsultations(limit = 100) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(consultations).orderBy(desc(consultations.createdAt)).limit(limit);
}

export async function updateConsultationStatus(id: number, status: "new" | "contacted" | "qualified" | "closed" | "archived") {
  const db = await getDb();
  if (!db) throw new Error("데이터베이스 연결을 확인할 수 없습니다.");
  await db.update(consultations).set({ status }).where(eq(consultations.id, id));
}

export async function listReferralCodes() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(referralCodes).orderBy(desc(referralCodes.createdAt));
}

export async function createReferralCode(input: { code: string; label: string; ownerName?: string }) {
  const db = await getDb();
  if (!db) throw new Error("데이터베이스 연결을 확인할 수 없습니다.");
  await db.insert(referralCodes).values(input);
}

export async function setReferralCodeEnabled(id: number, enabled: boolean) {
  const db = await getDb();
  if (!db) throw new Error("데이터베이스 연결을 확인할 수 없습니다.");
  await db.update(referralCodes).set({ enabled }).where(eq(referralCodes.id, id));
}

export async function getSetting(settingKey: string) {
  const db = await getDb();
  if (!db) return "";
  const result = await db.select().from(siteSettings).where(eq(siteSettings.settingKey, settingKey)).limit(1);
  return result[0]?.settingValue ?? "";
}

export async function upsertSetting(settingKey: string, settingValue: string) {
  const db = await getDb();
  if (!db) throw new Error("데이터베이스 연결을 확인할 수 없습니다.");
  await db.insert(siteSettings).values({ settingKey, settingValue }).onDuplicateKeyUpdate({ set: { settingValue } });
}

export async function getAnalytics(since: Date) {
  const db = await getDb();
  if (!db) return { visits: 0, ctaClicks: 0, formStarts: 0, submitted: 0, kakaoClicks: 0, consultations: 0, referralLeads: [] as { code: string | null; count: number }[] };
  const [eventRows, consultationRows, referralRows] = await Promise.all([
    db.select({ eventType: trackingEvents.eventType, total: count() }).from(trackingEvents).where(gte(trackingEvents.createdAt, since)).groupBy(trackingEvents.eventType),
    db.select({ total: count() }).from(consultations).where(gte(consultations.createdAt, since)),
    db.select({ code: consultations.referralCode, total: count() }).from(consultations).where(gte(consultations.createdAt, since)).groupBy(consultations.referralCode).orderBy(desc(count())).limit(10),
  ]);
  const events = new Map(eventRows.map((row) => [row.eventType, Number(row.total)]));
  return {
    visits: events.get("page_view") ?? 0,
    ctaClicks: events.get("cta_click") ?? 0,
    formStarts: events.get("form_started") ?? 0,
    submitted: events.get("form_submitted") ?? 0,
    kakaoClicks: events.get("kakao_click") ?? 0,
    consultations: Number(consultationRows[0]?.total ?? 0),
    referralLeads: referralRows.map((row) => ({ code: row.code, count: Number(row.total) })),
  };
}

import { boolean, index, int, mysqlEnum, mysqlTable, text, timestamp, varchar } from "drizzle-orm/mysql-core";

/**
 * Core user table backing auth flow.
 * Extend this file with additional tables as your product grows.
 * Columns use camelCase to match both database fields and generated types.
 */
export const users = mysqlTable("users", {
  /**
   * Surrogate primary key. Auto-incremented numeric value managed by the database.
   * Use this for relations between tables.
   */
  id: int("id").autoincrement().primaryKey(),
  /** Manus OAuth identifier (openId) returned from the OAuth callback. Unique per user. */
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "agent", "manager", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

export const consultations = mysqlTable("consultations", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 40 }).notNull(),
  phone: varchar("phone", { length: 20 }).notNull(),
  preferredTime: varchar("preferredTime", { length: 80 }).notNull(),
  preferredTimeSlot: varchar("preferredTimeSlot", { length: 40 }),
  preferredContactMethod: varchar("preferredContactMethod", { length: 24 }).notNull().default("전화"),
  completionToken: varchar("completionToken", { length: 64 }).unique(),
  customerToken: varchar("customerToken", { length: 64 }).unique(),
  status: mysqlEnum("status", ["new", "contacted", "qualified", "closed", "archived"]).default("new").notNull(),
  priority: mysqlEnum("priority", ["low", "normal", "high", "urgent"]).default("normal").notNull(),
  resultType: varchar("resultType", { length: 40 }),
  preferredDays: text("preferredDays"),
  assignedToUserId: int("assignedToUserId"),
  lastContactedAt: timestamp("lastContactedAt"),
  nextFollowUpAt: timestamp("nextFollowUpAt"),
  noResponseCount: int("noResponseCount").default(0).notNull(),
  referralCode: varchar("referralCode", { length: 32 }),
  utmSource: varchar("utmSource", { length: 120 }),
  utmMedium: varchar("utmMedium", { length: 120 }),
  utmCampaign: varchar("utmCampaign", { length: 120 }),
  consentAgreedAt: timestamp("consentAgreedAt").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => [index("consultations_created_at_idx").on(table.createdAt), index("consultations_status_idx").on(table.status), index("consultations_referral_idx").on(table.referralCode), index("consultations_assignee_idx").on(table.assignedToUserId), index("consultations_followup_idx").on(table.nextFollowUpAt)]);

export const referralCodes = mysqlTable("referral_codes", {
  id: int("id").autoincrement().primaryKey(),
  code: varchar("code", { length: 32 }).notNull().unique(),
  label: varchar("label", { length: 80 }).notNull(),
  ownerName: varchar("ownerName", { length: 80 }),
  enabled: boolean("enabled").default(true).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => [index("referral_codes_enabled_idx").on(table.enabled)]);

export const trackingEvents = mysqlTable("tracking_events", {
  id: int("id").autoincrement().primaryKey(),
  eventType: mysqlEnum("eventType", ["page_view", "cta_click", "form_started", "form_submitted", "kakao_click", "referral_visit"]).notNull(),
  path: varchar("path", { length: 255 }).notNull(),
  visitorId: varchar("visitorId", { length: 80 }).notNull(),
  referralCode: varchar("referralCode", { length: 32 }),
  utmSource: varchar("utmSource", { length: 120 }),
  utmMedium: varchar("utmMedium", { length: 120 }),
  utmCampaign: varchar("utmCampaign", { length: 120 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => [index("tracking_events_created_at_idx").on(table.createdAt), index("tracking_events_type_idx").on(table.eventType), index("tracking_events_referral_idx").on(table.referralCode)]);

export const siteSettings = mysqlTable("site_settings", {
  id: int("id").autoincrement().primaryKey(),
  settingKey: varchar("settingKey", { length: 80 }).notNull().unique(),
  settingValue: text("settingValue").notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const consultationNotes = mysqlTable("consultation_notes", {
  id: int("id").autoincrement().primaryKey(),
  consultationId: int("consultationId").notNull(),
  authorUserId: int("authorUserId").notNull(),
  body: text("body").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => [index("consultation_notes_lead_idx").on(table.consultationId)]);

export const consultationEvents = mysqlTable("consultation_events", {
  id: int("id").autoincrement().primaryKey(),
  consultationId: int("consultationId").notNull(),
  actorUserId: int("actorUserId"),
  eventType: varchar("eventType", { length: 48 }).notNull(),
  detail: text("detail"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => [index("consultation_events_lead_idx").on(table.consultationId), index("consultation_events_created_idx").on(table.createdAt)]);

export const messageTemplates = mysqlTable("message_templates", {
  id: int("id").autoincrement().primaryKey(),
  templateKey: varchar("templateKey", { length: 48 }).notNull().unique(),
  name: varchar("name", { length: 100 }).notNull(),
  channel: mysqlEnum("channel", ["sms", "kakao"]).default("sms").notNull(),
  body: text("body").notNull(),
  enabled: boolean("enabled").default(true).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const messageJobs = mysqlTable("message_jobs", {
  id: int("id").autoincrement().primaryKey(),
  consultationId: int("consultationId").notNull(),
  templateKey: varchar("templateKey", { length: 48 }).notNull(),
  channel: mysqlEnum("channel", ["sms", "kakao"]).notNull(),
  recipient: varchar("recipient", { length: 32 }).notNull(),
  body: text("body").notNull(),
  scheduledAt: timestamp("scheduledAt"),
  status: mysqlEnum("status", ["draft", "scheduled", "ready", "sent", "failed", "cancelled"]).default("draft").notNull(),
  attemptCount: int("attemptCount").default(0).notNull(),
  lastError: text("lastError"),
  sentAt: timestamp("sentAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => [index("message_jobs_lead_idx").on(table.consultationId), index("message_jobs_status_idx").on(table.status), index("message_jobs_schedule_idx").on(table.scheduledAt)]);

export const leadSurveys = mysqlTable("lead_surveys", {
  id: int("id").autoincrement().primaryKey(),
  consultationId: int("consultationId").notNull(),
  accessToken: varchar("accessToken", { length: 64 }).notNull().unique(),
  score: int("score"),
  feedback: text("feedback"),
  submittedAt: timestamp("submittedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => [index("lead_surveys_lead_idx").on(table.consultationId)]);

export const onboardingProgress = mysqlTable("onboarding_progress", {
  id: int("id").autoincrement().primaryKey(),
  consultationId: int("consultationId").notNull(),
  taskKey: varchar("taskKey", { length: 48 }).notNull(),
  completedAt: timestamp("completedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => [index("onboarding_progress_lead_idx").on(table.consultationId)]);

export const contentItems = mysqlTable("content_items", {
  id: int("id").autoincrement().primaryKey(),
  contentType: mysqlEnum("contentType", ["education", "resource", "notice", "event", "region", "product", "comparison"]).notNull(),
  locale: varchar("locale", { length: 8 }).notNull().default("ko"),
  title: varchar("title", { length: 160 }).notNull(),
  summary: text("summary"),
  body: text("body"),
  tags: text("tags"),
  region: varchar("region", { length: 80 }),
  resourceUrl: varchar("resourceUrl", { length: 500 }),
  eventStartsAt: timestamp("eventStartsAt"),
  eventEndsAt: timestamp("eventEndsAt"),
  published: boolean("published").default(false).notNull(),
  sortOrder: int("sortOrder").default(0).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (table) => [index("content_items_type_idx").on(table.contentType), index("content_items_locale_idx").on(table.locale)]);

export const campaigns = mysqlTable("campaigns", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 100 }).notNull(),
  slug: varchar("slug", { length: 80 }).notNull().unique(),
  headline: varchar("headline", { length: 180 }).notNull(),
  subheadline: text("subheadline"),
  referralCode: varchar("referralCode", { length: 32 }),
  utmCampaign: varchar("utmCampaign", { length: 120 }),
  spendKrw: int("spendKrw").default(0).notNull(),
  enabled: boolean("enabled").default(true).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => [index("campaigns_referral_idx").on(table.referralCode)]);

export const appNotifications = mysqlTable("app_notifications", {
  id: int("id").autoincrement().primaryKey(),
  targetRole: mysqlEnum("targetRole", ["agent", "manager", "admin"]).notNull(),
  type: varchar("type", { length: 48 }).notNull(),
  title: varchar("title", { length: 160 }).notNull(),
  body: text("body"),
  actionUrl: varchar("actionUrl", { length: 300 }),
  isRead: boolean("isRead").default(false).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => [index("app_notifications_role_idx").on(table.targetRole), index("app_notifications_read_idx").on(table.isRead)]);

export type Consultation = typeof consultations.$inferSelect;
export type ReferralCode = typeof referralCodes.$inferSelect;
export type MessageJob = typeof messageJobs.$inferSelect;
export type ContentItem = typeof contentItems.$inferSelect;

import { int, json, mysqlEnum, mysqlTable, text, timestamp, varchar } from "drizzle-orm/mysql-core";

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
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

/** Public, expiring rental-plan snapshot addressed by a short opaque token. */
export const sharedRentalPlans = mysqlTable("sharedRentalPlans", {
  id: int("id").autoincrement().primaryKey(),
  token: varchar("token", { length: 16 }).notNull().unique(),
  productIds: json("productIds").$type<string[]>().notNull(),
  term: varchar("term", { length: 16 }).notNull(),
  budget: varchar("budget", { length: 24 }).notNull(),
  monthlyTotal: int("monthlyTotal").notNull(),
  brandMessage: varchar("brandMessage", { length: 160 }).notNull(),
  expiresAt: timestamp("expiresAt").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type SharedRentalPlan = typeof sharedRentalPlans.$inferSelect;
export type InsertSharedRentalPlan = typeof sharedRentalPlans.$inferInsert;

/** Uploaded visual assets referenced by products and scenes. File bytes live in S3 storage. */
export const mediaAssets = mysqlTable("mediaAssets", {
  id: int("id").autoincrement().primaryKey(),
  assetType: mysqlEnum("assetType", ["product", "scene"]).notNull(),
  entityId: varchar("entityId", { length: 96 }).notNull(),
  fileKey: varchar("fileKey", { length: 512 }).notNull(),
  url: varchar("url", { length: 1024 }).notNull(),
  fileName: varchar("fileName", { length: 255 }).notNull(),
  mimeType: varchar("mimeType", { length: 128 }).notNull(),
  byteSize: int("byteSize").notNull(),
  createdBy: varchar("createdBy", { length: 128 }).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type MediaAsset = typeof mediaAssets.$inferSelect;
export type InsertMediaAsset = typeof mediaAssets.$inferInsert;

/** Aggregated product-marker interactions for the admin dashboard. */
export const markerClickEvents = mysqlTable("markerClickEvents", {
  id: int("id").autoincrement().primaryKey(),
  productId: varchar("productId", { length: 96 }).notNull(),
  sceneId: varchar("sceneId", { length: 64 }).notNull(),
  sessionId: varchar("sessionId", { length: 128 }).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type MarkerClickEvent = typeof markerClickEvents.$inferSelect;
export type InsertMarkerClickEvent = typeof markerClickEvents.$inferInsert;


/** Server-authoritative product ordering per scene and published revision. */
export const sceneProductOrders = mysqlTable("sceneProductOrders", {
  id: int("id").autoincrement().primaryKey(),
  sceneId: varchar("sceneId", { length: 64 }).notNull(),
  productId: varchar("productId", { length: 96 }).notNull(),
  sortOrder: int("sortOrder").notNull(),
  status: mysqlEnum("status", ["draft", "published"]).default("draft").notNull(),
  updatedBy: varchar("updatedBy", { length: 128 }).notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type SceneProductOrder = typeof sceneProductOrders.$inferSelect;
export type InsertSceneProductOrder = typeof sceneProductOrders.$inferInsert;

/** Controlled vocabulary for product and analytics tags. */
export const catalogTags = mysqlTable("catalogTags", {
  id: int("id").autoincrement().primaryKey(),
  slug: varchar("slug", { length: 96 }).notNull().unique(),
  label: varchar("label", { length: 96 }).notNull(),
  active: int("active").default(1).notNull(),
  createdBy: varchar("createdBy", { length: 128 }).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type CatalogTag = typeof catalogTags.$inferSelect;
export type InsertCatalogTag = typeof catalogTags.$inferInsert;

/** Immutable operator activity trail for admin actions. */
export const auditLogs = mysqlTable("auditLogs", {
  id: int("id").autoincrement().primaryKey(),
  actorId: varchar("actorId", { length: 128 }).notNull(),
  actorEmail: varchar("actorEmail", { length: 320 }),
  action: varchar("action", { length: 96 }).notNull(),
  entityType: varchar("entityType", { length: 64 }).notNull(),
  entityId: varchar("entityId", { length: 128 }),
  beforeJson: json("beforeJson"),
  afterJson: json("afterJson"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type AuditLog = typeof auditLogs.$inferSelect;
export type InsertAuditLog = typeof auditLogs.$inferInsert;


/** Scheduled scene-order publication owned by a Heartbeat task. */
export const scheduledPublications = mysqlTable("scheduledPublications", {
  id: int("id").autoincrement().primaryKey(),
  taskUid: varchar("taskUid", { length: 65 }).notNull().unique(),
  sceneId: varchar("sceneId", { length: 64 }).notNull(),
  productIds: json("productIds").$type<string[]>().notNull(),
  publishAt: timestamp("publishAt").notNull(),
  timezone: varchar("timezone", { length: 64 }).notNull().default("Asia/Seoul"),
  status: mysqlEnum("status", ["scheduled", "completed", "cancelled", "failed"]).notNull().default("scheduled"),
  createdBy: varchar("createdBy", { length: 128 }).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type ScheduledPublication = typeof scheduledPublications.$inferSelect;
export type InsertScheduledPublication = typeof scheduledPublications.$inferInsert;


/** Execution history for scheduled publications and retries. */
export const scheduledPublicationRuns = mysqlTable("scheduledPublicationRuns", {
  id: int("id").autoincrement().primaryKey(),
  taskUid: varchar("taskUid", { length: 65 }).notNull(),
  sceneId: varchar("sceneId", { length: 64 }).notNull(),
  status: mysqlEnum("status", ["running", "completed", "failed", "retrying"]).notNull(),
  attempt: int("attempt").notNull().default(1),
  errorMessage: text("errorMessage"),
  startedAt: timestamp("startedAt").defaultNow().notNull(),
  finishedAt: timestamp("finishedAt"),
});

export type ScheduledPublicationRun = typeof scheduledPublicationRuns.$inferSelect;
export type InsertScheduledPublicationRun = typeof scheduledPublicationRuns.$inferInsert;


/** Immutable published/draft version snapshots for approval and recovery. */
export const publicationVersions = mysqlTable("publicationVersions", {
  id: int("id").autoincrement().primaryKey(),
  sceneId: varchar("sceneId", { length: 64 }).notNull(),
  versionNo: int("versionNo").notNull(),
  status: mysqlEnum("status", ["draft", "pending_review", "approved", "published", "rolled_back"]).notNull(),
  productIds: json("productIds").$type<string[]>().notNull(),
  createdBy: varchar("createdBy", { length: 128 }).notNull(),
  approvedBy: varchar("approvedBy", { length: 128 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  publishedAt: timestamp("publishedAt"),
});

/** In-product operational notifications for admins. */
export const operatorNotifications = mysqlTable("operatorNotifications", {
  id: int("id").autoincrement().primaryKey(),
  recipientId: varchar("recipientId", { length: 128 }).notNull(),
  type: varchar("type", { length: 64 }).notNull(),
  title: varchar("title", { length: 160 }).notNull(),
  message: text("message").notNull(),
  entityType: varchar("entityType", { length: 64 }),
  entityId: varchar("entityId", { length: 128 }),
  readAt: timestamp("readAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

/** Internal operator handoff notes associated with managed entities. */
export const operationNotes = mysqlTable("operationNotes", {
  id: int("id").autoincrement().primaryKey(),
  entityType: varchar("entityType", { length: 64 }).notNull(),
  entityId: varchar("entityId", { length: 128 }).notNull(),
  authorId: varchar("authorId", { length: 128 }).notNull(),
  body: text("body").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type OperationNote = typeof operationNotes.$inferSelect;
export type InsertOperationNote = typeof operationNotes.$inferInsert;
export type OperatorNotification = typeof operatorNotifications.$inferSelect;
export type InsertOperatorNotification = typeof operatorNotifications.$inferInsert;
export type PublicationVersion = typeof publicationVersions.$inferSelect;
export type InsertPublicationVersion = typeof publicationVersions.$inferInsert;

/** Customer consultation requests and scheduled call preferences. Sensitive fields are access-controlled to admin procedures. */
export const consultationRequests = mysqlTable("consultationRequests", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 120 }).notNull(),
  phone: varchar("phone", { length: 40 }).notNull(),
  email: varchar("email", { length: 320 }),
  preferredAt: timestamp("preferredAt").notNull(),
  timezone: varchar("timezone", { length: 64 }).notNull().default("Asia/Seoul"),
  planJson: json("planJson").$type<{ productIds: string[]; monthlyTotal: number; term?: string; budget?: string }>().notNull(),
  sourceToken: varchar("sourceToken", { length: 32 }),
  portalToken: varchar("portalToken", { length: 48 }).unique(),
  portalExpiresAt: timestamp("portalExpiresAt"),
  portalLastAccessAt: timestamp("portalLastAccessAt"),
  consentAt: timestamp("consentAt").notNull(),
  status: mysqlEnum("status", ["new", "contacted", "scheduled", "completed", "cancelled"]).notNull().default("new"),
  leadStage: mysqlEnum("leadStage", ["new", "qualified", "consulting", "quote_sent", "installation_review", "won", "lost", "on_hold"]).notNull().default("new"),
  priority: mysqlEnum("priority", ["low", "normal", "high", "urgent"]).notNull().default("normal"),
  assigneeId: varchar("assigneeId", { length: 128 }),
  assigneeName: varchar("assigneeName", { length: 160 }),
  nextActionAt: timestamp("nextActionAt"),
  slaDueAt: timestamp("slaDueAt"),
  lastContactedAt: timestamp("lastContactedAt"),
  preferredChannel: mysqlEnum("preferredChannel", ["kakao", "sms", "email", "phone"]).default("phone").notNull(),
  marketingConsentAt: timestamp("marketingConsentAt"),
  origin: varchar("origin", { length: 64 }).notNull().default("home_tour"),
  contractReadiness: mysqlEnum("contractReadiness", ["not_ready", "consultation", "quote_ready", "future_contract"]).notNull().default("consultation"),
  operatorNote: text("operatorNote"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type ConsultationRequest = typeof consultationRequests.$inferSelect;
export type InsertConsultationRequest = typeof consultationRequests.$inferInsert;

/** Immutable CRM activity trail for contacts, assignments, quotes, and scheduled follow-ups. */
export const consultationActivities = mysqlTable("consultationActivities", {
  id: int("id").autoincrement().primaryKey(),
  consultationId: int("consultationId").notNull(),
  type: mysqlEnum("type", ["created", "assigned", "stage_changed", "contact_attempt", "note", "quote", "reminder", "installation_review", "consent", "contract_ready"]).notNull(),
  channel: mysqlEnum("channel", ["internal", "kakao", "sms", "email", "phone"]).notNull().default("internal"),
  actorId: varchar("actorId", { length: 128 }),
  body: text("body"),
  metadataJson: json("metadataJson"),
  dueAt: timestamp("dueAt"),
  completedAt: timestamp("completedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type ConsultationActivity = typeof consultationActivities.$inferSelect;
export type InsertConsultationActivity = typeof consultationActivities.$inferInsert;

/** Channel-agnostic notification records; channel credentials are connected later through secure integrations. */
export const customerNotificationJobs = mysqlTable("customerNotificationJobs", {
  id: int("id").autoincrement().primaryKey(),
  consultationId: int("consultationId").notNull(),
  channel: mysqlEnum("channel", ["kakao", "sms", "email"]).notNull(),
  templateKey: varchar("templateKey", { length: 96 }).notNull(),
  payloadJson: json("payloadJson").notNull(),
  status: mysqlEnum("status", ["draft", "scheduled", "queued", "sent", "failed", "cancelled"]).notNull().default("draft"),
  scheduledAt: timestamp("scheduledAt"),
  sentAt: timestamp("sentAt"),
  failureReason: text("failureReason"),
  createdBy: varchar("createdBy", { length: 128 }).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type CustomerNotificationJob = typeof customerNotificationJobs.$inferSelect;
export type InsertCustomerNotificationJob = typeof customerNotificationJobs.$inferInsert;

/** Pre-installation feasibility checks managed before a field visit is committed. */
export const installationAssessments = mysqlTable("installationAssessments", {
  id: int("id").autoincrement().primaryKey(),
  consultationId: int("consultationId").notNull(),
  regionCode: varchar("regionCode", { length: 32 }),
  serviceable: int("serviceable").default(0).notNull(),
  firstAvailableAt: timestamp("firstAvailableAt"),
  status: mysqlEnum("status", ["pending", "reviewing", "approved", "needs_visit", "not_serviceable"]).notNull().default("pending"),
  checklistJson: json("checklistJson").notNull(),
  sitePhotoKeys: json("sitePhotoKeys").$type<string[]>(),
  reviewedBy: varchar("reviewedBy", { length: 128 }),
  reviewedAt: timestamp("reviewedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type InstallationAssessment = typeof installationAssessments.$inferSelect;
export type InsertInstallationAssessment = typeof installationAssessments.$inferInsert;

/** Versioned consultation quote; current flow ends in consultation and reserves a future contract handoff. */
export const consultationQuotes = mysqlTable("consultationQuotes", {
  id: int("id").autoincrement().primaryKey(),
  consultationId: int("consultationId").notNull(),
  versionNo: int("versionNo").notNull(),
  status: mysqlEnum("status", ["draft", "sent", "accepted", "expired", "superseded"]).notNull().default("draft"),
  quoteJson: json("quoteJson").notNull(),
  monthlyTotal: int("monthlyTotal").notNull(),
  expiresAt: timestamp("expiresAt"),
  pdfKey: varchar("pdfKey", { length: 512 }),
  createdBy: varchar("createdBy", { length: 128 }).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  sentAt: timestamp("sentAt"),
});

export type ConsultationQuote = typeof consultationQuotes.$inferSelect;
export type InsertConsultationQuote = typeof consultationQuotes.$inferInsert;

/** Requests to access, delete, or anonymize stored customer data. */
export const privacyRequests = mysqlTable("privacyRequests", {
  id: int("id").autoincrement().primaryKey(),
  consultationId: int("consultationId"),
  requestType: mysqlEnum("requestType", ["access", "delete", "anonymize", "marketing_opt_out"]).notNull(),
  status: mysqlEnum("status", ["received", "verifying", "completed", "rejected"]).notNull().default("received"),
  requesterEmail: varchar("requesterEmail", { length: 320 }),
  requesterPhone: varchar("requesterPhone", { length: 40 }),
  dueAt: timestamp("dueAt").notNull(),
  resolvedBy: varchar("resolvedBy", { length: 128 }),
  resolvedAt: timestamp("resolvedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type PrivacyRequest = typeof privacyRequests.$inferSelect;
export type InsertPrivacyRequest = typeof privacyRequests.$inferInsert;

/** Configurable promotion and bundle incentives evaluated against a saved rental plan. */
export const promotionRules = mysqlTable("promotionRules", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 160 }).notNull(),
  description: text("description"),
  status: mysqlEnum("status", ["draft", "active", "paused", "expired"]).notNull().default("draft"),
  priority: int("priority").notNull().default(100),
  conditionsJson: json("conditionsJson").notNull(),
  benefitJson: json("benefitJson").notNull(),
  startsAt: timestamp("startsAt"),
  endsAt: timestamp("endsAt"),
  createdBy: varchar("createdBy", { length: 128 }).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type PromotionRule = typeof promotionRules.$inferSelect;
export type InsertPromotionRule = typeof promotionRules.$inferInsert;

/** Compatibility and exclusion rules prevent impossible product combinations before consultation. */
export const productCompatibilityRules = mysqlTable("productCompatibilityRules", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 160 }).notNull(),
  ruleType: mysqlEnum("ruleType", ["compatible", "recommended", "requires_review", "excluded"]).notNull(),
  productIds: json("productIds").$type<string[]>().notNull(),
  message: text("message").notNull(),
  active: int("active").notNull().default(1),
  createdBy: varchar("createdBy", { length: 128 }).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type ProductCompatibilityRule = typeof productCompatibilityRules.$inferSelect;
export type InsertProductCompatibilityRule = typeof productCompatibilityRules.$inferInsert;

/** Admin-controlled A/B experiments for conversion copy, recommendation order, and CTA placement. */
export const conversionExperiments = mysqlTable("conversionExperiments", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 160 }).notNull(),
  status: mysqlEnum("status", ["draft", "running", "paused", "completed"]).notNull().default("draft"),
  target: varchar("target", { length: 96 }).notNull(),
  variantsJson: json("variantsJson").notNull(),
  goalEvent: varchar("goalEvent", { length: 96 }).notNull(),
  startsAt: timestamp("startsAt"),
  endsAt: timestamp("endsAt"),
  createdBy: varchar("createdBy", { length: 128 }).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type ConversionExperiment = typeof conversionExperiments.$inferSelect;
export type InsertConversionExperiment = typeof conversionExperiments.$inferInsert;

/** Quality review records for coaching and consistent consultation outcomes. */
export const consultationQualityReviews = mysqlTable("consultationQualityReviews", {
  id: int("id").autoincrement().primaryKey(),
  consultationId: int("consultationId").notNull(),
  reviewerId: varchar("reviewerId", { length: 128 }).notNull(),
  score: int("score").notNull(),
  checklistJson: json("checklistJson").notNull(),
  coachingNote: text("coachingNote"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type ConsultationQualityReview = typeof consultationQualityReviews.$inferSelect;
export type InsertConsultationQualityReview = typeof consultationQualityReviews.$inferInsert;

/** Organisation boundary for future branch, partner, and delegated operations. */
export const organizationUnits = mysqlTable("organizationUnits", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 160 }).notNull(),
  unitType: mysqlEnum("unitType", ["headquarters", "branch", "partner", "dealer"]).notNull().default("headquarters"),
  code: varchar("code", { length: 48 }).notNull().unique(),
  parentId: int("parentId"),
  active: int("active").notNull().default(1),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type OrganizationUnit = typeof organizationUnits.$inferSelect;
export type InsertOrganizationUnit = typeof organizationUnits.$inferInsert;

/** Corporate customer record and multi-site installation quote preparation. */
export const businessAccounts = mysqlTable("businessAccounts", {
  id: int("id").autoincrement().primaryKey(),
  organizationUnitId: int("organizationUnitId"),
  companyName: varchar("companyName", { length: 200 }).notNull(),
  businessNumber: varchar("businessNumber", { length: 64 }),
  contactName: varchar("contactName", { length: 120 }).notNull(),
  contactEmail: varchar("contactEmail", { length: 320 }),
  contactPhone: varchar("contactPhone", { length: 40 }),
  status: mysqlEnum("status", ["prospect", "qualified", "quote", "won", "lost"]).notNull().default("prospect"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type BusinessAccount = typeof businessAccounts.$inferSelect;
export type InsertBusinessAccount = typeof businessAccounts.$inferInsert;

/** Contract handoff package. Signing stays disabled until a chosen e-sign provider is connected. */
export const contractHandoffs = mysqlTable("contractHandoffs", {
  id: int("id").autoincrement().primaryKey(),
  consultationId: int("consultationId"),
  quoteId: int("quoteId"),
  status: mysqlEnum("status", ["not_ready", "ready_for_provider", "provider_connected", "sent", "signed", "void"]).notNull().default("not_ready"),
  providerKey: varchar("providerKey", { length: 96 }),
  payloadJson: json("payloadJson").notNull(),
  createdBy: varchar("createdBy", { length: 128 }).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type ContractHandoff = typeof contractHandoffs.$inferSelect;
export type InsertContractHandoff = typeof contractHandoffs.$inferInsert;

/** Outbox queue for CRM and external provider synchronization with auditable retries. */
export const integrationSyncJobs = mysqlTable("integrationSyncJobs", {
  id: int("id").autoincrement().primaryKey(),
  connector: varchar("connector", { length: 96 }).notNull(),
  entityType: varchar("entityType", { length: 96 }).notNull(),
  entityId: varchar("entityId", { length: 128 }).notNull(),
  action: varchar("action", { length: 96 }).notNull(),
  payloadJson: json("payloadJson").notNull(),
  status: mysqlEnum("status", ["pending", "retrying", "succeeded", "failed", "paused"]).notNull().default("pending"),
  attemptCount: int("attemptCount").notNull().default(0),
  lastError: text("lastError"),
  nextRetryAt: timestamp("nextRetryAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type IntegrationSyncJob = typeof integrationSyncJobs.$inferSelect;
export type InsertIntegrationSyncJob = typeof integrationSyncJobs.$inferInsert;

/** Incident record for a customer-impacting operational failure and recovery ownership. */
export const operationalIncidents = mysqlTable("operationalIncidents", {
  id: int("id").autoincrement().primaryKey(),
  title: varchar("title", { length: 200 }).notNull(),
  severity: mysqlEnum("severity", ["low", "medium", "high", "critical"]).notNull().default("medium"),
  status: mysqlEnum("status", ["open", "investigating", "mitigated", "resolved"]).notNull().default("open"),
  affectedService: varchar("affectedService", { length: 120 }).notNull(),
  ownerId: varchar("ownerId", { length: 128 }),
  details: text("details"),
  detectedAt: timestamp("detectedAt").defaultNow().notNull(),
  resolvedAt: timestamp("resolvedAt"),
});

export type OperationalIncident = typeof operationalIncidents.$inferSelect;
export type InsertOperationalIncident = typeof operationalIncidents.$inferInsert;

/** Evidence of backup and recovery exercises; actual backup storage remains governed by platform policy. */
export const recoveryDrills = mysqlTable("recoveryDrills", {
  id: int("id").autoincrement().primaryKey(),
  scope: varchar("scope", { length: 160 }).notNull(),
  status: mysqlEnum("status", ["planned", "running", "passed", "failed"]).notNull().default("planned"),
  targetRpoMinutes: int("targetRpoMinutes").notNull().default(1440),
  targetRtoMinutes: int("targetRtoMinutes").notNull().default(240),
  evidenceJson: json("evidenceJson"),
  performedBy: varchar("performedBy", { length: 128 }),
  performedAt: timestamp("performedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type RecoveryDrill = typeof recoveryDrills.$inferSelect;
export type InsertRecoveryDrill = typeof recoveryDrills.$inferInsert;

/** Master product catalog table for home tour appliances and rental options. */
export const products = mysqlTable("products", {
  id: varchar("id", { length: 96 }).primaryKey(),
  sceneId: varchar("sceneId", { length: 64 }).notNull(),
  name: varchar("name", { length: 160 }).notNull(),
  category: varchar("category", { length: 96 }).notNull(),
  model: varchar("model", { length: 160 }).notNull(),
  manufacturerModelNumber: varchar("manufacturerModelNumber", { length: 160 }),
  powerConsumption: varchar("powerConsumption", { length: 96 }),
  powerValue: int("powerValue"),
  powerUnit: varchar("powerUnit", { length: 32 }),
  installationConditions: varchar("installationConditions", { length: 255 }),
  badge: varchar("badge", { length: 64 }),
  image: varchar("image", { length: 1024 }).notNull(),
  specsJson: json("specsJson").$type<string[]>().notNull(),
  description: text("description"),
  monthlyFee: int("monthlyFee").notNull(),
  placementLabel: varchar("placementLabel", { length: 160 }),
  size: varchar("size", { length: 128 }).notNull().default("clamp(130px, 17vw, 260px)"),
  tagsJson: json("tagsJson").$type<string[]>(),
  visible: int("visible").notNull().default(1),
  sortOrder: int("sortOrder").notNull().default(0),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Product = typeof products.$inferSelect;
export type InsertProduct = typeof products.$inferInsert;

/** Rental term agreement monthly pricing per product (e.g. 3년, 5년, 7년, 9년). */
export const productRentalPlans = mysqlTable("productRentalPlans", {
  id: int("id").autoincrement().primaryKey(),
  productId: varchar("productId", { length: 96 }).notNull(),
  term: varchar("term", { length: 32 }).notNull(),
  monthlyFee: int("monthlyFee").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type ProductRentalPlan = typeof productRentalPlans.$inferSelect;
export type InsertProductRentalPlan = typeof productRentalPlans.$inferInsert;

/** Responsive viewport marker coordinates per product. */
export const productPositions = mysqlTable("productPositions", {
  id: int("id").autoincrement().primaryKey(),
  productId: varchar("productId", { length: 96 }).notNull(),
  sceneId: varchar("sceneId", { length: 64 }).notNull(),
  breakpoint: mysqlEnum("breakpoint", ["desktop", "tablet", "mobile"]).notNull(),
  leftPercent: varchar("leftPercent", { length: 32 }).notNull(),
  topPercent: varchar("topPercent", { length: 32 }).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type ProductPosition = typeof productPositions.$inferSelect;
export type InsertProductPosition = typeof productPositions.$inferInsert;

/** System configurations for discounts, partner cards, and super-admin API credentials. */
export const systemConfigurations = mysqlTable("systemConfigurations", {
  key: varchar("key", { length: 64 }).primaryKey(),
  valueJson: json("valueJson").notNull(),
  isSecret: int("isSecret").notNull().default(0),
  updatedBy: varchar("updatedBy", { length: 128 }).notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type SystemConfiguration = typeof systemConfigurations.$inferSelect;
export type InsertSystemConfiguration = typeof systemConfigurations.$inferInsert;


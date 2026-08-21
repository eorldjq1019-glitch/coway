import { and, asc, desc, eq, gt, gte, inArray, lte, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { InsertAuditLog, InsertCatalogTag, InsertMediaAsset, InsertOperationNote, InsertOperatorNotification, InsertPublicationVersion, InsertSceneProductOrder, InsertScheduledPublication, InsertScheduledPublicationRun, InsertSharedRentalPlan, InsertUser, InsertConsultationRequest, InsertConsultationActivity, InsertCustomerNotificationJob, InsertInstallationAssessment, InsertConsultationQuote, InsertPrivacyRequest, InsertPromotionRule, InsertProductCompatibilityRule, InsertConversionExperiment, InsertConsultationQualityReview, InsertOrganizationUnit, InsertBusinessAccount, InsertContractHandoff, InsertIntegrationSyncJob, InsertOperationalIncident, InsertRecoveryDrill, InsertProduct, InsertProductRentalPlan, InsertProductPosition, InsertSystemConfiguration, auditLogs, businessAccounts, catalogTags, consultationActivities, consultationQuotes, consultationQualityReviews, consultationRequests, contractHandoffs, conversionExperiments, customerNotificationJobs, installationAssessments, integrationSyncJobs, markerClickEvents, mediaAssets, operationNotes, operationalIncidents, operatorNotifications, organizationUnits, privacyRequests, productCompatibilityRules, productPositions, productRentalPlans, products, promotionRules, publicationVersions, recoveryDrills, sceneProductOrders, scheduledPublicationRuns, scheduledPublications, sharedRentalPlans, systemConfigurations, users } from "../drizzle/schema";
import { ENV } from "./_core/env";

let _db: ReturnType<typeof drizzle> | null = null;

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
  if (!user.openId) throw new Error("User openId is required for upsert");
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }

  const values: InsertUser = { openId: user.openId };
  const updateSet: Record<string, unknown> = {};
  const textFields = ["name", "email", "loginMethod"] as const;
  textFields.forEach((field) => {
    if (user[field] !== undefined) {
      const value = user[field] ?? null;
      values[field] = value;
      updateSet[field] = value;
    }
  });
  values.lastSignedIn = user.lastSignedIn ?? new Date();
  updateSet.lastSignedIn = values.lastSignedIn;
  values.role = user.role ?? (user.openId === ENV.ownerOpenId ? "admin" : "user");
  updateSet.role = values.role;
  await db.insert(users).values(values).onDuplicateKeyUpdate({ set: updateSet });
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);
  return result[0];
}

export type SharedPlanInput = {
  token: string;
  productIds: string[];
  term: string;
  budget: string;
  monthlyTotal: number;
  brandMessage: string;
  expiresAt: Date;
};

/** Returns true when a share link must no longer be shown or restored. */
export function isSharePlanExpired(expiresAt: Date, now = new Date()) {
  return expiresAt.getTime() <= now.getTime();
}

export async function createSharedRentalPlan(input: SharedPlanInput) {
  const db = await getDb();
  if (!db) throw new Error("공유 플랜 저장소를 사용할 수 없습니다.");
  const values: InsertSharedRentalPlan = { ...input };
  await db.insert(sharedRentalPlans).values(values);
  return input;
}

export async function getActiveSharedRentalPlan(token: string) {
  const db = await getDb();
  if (!db) throw new Error("공유 플랜 저장소를 사용할 수 없습니다.");
  const result = await db.select().from(sharedRentalPlans).where(and(eq(sharedRentalPlans.token, token), gt(sharedRentalPlans.expiresAt, new Date()))).limit(1);
  return result[0] ?? null;
}

export async function createMediaAsset(input: InsertMediaAsset) {
  const db = await getDb();
  if (!db) throw new Error("이미지 자산 저장소를 사용할 수 없습니다.");
  await db.insert(mediaAssets).values(input);
  return input;
}

export async function listMediaAssets(entityId?: string) {
  const db = await getDb();
  if (!db) throw new Error("이미지 자산 저장소를 사용할 수 없습니다.");
  return entityId ? db.select().from(mediaAssets).where(eq(mediaAssets.entityId, entityId)) : db.select().from(mediaAssets);
}

export async function createMarkerClick(input: { productId: string; sceneId: string; sessionId: string }) {
  const db = await getDb();
  if (!db) return;
  await db.insert(markerClickEvents).values(input);
}

export async function upsertSceneProductOrders(input: InsertSceneProductOrder[]) {
  const db = await getDb();
  if (!db || !input.length) return [];
  await db.delete(sceneProductOrders).where(and(eq(sceneProductOrders.sceneId, input[0].sceneId), eq(sceneProductOrders.status, input[0].status as "draft" | "published")));
  await db.insert(sceneProductOrders).values(input);
  return input;
}

export async function getPublishedSceneProductOrders(sceneId?: string) {
  const db = await getDb();
  if (!db) return [];
  return sceneId ? db.select().from(sceneProductOrders).where(and(eq(sceneProductOrders.sceneId, sceneId), eq(sceneProductOrders.status, "published" as "published"))).orderBy(sceneProductOrders.sortOrder) : db.select().from(sceneProductOrders).where(eq(sceneProductOrders.status, "published" as "published")).orderBy(sceneProductOrders.sceneId, sceneProductOrders.sortOrder);
}

export async function createAuditLog(input: InsertAuditLog) { const db = await getDb(); if (!db) return; await db.insert(auditLogs).values(input); }
export async function listAuditLogs(filters: { actorId?: string; action?: string; entityType?: string; from?: Date; to?: Date; limit?: number } = {}) { const db = await getDb(); if (!db) return []; const conditions = []; if (filters.actorId) conditions.push(eq(auditLogs.actorId, filters.actorId)); if (filters.action) conditions.push(eq(auditLogs.action, filters.action)); if (filters.entityType) conditions.push(eq(auditLogs.entityType, filters.entityType)); if (filters.from) conditions.push(gte(auditLogs.createdAt, filters.from)); if (filters.to) conditions.push(lte(auditLogs.createdAt, filters.to)); return db.select().from(auditLogs).where(conditions.length ? and(...conditions) : undefined).orderBy(desc(auditLogs.createdAt)).limit(filters.limit ?? 100); }
export async function createScheduledPublication(input: InsertScheduledPublication) { const db = await getDb(); if (!db) throw new Error("예약 게시 저장소를 사용할 수 없습니다."); await db.insert(scheduledPublications).values(input); return input; }
export async function listScheduledPublications(createdBy?: string) { const db = await getDb(); if (!db) return []; return db.select().from(scheduledPublications).where(createdBy ? eq(scheduledPublications.createdBy, createdBy) : undefined).orderBy(desc(scheduledPublications.publishAt)); }
export async function getScheduledPublicationByTaskUid(taskUid: string) { const db = await getDb(); if (!db) return null; const rows = await db.select().from(scheduledPublications).where(eq(scheduledPublications.taskUid, taskUid)).limit(1); return rows[0] ?? null; }
export async function updateScheduledPublicationStatus(taskUid: string, status: "scheduled" | "completed" | "cancelled" | "failed", publishAt?: Date) { const db = await getDb(); if (!db) return; await db.update(scheduledPublications).set({ status, ...(publishAt ? { publishAt } : {}) }).where(eq(scheduledPublications.taskUid, taskUid)); }
export async function addScheduledPublicationRun(input: InsertScheduledPublicationRun) { const db = await getDb(); if (!db) throw new Error("예약 실행 이력 저장소를 사용할 수 없습니다."); await db.insert(scheduledPublicationRuns).values(input); }
export async function listScheduledPublicationRuns(taskUid?: string) { const db = await getDb(); if (!db) return []; return db.select().from(scheduledPublicationRuns).where(taskUid ? eq(scheduledPublicationRuns.taskUid, taskUid) : undefined).orderBy(desc(scheduledPublicationRuns.startedAt)); }
export async function updateScheduledPublicationRun(id: number, patch: Partial<InsertScheduledPublicationRun>) { const db = await getDb(); if (!db) return; await db.update(scheduledPublicationRuns).set(patch).where(eq(scheduledPublicationRuns.id, id)); }
export async function getCatalogTagUsage() { const db = await getDb(); if (!db) return []; return db.select({ slug: catalogTags.slug, label: catalogTags.label, active: catalogTags.active }).from(catalogTags).orderBy(catalogTags.label); }
export async function createPublicationVersion(input: InsertPublicationVersion) { const db = await getDb(); if (!db) throw new Error("게시 버전 저장소를 사용할 수 없습니다."); await db.insert(publicationVersions).values(input); }
export async function listPublicationVersions(sceneId?: string) { const db = await getDb(); if (!db) return []; return db.select().from(publicationVersions).where(sceneId ? eq(publicationVersions.sceneId, sceneId) : undefined).orderBy(desc(publicationVersions.createdAt)); }
export async function updatePublicationVersionStatus(id: number, status: "draft" | "pending_review" | "approved" | "published" | "rolled_back", actorId?: string) { const db = await getDb(); if (!db) return; await db.update(publicationVersions).set({ status, ...(actorId ? { approvedBy: actorId } : {}), ...(status === "published" ? { publishedAt: new Date() } : {}) }).where(eq(publicationVersions.id, id)); }
export async function createOperatorNotification(input: InsertOperatorNotification) { const db = await getDb(); if (!db) return; await db.insert(operatorNotifications).values(input); }
export async function listOperatorNotifications(recipientId: string) { const db = await getDb(); if (!db) return []; return db.select().from(operatorNotifications).where(eq(operatorNotifications.recipientId, recipientId)).orderBy(desc(operatorNotifications.createdAt)).limit(100); }
export async function markOperatorNotificationRead(id: number, recipientId: string) { const db = await getDb(); if (!db) return; await db.update(operatorNotifications).set({ readAt: new Date() }).where(and(eq(operatorNotifications.id, id), eq(operatorNotifications.recipientId, recipientId))); }
export async function createOperationNote(input: InsertOperationNote) { const db = await getDb(); if (!db) throw new Error("운영 메모 저장소를 사용할 수 없습니다."); await db.insert(operationNotes).values(input); }
export async function createConsultationRequest(input: InsertConsultationRequest) { const db = await getDb(); if (!db) throw new Error("고객 상담 저장소를 사용할 수 없습니다."); const result = await db.insert(consultationRequests).values(input); return Number(result[0].insertId); }
export async function getConsultationRequestByPortalToken(portalToken: string) { const db = await getDb(); if (!db) return null; const rows = await db.select().from(consultationRequests).where(and(eq(consultationRequests.portalToken, portalToken), gt(consultationRequests.portalExpiresAt, new Date()))).limit(1); return rows[0] ?? null; }
export async function touchConsultationPortal(id: number) { const db = await getDb(); if (!db) return; await db.update(consultationRequests).set({ portalLastAccessAt: new Date() }).where(eq(consultationRequests.id, id)); }
export async function listConsultationRequests(filters: { stage?: string; assigneeId?: string; overdueOnly?: boolean } = {}) { const db = await getDb(); if (!db) return []; const conditions = []; if (filters.stage) conditions.push(eq(consultationRequests.leadStage, filters.stage as "new" | "qualified" | "consulting" | "quote_sent" | "installation_review" | "won" | "lost" | "on_hold")); if (filters.assigneeId) conditions.push(eq(consultationRequests.assigneeId, filters.assigneeId)); if (filters.overdueOnly) conditions.push(lte(consultationRequests.slaDueAt, new Date())); return db.select().from(consultationRequests).where(conditions.length ? and(...conditions) : undefined).orderBy(desc(consultationRequests.priority), desc(consultationRequests.createdAt)).limit(300); }
export async function updateConsultationRequest(id: number, patch: Partial<InsertConsultationRequest>) { const db = await getDb(); if (!db) throw new Error("고객 상담 저장소를 사용할 수 없습니다."); await db.update(consultationRequests).set(patch).where(eq(consultationRequests.id, id)); }
export async function createConsultationActivity(input: InsertConsultationActivity) { const db = await getDb(); if (!db) throw new Error("고객 활동 저장소를 사용할 수 없습니다."); await db.insert(consultationActivities).values(input); }
export async function listConsultationActivities(consultationId: number) { const db = await getDb(); if (!db) return []; return db.select().from(consultationActivities).where(eq(consultationActivities.consultationId, consultationId)).orderBy(desc(consultationActivities.createdAt)).limit(200); }
export async function createCustomerNotificationJob(input: InsertCustomerNotificationJob) { const db = await getDb(); if (!db) throw new Error("고객 알림 저장소를 사용할 수 없습니다."); const result = await db.insert(customerNotificationJobs).values(input); return Number(result[0].insertId); }
export async function listCustomerNotificationJobs(consultationId?: number) { const db = await getDb(); if (!db) return []; return db.select().from(customerNotificationJobs).where(consultationId ? eq(customerNotificationJobs.consultationId, consultationId) : undefined).orderBy(desc(customerNotificationJobs.createdAt)).limit(300); }
export async function updateCustomerNotificationJob(id: number, patch: Partial<InsertCustomerNotificationJob>) { const db = await getDb(); if (!db) throw new Error("고객 알림 저장소를 사용할 수 없습니다."); await db.update(customerNotificationJobs).set(patch).where(eq(customerNotificationJobs.id, id)); }
export async function createInstallationAssessment(input: InsertInstallationAssessment) { const db = await getDb(); if (!db) throw new Error("설치 진단 저장소를 사용할 수 없습니다."); const result = await db.insert(installationAssessments).values(input); return Number(result[0].insertId); }
export async function listInstallationAssessments(consultationId?: number) { const db = await getDb(); if (!db) return []; return db.select().from(installationAssessments).where(consultationId ? eq(installationAssessments.consultationId, consultationId) : undefined).orderBy(desc(installationAssessments.createdAt)).limit(300); }
export async function updateInstallationAssessment(id: number, patch: Partial<InsertInstallationAssessment>) { const db = await getDb(); if (!db) throw new Error("설치 진단 저장소를 사용할 수 없습니다."); await db.update(installationAssessments).set(patch).where(eq(installationAssessments.id, id)); }
export async function createConsultationQuote(input: InsertConsultationQuote) { const db = await getDb(); if (!db) throw new Error("견적 저장소를 사용할 수 없습니다."); const result = await db.insert(consultationQuotes).values(input); return Number(result[0].insertId); }
export async function listConsultationQuotes(consultationId?: number) { const db = await getDb(); if (!db) return []; return db.select().from(consultationQuotes).where(consultationId ? eq(consultationQuotes.consultationId, consultationId) : undefined).orderBy(desc(consultationQuotes.createdAt)).limit(300); }
export async function updateConsultationQuote(id: number, patch: Partial<InsertConsultationQuote>) { const db = await getDb(); if (!db) throw new Error("견적 저장소를 사용할 수 없습니다."); await db.update(consultationQuotes).set(patch).where(eq(consultationQuotes.id, id)); }
export async function createPrivacyRequest(input: InsertPrivacyRequest) { const db = await getDb(); if (!db) throw new Error("개인정보 요청 저장소를 사용할 수 없습니다."); const result = await db.insert(privacyRequests).values(input); return Number(result[0].insertId); }
export async function listPrivacyRequests() { const db = await getDb(); if (!db) return []; return db.select().from(privacyRequests).orderBy(desc(privacyRequests.createdAt)).limit(300); }
export async function updatePrivacyRequest(id: number, patch: Partial<InsertPrivacyRequest>) { const db = await getDb(); if (!db) throw new Error("개인정보 요청 저장소를 사용할 수 없습니다."); await db.update(privacyRequests).set(patch).where(eq(privacyRequests.id, id)); }
export async function listPromotionRules() { const db = await getDb(); if (!db) return []; return db.select().from(promotionRules).orderBy(promotionRules.priority, desc(promotionRules.createdAt)); }
export async function createPromotionRule(input: InsertPromotionRule) { const db = await getDb(); if (!db) throw new Error("프로모션 저장소를 사용할 수 없습니다."); const result = await db.insert(promotionRules).values(input); return Number(result[0].insertId); }
export async function updatePromotionRule(id: number, patch: Partial<InsertPromotionRule>) { const db = await getDb(); if (!db) throw new Error("프로모션 저장소를 사용할 수 없습니다."); await db.update(promotionRules).set(patch).where(eq(promotionRules.id, id)); }
export async function listProductCompatibilityRules(activeOnly = false) { const db = await getDb(); if (!db) return []; return db.select().from(productCompatibilityRules).where(activeOnly ? eq(productCompatibilityRules.active, 1) : undefined).orderBy(desc(productCompatibilityRules.createdAt)); }
export async function createProductCompatibilityRule(input: InsertProductCompatibilityRule) { const db = await getDb(); if (!db) throw new Error("호환성 규칙 저장소를 사용할 수 없습니다."); const result = await db.insert(productCompatibilityRules).values(input); return Number(result[0].insertId); }
export async function updateProductCompatibilityRule(id: number, patch: Partial<InsertProductCompatibilityRule>) { const db = await getDb(); if (!db) throw new Error("호환성 규칙 저장소를 사용할 수 없습니다."); await db.update(productCompatibilityRules).set(patch).where(eq(productCompatibilityRules.id, id)); }
export async function listConversionExperiments() { const db = await getDb(); if (!db) return []; return db.select().from(conversionExperiments).orderBy(desc(conversionExperiments.createdAt)); }
export async function createConversionExperiment(input: InsertConversionExperiment) { const db = await getDb(); if (!db) throw new Error("실험 저장소를 사용할 수 없습니다."); const result = await db.insert(conversionExperiments).values(input); return Number(result[0].insertId); }
export async function updateConversionExperiment(id: number, patch: Partial<InsertConversionExperiment>) { const db = await getDb(); if (!db) throw new Error("실험 저장소를 사용할 수 없습니다."); await db.update(conversionExperiments).set(patch).where(eq(conversionExperiments.id, id)); }
export async function listConsultationQualityReviews(consultationId?: number) { const db = await getDb(); if (!db) return []; return db.select().from(consultationQualityReviews).where(consultationId ? eq(consultationQualityReviews.consultationId, consultationId) : undefined).orderBy(desc(consultationQualityReviews.createdAt)).limit(300); }
export async function createConsultationQualityReview(input: InsertConsultationQualityReview) { const db = await getDb(); if (!db) throw new Error("상담 품질 저장소를 사용할 수 없습니다."); const result = await db.insert(consultationQualityReviews).values(input); return Number(result[0].insertId); }
export async function listOrganizationUnits() { const db = await getDb(); if (!db) return []; return db.select().from(organizationUnits).orderBy(organizationUnits.name); }
export async function createOrganizationUnit(input: InsertOrganizationUnit) { const db = await getDb(); if (!db) throw new Error("조직 저장소를 사용할 수 없습니다."); const result = await db.insert(organizationUnits).values(input); return Number(result[0].insertId); }
export async function listBusinessAccounts() { const db = await getDb(); if (!db) return []; return db.select().from(businessAccounts).orderBy(desc(businessAccounts.createdAt)).limit(300); }
export async function createBusinessAccount(input: InsertBusinessAccount) { const db = await getDb(); if (!db) throw new Error("B2B 고객 저장소를 사용할 수 없습니다."); const result = await db.insert(businessAccounts).values(input); return Number(result[0].insertId); }
export async function listContractHandoffs() { const db = await getDb(); if (!db) return []; return db.select().from(contractHandoffs).orderBy(desc(contractHandoffs.createdAt)).limit(300); }
export async function createContractHandoff(input: InsertContractHandoff) { const db = await getDb(); if (!db) throw new Error("계약 인계 저장소를 사용할 수 없습니다."); const result = await db.insert(contractHandoffs).values(input); return Number(result[0].insertId); }
export async function updateContractHandoff(id: number, patch: Partial<InsertContractHandoff>) { const db = await getDb(); if (!db) throw new Error("계약 인계 저장소를 사용할 수 없습니다."); await db.update(contractHandoffs).set(patch).where(eq(contractHandoffs.id, id)); }
export async function listIntegrationSyncJobs() { const db = await getDb(); if (!db) return []; return db.select().from(integrationSyncJobs).orderBy(desc(integrationSyncJobs.updatedAt)).limit(300); }
export async function createIntegrationSyncJob(input: InsertIntegrationSyncJob) { const db = await getDb(); if (!db) throw new Error("연동 큐 저장소를 사용할 수 없습니다."); const result = await db.insert(integrationSyncJobs).values(input); return Number(result[0].insertId); }
export async function updateIntegrationSyncJob(id: number, patch: Partial<InsertIntegrationSyncJob>) { const db = await getDb(); if (!db) throw new Error("연동 큐 저장소를 사용할 수 없습니다."); await db.update(integrationSyncJobs).set(patch).where(eq(integrationSyncJobs.id, id)); }
export async function listOperationalIncidents() { const db = await getDb(); if (!db) return []; return db.select().from(operationalIncidents).orderBy(desc(operationalIncidents.detectedAt)).limit(200); }
export async function createOperationalIncident(input: InsertOperationalIncident) { const db = await getDb(); if (!db) throw new Error("장애 저장소를 사용할 수 없습니다."); const result = await db.insert(operationalIncidents).values(input); return Number(result[0].insertId); }
export async function updateOperationalIncident(id: number, patch: Partial<InsertOperationalIncident>) { const db = await getDb(); if (!db) throw new Error("장애 저장소를 사용할 수 없습니다."); await db.update(operationalIncidents).set(patch).where(eq(operationalIncidents.id, id)); }
export async function listRecoveryDrills() { const db = await getDb(); if (!db) return []; return db.select().from(recoveryDrills).orderBy(desc(recoveryDrills.createdAt)).limit(200); }
export async function createRecoveryDrill(input: InsertRecoveryDrill) { const db = await getDb(); if (!db) throw new Error("복구 훈련 저장소를 사용할 수 없습니다."); const result = await db.insert(recoveryDrills).values(input); return Number(result[0].insertId); }
export async function updateRecoveryDrill(id: number, patch: Partial<InsertRecoveryDrill>) { const db = await getDb(); if (!db) throw new Error("복구 훈련 저장소를 사용할 수 없습니다."); await db.update(recoveryDrills).set(patch).where(eq(recoveryDrills.id, id)); }
export async function listOperationNotes(entityType: string, entityId: string) { const db = await getDb(); if (!db) return []; return db.select().from(operationNotes).where(and(eq(operationNotes.entityType, entityType), eq(operationNotes.entityId, entityId))).orderBy(desc(operationNotes.createdAt)); }
export async function listCatalogTags() { const db = await getDb(); if (!db) return []; return db.select().from(catalogTags).orderBy(catalogTags.label); }
export async function createCatalogTag(input: InsertCatalogTag) { const db = await getDb(); if (!db) throw new Error("태그 저장소를 사용할 수 없습니다."); await db.insert(catalogTags).values(input); return input; }
export async function updateCatalogTag(id: number, input: Partial<InsertCatalogTag>) { const db = await getDb(); if (!db) throw new Error("태그 저장소를 사용할 수 없습니다."); await db.update(catalogTags).set(input).where(eq(catalogTags.id, id)); }

export async function getMarkerClickStats(period: "day" | "week" | "month" = "week") {
  const db = await getDb();
  if (!db) throw new Error("통계 저장소를 사용할 수 없습니다.");
  const start = new Date();
  if (period === "day") start.setDate(start.getDate() - 1);
  if (period === "week") start.setDate(start.getDate() - 7);
  if (period === "month") start.setDate(start.getDate() - 30);
  const rows = await db.select({ productId: markerClickEvents.productId, sceneId: markerClickEvents.sceneId, clicks: sql<number>`count(*)` }).from(markerClickEvents).where(gte(markerClickEvents.createdAt, start)).groupBy(markerClickEvents.productId, markerClickEvents.sceneId).orderBy(desc(sql`count(*)`));
  return rows;
}
export async function getConversionFunnelStats(period: "week" | "month" = "week") {
  const db = await getDb();
  if (!db) return { markerClicks: 0, savedPlans: 0, consultations: 0, won: 0 };
  const from = new Date();
  from.setDate(from.getDate() - (period === "week" ? 7 : 30));
  const [marker] = await db.select({ count: sql<number>`count(*)` }).from(markerClickEvents).where(gte(markerClickEvents.createdAt, from));
  const [plans] = await db.select({ count: sql<number>`count(*)` }).from(sharedRentalPlans).where(gte(sharedRentalPlans.createdAt, from));
  const [consultations] = await db.select({ count: sql<number>`count(*)` }).from(consultationRequests).where(gte(consultationRequests.createdAt, from));
  const [won] = await db.select({ count: sql<number>`count(*)` }).from(consultationRequests).where(and(gte(consultationRequests.createdAt, from), eq(consultationRequests.leadStage, "won")));
  return { markerClicks: Number(marker?.count ?? 0), savedPlans: Number(plans?.count ?? 0), consultations: Number(consultations?.count ?? 0), won: Number(won?.count ?? 0) };
}

export type DbCatalogProduct = {
  id: string;
  sceneId: string;
  name: string;
  category: string;
  model: string;
  manufacturerModelNumber?: string;
  powerConsumption?: string;
  powerValue?: number;
  powerUnit?: "W" | "kWh/월" | "kWh/년";
  installationConditions?: string;
  badge?: "추천" | "베스트";
  image: string;
  specs: [string, string];
  description?: string;
  monthlyFee: number;
  rentalPlans: Record<string, number>;
  placementLabel?: string;
  size: string;
  tags?: string[];
  visible: boolean;
  sortOrder: number;
  positions: {
    desktop: { left: number; top: number };
    tablet: { left: number; top: number };
    mobile: { left: number; top: number };
  };
};

export async function getPublishedProducts(): Promise<DbCatalogProduct[]> {
  const db = await getDb();
  if (!db) return [];

  const productRows = await db
    .select()
    .from(products)
    .where(eq(products.visible, 1))
    .orderBy(asc(products.sortOrder));

  if (productRows.length === 0) return [];

  const productIds = productRows.map((p) => p.id);

  const [planRows, positionRows] = await Promise.all([
    db.select().from(productRentalPlans).where(inArray(productRentalPlans.productId, productIds)),
    db.select().from(productPositions).where(inArray(productPositions.productId, productIds)),
  ]);

  const plansByProduct = new Map<string, Record<string, number>>();
  planRows.forEach((row) => {
    const existing = plansByProduct.get(row.productId) || {};
    existing[row.term] = row.monthlyFee;
    plansByProduct.set(row.productId, existing);
  });

  const positionsByProduct = new Map<
    string,
    {
      desktop: { left: number; top: number };
      tablet: { left: number; top: number };
      mobile: { left: number; top: number };
    }
  >();

  positionRows.forEach((row) => {
    const existing = positionsByProduct.get(row.productId) || {
      desktop: { left: 50, top: 50 },
      tablet: { left: 50, top: 50 },
      mobile: { left: 50, top: 50 },
    };
    const left = parseFloat(row.leftPercent) || 50;
    const top = parseFloat(row.topPercent) || 50;
    existing[row.breakpoint] = { left, top };
    positionsByProduct.set(row.productId, existing);
  });

  return productRows.map((p) => {
    const plans = plansByProduct.get(p.id) || {
      "3년": p.monthlyFee,
      "5년": p.monthlyFee,
      "7년": p.monthlyFee,
      "9년": p.monthlyFee,
    };
    const positions = positionsByProduct.get(p.id) || {
      desktop: { left: 50, top: 50 },
      tablet: { left: 50, top: 50 },
      mobile: { left: 50, top: 50 },
    };

    return {
      id: p.id,
      sceneId: p.sceneId,
      name: p.name,
      category: p.category,
      model: p.model,
      manufacturerModelNumber: p.manufacturerModelNumber ?? undefined,
      powerConsumption: p.powerConsumption ?? undefined,
      powerValue: p.powerValue ?? undefined,
      powerUnit: (p.powerUnit as "W" | "kWh/월" | "kWh/년") ?? undefined,
      installationConditions: p.installationConditions ?? undefined,
      badge: (p.badge as "추천" | "베스트") ?? undefined,
      image: p.image,
      specs: (p.specsJson as [string, string]) || ["", ""],
      description: p.description ?? undefined,
      monthlyFee: p.monthlyFee,
      rentalPlans: plans,
      placementLabel: p.placementLabel ?? undefined,
      size: p.size,
      tags: (p.tagsJson as string[]) || [],
      visible: Boolean(p.visible),
      sortOrder: p.sortOrder,
      positions,
    };
  });
}

export async function listAllAdminProducts(): Promise<DbCatalogProduct[]> {
  const db = await getDb();
  if (!db) return [];

  const productRows = await db.select().from(products).orderBy(asc(products.sortOrder));
  if (productRows.length === 0) return [];

  const productIds = productRows.map((p) => p.id);

  const [planRows, positionRows] = await Promise.all([
    db.select().from(productRentalPlans).where(inArray(productRentalPlans.productId, productIds)),
    db.select().from(productPositions).where(inArray(productPositions.productId, productIds)),
  ]);

  const plansByProduct = new Map<string, Record<string, number>>();
  planRows.forEach((row) => {
    const existing = plansByProduct.get(row.productId) || {};
    existing[row.term] = row.monthlyFee;
    plansByProduct.set(row.productId, existing);
  });

  const positionsByProduct = new Map<
    string,
    {
      desktop: { left: number; top: number };
      tablet: { left: number; top: number };
      mobile: { left: number; top: number };
    }
  >();

  positionRows.forEach((row) => {
    const existing = positionsByProduct.get(row.productId) || {
      desktop: { left: 50, top: 50 },
      tablet: { left: 50, top: 50 },
      mobile: { left: 50, top: 50 },
    };
    const left = parseFloat(row.leftPercent) || 50;
    const top = parseFloat(row.topPercent) || 50;
    existing[row.breakpoint] = { left, top };
    positionsByProduct.set(row.productId, existing);
  });

  return productRows.map((p) => {
    const plans = plansByProduct.get(p.id) || {
      "3년": p.monthlyFee,
      "5년": p.monthlyFee,
      "7년": p.monthlyFee,
      "9년": p.monthlyFee,
    };
    const positions = positionsByProduct.get(p.id) || {
      desktop: { left: 50, top: 50 },
      tablet: { left: 50, top: 50 },
      mobile: { left: 50, top: 50 },
    };

    return {
      id: p.id,
      sceneId: p.sceneId,
      name: p.name,
      category: p.category,
      model: p.model,
      manufacturerModelNumber: p.manufacturerModelNumber ?? undefined,
      powerConsumption: p.powerConsumption ?? undefined,
      powerValue: p.powerValue ?? undefined,
      powerUnit: (p.powerUnit as "W" | "kWh/월" | "kWh/년") ?? undefined,
      installationConditions: p.installationConditions ?? undefined,
      badge: (p.badge as "추천" | "베스트") ?? undefined,
      image: p.image,
      specs: (p.specsJson as [string, string]) || ["", ""],
      description: p.description ?? undefined,
      monthlyFee: p.monthlyFee,
      rentalPlans: plans,
      placementLabel: p.placementLabel ?? undefined,
      size: p.size,
      tags: (p.tagsJson as string[]) || [],
      visible: Boolean(p.visible),
      sortOrder: p.sortOrder,
      positions,
    };
  });
}

export async function upsertProductCatalogItem(
  productData: InsertProduct,
  rentalPlans?: Record<string, number>,
  positions?: {
    desktop?: { left: number; top: number };
    tablet?: { left: number; top: number };
    mobile?: { left: number; top: number };
  }
) {
  const db = await getDb();
  if (!db) throw new Error("데이터베이스에 연결할 수 없습니다.");

  await db
    .insert(products)
    .values(productData)
    .onDuplicateKeyUpdate({ set: productData });

  if (rentalPlans) {
    await db.delete(productRentalPlans).where(eq(productRentalPlans.productId, productData.id));
    const planInserts: InsertProductRentalPlan[] = Object.entries(rentalPlans).map(
      ([term, monthlyFee]) => ({
        productId: productData.id,
        term,
        monthlyFee,
      })
    );
    if (planInserts.length > 0) {
      await db.insert(productRentalPlans).values(planInserts);
    }
  }

  if (positions) {
    await db.delete(productPositions).where(eq(productPositions.productId, productData.id));
    const posInserts: InsertProductPosition[] = [];
    if (positions.desktop) {
      posInserts.push({
        productId: productData.id,
        sceneId: productData.sceneId,
        breakpoint: "desktop",
        leftPercent: String(positions.desktop.left),
        topPercent: String(positions.desktop.top),
      });
    }
    if (positions.tablet) {
      posInserts.push({
        productId: productData.id,
        sceneId: productData.sceneId,
        breakpoint: "tablet",
        leftPercent: String(positions.tablet.left),
        topPercent: String(positions.tablet.top),
      });
    }
    if (positions.mobile) {
      posInserts.push({
        productId: productData.id,
        sceneId: productData.sceneId,
        breakpoint: "mobile",
        leftPercent: String(positions.mobile.left),
        topPercent: String(positions.mobile.top),
      });
    }
    if (posInserts.length > 0) {
      await db.insert(productPositions).values(posInserts);
    }
  }
}

export async function deleteProductCatalogItem(productId: string) {
  const db = await getDb();
  if (!db) throw new Error("데이터베이스에 연결할 수 없습니다.");

  await Promise.all([
    db.delete(products).where(eq(products.id, productId)),
    db.delete(productRentalPlans).where(eq(productRentalPlans.productId, productId)),
    db.delete(productPositions).where(eq(productPositions.productId, productId)),
  ]);
}

export async function getSystemConfig(key: string) {
  const db = await getDb();
  if (!db) return null;
  const result = await db.select().from(systemConfigurations).where(eq(systemConfigurations.key, key)).limit(1);
  return result[0] ?? null;
}

export async function setSystemConfig(input: { key: string; valueJson: any; isSecret?: number; updatedBy: string }) {
  const db = await getDb();
  if (!db) throw new Error("데이터베이스에 연결할 수 없습니다.");

  const values: InsertSystemConfiguration = {
    key: input.key,
    valueJson: input.valueJson,
    isSecret: input.isSecret ?? 0,
    updatedBy: input.updatedBy,
  };

  await db.insert(systemConfigurations).values(values).onDuplicateKeyUpdate({
    set: {
      valueJson: input.valueJson,
      isSecret: input.isSecret ?? 0,
      updatedBy: input.updatedBy,
    },
  });
  return values;
}

export async function listPublicSystemConfigs() {
  const db = await getDb();
  if (!db) return [];
  return db.select({ key: systemConfigurations.key, valueJson: systemConfigurations.valueJson }).from(systemConfigurations).where(eq(systemConfigurations.isSecret, 0));
}

export async function listAllSystemConfigs() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(systemConfigurations);
}

export async function updateConsultationLeadStage(input: { id: number; status?: "new" | "contacted" | "scheduled" | "completed" | "cancelled"; leadStage: "new" | "qualified" | "consulting" | "quote_sent" | "installation_review" | "won" | "lost" | "on_hold"; actorId: string; note?: string }) {
  const db = await getDb();
  if (!db) throw new Error("데이터베이스에 연결할 수 없습니다.");

  const updateFields: any = { leadStage: input.leadStage };
  if (input.status) updateFields.status = input.status;
  if (input.note) updateFields.operatorNote = input.note;

  await db.update(consultationRequests).set(updateFields).where(eq(consultationRequests.id, input.id));

  await db.insert(consultationActivities).values({
    consultationId: input.id,
    type: "stage_changed",
    channel: "internal",
    actorId: input.actorId,
    body: `상태가 [${input.leadStage}] 단계로 변경되었습니다.${input.note ? ` (메모: ${input.note})` : ""}`,
  });
}


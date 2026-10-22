export type ConsultationLeadStage = "new" | "qualified" | "consulting" | "quote_sent" | "installation_review" | "won" | "lost" | "on_hold" | "submitted-to-hq" | "hq-review" | "contract-sent" | "install-scheduled" | "installed" | "confirmed" | "expired";
export type ConsultationStatus = "new" | "contacted" | "scheduled" | "completed" | "cancelled" | "submitted-to-hq" | "contract-sent" | "agent_pending_confirmation" | "remote-request" | "confirmed" | "expired" | "deleted";
export type ConsultationPriority = "low" | "normal" | "high" | "urgent";
export type PreferredChannel = "kakao" | "sms" | "email" | "phone";

export type ConsultationRequest = {
  id: string; name: string; phone: string; email?: string | null; preferredAt: Date; timezone: string;
  planJson: { productIds: string[]; monthlyTotal: number; term?: string; budget?: string; interestCategories?: string[]; preferredTimeUnset?: boolean };
  sourceToken?: string | null; portalToken?: string | null; portalTokenHash?: string | null; confirmationTokenHash?: string | null; completionTokenHash?: string | null; customerTokenHash?: string | null; newPortalTokenHash?: string | null; portalExpiresAt?: Date | null; portalLastAccessAt?: Date | null;
  consentAt: Date; status: ConsultationStatus; leadStage: ConsultationLeadStage; priority: ConsultationPriority;
  assigneeId?: string | null; assigneeName?: string | null; nextActionAt?: Date | null; slaDueAt?: Date | null;
  lastContactedAt?: Date | null; preferredChannel: PreferredChannel; marketingConsentAt?: Date | null;
  origin: string; contractReadiness: "not_ready" | "consultation" | "quote_ready" | "future_contract";
  operatorNote?: string | null; idempotencyKey?: string | null; createdAt: Date; updatedAt: Date;
  branchId?: string | null; intakeIntent?: "consult" | "apply" | "purchase" | null;
};
export type InsertConsultationRequest = Partial<Omit<ConsultationRequest, "id">> & {
  name: string; phone: string; preferredAt: Date; planJson: ConsultationRequest["planJson"]; consentAt: Date;
};
export type ConsultationActivity = {
  id: string; consultationId: string;
  type: "created" | "assigned" | "stage_changed" | "contact_attempt" | "note" | "quote" | "reminder" | "installation_review" | "consent" | "contract_ready";
  channel: "internal" | PreferredChannel; actorId?: string | null; body?: string | null;
  metadataJson?: Record<string, unknown> | null; dueAt?: Date | null; completedAt?: Date | null; createdAt: Date;
};
export type InsertConsultationActivity = Omit<ConsultationActivity, "id" | "consultationId" | "createdAt"> & { consultationId: string | number; createdAt?: Date };
export type CustomerNotificationJob = {
  id: string; consultationId: string; channel: "kakao" | "sms" | "email"; templateKey: string;
  payloadJson: Record<string, unknown>; status: "draft" | "scheduled" | "queued" | "sent" | "failed" | "cancelled";
  scheduledAt?: Date | null; sentAt?: Date | null; failureReason?: string | null; createdBy: string; createdAt: Date;
};
export type InsertCustomerNotificationJob = Omit<CustomerNotificationJob, "id" | "consultationId" | "createdAt"> & { consultationId: string | number; createdAt?: Date };
export type InstallationAssessment = {
  id: string; consultationId: string; regionCode?: string | null; serviceable: number; firstAvailableAt?: Date | null;
  status: "pending" | "reviewing" | "approved" | "needs_visit" | "not_serviceable"; checklistJson: Record<string, unknown>;
  sitePhotoKeys?: string[] | null; reviewedBy?: string | null; reviewedAt?: Date | null; createdAt: Date; updatedAt: Date;
};
export type InsertInstallationAssessment = Omit<InstallationAssessment, "id" | "consultationId" | "createdAt" | "updatedAt"> & { consultationId: string | number; createdAt?: Date; updatedAt?: Date };
export type ConsultationQuote = {
  id: string; consultationId: string; versionNo: number; status: "draft" | "sent" | "accepted" | "expired" | "superseded";
  quoteJson: Record<string, unknown>; monthlyTotal: number; expiresAt?: Date | null; pdfKey?: string | null;
  createdBy: string; createdAt: Date; sentAt?: Date | null;
};
export type InsertConsultationQuote = Omit<ConsultationQuote, "id" | "consultationId" | "createdAt"> & { consultationId: string | number; createdAt?: Date };
export type PrivacyRequest = {
  id: string; consultationId?: string | null; requestType: "access" | "delete" | "anonymize" | "marketing_opt_out";
  status: "received" | "verifying" | "completed" | "rejected"; requesterEmail?: string | null; requesterPhone?: string | null;
  dueAt: Date; resolvedBy?: string | null; resolvedAt?: Date | null; createdAt: Date;
};
export type InsertPrivacyRequest = Omit<PrivacyRequest, "id" | "createdAt" | "status"> & { status?: PrivacyRequest["status"]; consultationId?: string | number | null; createdAt?: Date };
export type ConsultationQualityReview = {
  id: string; consultationId: string; reviewerId: string; score: number; checklistJson: Record<string, unknown>;
  coachingNote?: string | null; createdAt: Date;
};
export type InsertConsultationQualityReview = Omit<ConsultationQualityReview, "id" | "consultationId" | "createdAt"> & { consultationId: string | number; createdAt?: Date };

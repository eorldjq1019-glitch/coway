export const QA_UID_ENV = "GO_LIVE_CHECK_UID";

export const SEED = [
  {
    collection: "users",
    limit: 5,
    pick: [
      { where: ["openId", "==", "$QA_UID"], limit: 1 },
      { where: ["role", "==", "pending"], limit: 1 },
      { where: ["role", "==", "agent"], limit: 1 },
      { where: ["role", "==", "manager"], limit: 1 },
      { where: ["role", "==", "president"], limit: 1 },
    ],
  },
  {
    collection: "consultationRequests",
    limit: 10,
    pick: ["new", "contacted", "scheduled", "completed", "cancelled"].map((s) => ({
      where: ["status", "==", s],
      limit: 2,
    })),
  },
  { collection: "consultationActivities", limit: 5 },
  { collection: "auditLogs", limit: 20 },
  { collection: "systemConfigs", limit: 500 },
  { collection: "siteSettings", limit: 200 },
  { collection: "legal_docs", limit: 50 },
  { collection: "catalogTags", limit: 3 },
  { collection: "organizationUnits", limit: 3 },
  { collection: "referralCodes", limit: 5 },
  { collection: "partnerLeads", limit: 5 },
  { collection: "partnerSettlements", limit: 3 },
  { collection: "partnerHeroSlides", limit: 3 },
  { collection: "partnerCareerCards", limit: 3 },
];

export function validateSeedConfig() {
  if (!Array.isArray(SEED) || SEED.length === 0) {
    throw new Error("SEED must be a non-empty array");
  }
  for (const entry of SEED) {
    if (!entry.collection || typeof entry.collection !== "string") {
      throw new Error("SEED entry missing collection string");
    }
    if (typeof entry.limit !== "number" || entry.limit <= 0) {
      throw new Error("SEED entry limit must be positive number");
    }
    if (entry.pick) {
      if (!Array.isArray(entry.pick)) {
        throw new Error("SEED entry pick must be an array");
      }
      for (const p of entry.pick) {
        if (!Array.isArray(p.where) || p.where.length !== 3) {
          throw new Error("SEED entry pick.where must have 3 elements");
        }
      }
    }
  }
  return true;
}

export function assertDumpSelftest(maskDoc, reviveDoc) {
  validateSeedConfig();
  const sample = {
    phone: "010-1234-5678", email: "test@coway.test", userToken: "tok123", secretEnc: "encData",
    displayName: "홍길동", createdAt: { toDate: () => new Date("2026-09-18T10:00:00Z") },
    items: [{ updatedAt: { toDate: () => new Date("2026-09-18T11:00:00Z") } }],
  };
  const masked = maskDoc(sample);
  if (!masked.phone.startsWith("010") || masked.phone.length !== 11) throw new Error("phone mask failed");
  if (!masked.email.endsWith("@example.invalid")) throw new Error("email mask failed");
  if (masked.userToken !== "[masked]" || masked.secretEnc !== "[masked]") throw new Error("secret mask failed");
  if (masked.displayName !== "홍**") throw new Error("name mask failed");
  if (!masked.createdAt?.__ts__ || !masked.items[0]?.updatedAt?.__ts__) throw new Error("ts mask failed");

  const revived = reviveDoc(masked, { fromDate: (d) => ({ toDate: () => d }) });
  if (typeof revived.createdAt?.toDate !== "function") throw new Error("revive ts failed");
  if (typeof revived.items[0]?.updatedAt?.toDate !== "function") throw new Error("revive nested ts failed");
  return true;
}

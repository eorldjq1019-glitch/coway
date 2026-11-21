import { describe, it, expect, vi } from "vitest";
import fs from "fs";
import path from "path";
import { validateCoreEnv } from "./_core/env.js";

const { mockAuditLogs } = vi.hoisted(() => ({
  mockAuditLogs: [] as any[],
}));

vi.mock("./db/admin.users.js", () => ({
  createAuditLog: vi.fn(async (data: any) => {
    mockAuditLogs.push(data);
  }),
}));
vi.mock("./db/settlementAudit.js", () => ({
  auditOnce: vi.fn(async (_id: string, data: any) => {
    mockAuditLogs.push(data);
  }),
}));
vi.mock("./db/auditLogs.js", () => ({
  createAuditLog: vi.fn(async (data: any) => {
    mockAuditLogs.push(data);
  }),
}));
vi.mock("./db.js", async (importOriginal) => {
  const actual = await importOriginal<Record<string, any>>();
  return {
    ...actual,
    createAuditLog: vi.fn(async (data: any) => {
      mockAuditLogs.push(data);
    }),
    getSystemConfig: vi.fn(async () => null),
  };
});
vi.mock("./db/systemConfigs.js", () => ({
  getSystemConfig: vi.fn(async () => null),
}));
vi.mock("./db/partnerSettlements.js", () => ({
  closeMonth: vi.fn(async () => ({ success: true })),
  confirmSettlement: vi.fn(async () => ({ success: true })),
  markPaid: vi.fn(async () => ({ success: true })),
}));
vi.mock("./db/rewardSettlement.js", () => ({
  closeMonthRewards: vi.fn(async () => ({ success: true })),
  confirmPartnerRewards: vi.fn(async () => ({ isIdempotent: true })),
  confirmMonthRewards: vi.fn(async () => ({ success: true })),
}));
vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn(() => ({
      doc: vi.fn(() => ({
        set: vi.fn(async () => {}),
        get: vi.fn(async () => ({ exists: false })),
        update: vi.fn(async () => {}),
        delete: vi.fn(async () => {}),
      })),
    })),
  },
}));

describe("M34d: Audit Log Coverage & MFA Enforcement", () => {
  const routersDir = path.resolve(__dirname, "routers");

  const customerActionWhitelist = new Set([
    "consultations.ts",
    "misc.ts",
    "sharePlan.ts",
    "consultationPortal.ts",
    "portalMessages.ts",
    "appointments.ts",
    "legal.ts",
    "partnerReviewRouter.ts",
    "partnerCampaignRouter.ts",
    "adminQuotes.ts",
    "attendance.ts",
    "crmActivitiesRouter.ts",
    "crmDispatcherRouter.ts",
    "inventoryScmRouter.ts",
    "leadTimeline.ts",
    // 감사는 저장소(server/db/homeLayoutStore.ts) 트랜잭션 안에서 기록 — HED2a
    "homeLayout.ts",
    // 감사는 ensureAuditOnce(결정적 키)로 멱등 기록 — DEL1
    "leadJunk.ts",
    // 감사는 정책 트랜잭션(server/db/settlementPolicy.ts) 안 tx.set 으로 원자적 기록 — S1A
    "settlementPolicyRouter.ts",
  ]);

  it("1. Verifies 5 key mutation procedures behaviorally invoke createAuditLog spy when executed", async () => {
    mockAuditLogs.length = 0;

    // (1) partnerSettlementRouter.close -> settlement.close
    const { partnerSettlementRouter } = await import("./routers/partnerSettlementRouter.js");
    const settlementCaller = partnerSettlementRouter.createCaller({
      user: { id: "p-1", openId: "p-1", role: "president", email: "pres@coway.test" },
    } as any);
    await settlementCaller.close({ yearMonth: "2026-09" });
    expect(mockAuditLogs.some((l) => l.action === "settlement.close")).toBe(true);

    // (2) llmOps.testConnection -> llm_ops.test_connection
    const { llmOpsRouter } = await import("./routers/llmOps.js");
    const llmCaller = llmOpsRouter.createCaller({
      user: { id: "dev-1", openId: "dev-1", role: "super_admin", email: "admin@coway.test" },
    } as any);
    await llmCaller.testConnection({ provider: "gemini" });
    expect(mockAuditLogs.some((l) => l.action === "llm_ops.test_connection")).toBe(true);
    await llmCaller.deleteApiKey({ provider: "openai" });
    expect(mockAuditLogs.some((l) => l.action === "llm_ops.delete_key")).toBe(true);
    expect(JSON.stringify(mockAuditLogs.filter((l) => l.action === "llm_ops.delete_key"))).not.toMatch(/sk-|AIza|apiKey/);

    // (3) llmOps.translateProductText -> llm.translate
    const llmPresCaller = llmOpsRouter.createCaller({
      user: { id: "p-1", openId: "p-1", role: "president", email: "pres@coway.test" },
    } as any);
    await llmPresCaller.translateProductText({ name: "아이콘 정수기", targetLangs: ["en"] });
    expect(mockAuditLogs.some((l) => l.action === "llm.translate")).toBe(true);

    // (4) pricingRules.specialCodes.delete -> special_code.delete
    const { pricingRulesRouter } = await import("./routers/pricingRules.js");
    const pricingCaller = pricingRulesRouter.createCaller({
      user: { id: "p-1", openId: "p-1", role: "president", email: "pres@coway.test" },
    } as any);
    await pricingCaller.specialCodes.delete({ code: "TEST_PROMO" });
    expect(mockAuditLogs.some((l) => l.action === "special_code.delete")).toBe(true);

    // (5) intake.updateSensitiveRetentionDays -> system_config.sensitive_retention_update
    const { intakeRouter } = await import("./routers/intake.js");
    const intakeCaller = intakeRouter.createCaller({
      user: { id: "dev-1", openId: "dev-1", role: "super_admin", email: "admin@coway.test" },
    } as any);
    await intakeCaller.updateSensitiveRetentionDays({ days: 45 });
    expect(mockAuditLogs.some((l) => l.action === "system_config.sensitive_retention_update")).toBe(true);

    // 최소 5개 감사로그 호출 검증
    expect(mockAuditLogs.length).toBeGreaterThanOrEqual(5);
  }, 60_000);

  it("2. Verifies all router files with mutations either implement createAuditLog or are on the customer action whitelist", () => {
    const files = fs.readdirSync(routersDir).filter((f) => f.endsWith(".ts"));
    const unAuditedRouters: string[] = [];

    for (const file of files) {
      const content = fs.readFileSync(path.join(routersDir, file), "utf-8");
      if (content.includes(".mutation(")) {
        const hasAudit = content.includes("createAuditLog");
        if (!hasAudit && !customerActionWhitelist.has(file)) {
          unAuditedRouters.push(file);
        }
      }
    }

    expect(unAuditedRouters).toEqual([]);
  });

  it("3. Verifies MFA_ENFORCE cannot be set to 'false' in production mode", () => {
    const prodEnvWithMfaDisabled: NodeJS.ProcessEnv = {
      NODE_ENV: "production",
      JWT_SECRET: "a-valid-jwt-secret-that-is-at-least-32-chars-long",
      FIREBASE_SERVICE_ACCOUNT_JSON: JSON.stringify({
        client_email: "test@example.com",
        private_key: "-----BEGIN PRIVATE KEY-----\nMIIE...\n-----END PRIVATE KEY-----\n",
      }),
      PARTNER_PORTAL_SECRET: "a-valid-partner-portal-secret-32-chars-min",
      UPSTASH_REDIS_REST_URL: "https://example-redis.upstash.io",
      UPSTASH_REDIS_REST_TOKEN: "token",
      SENSITIVE_ENVELOPE_KEY: Buffer.alloc(32, 1).toString("base64"),
      MFA_ENFORCE: "false",
    };

    expect(() => validateCoreEnv(prodEnvWithMfaDisabled)).toThrow(/MFA_ENFORCE/);
  });
});

import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import { validateCoreEnv } from "./_core/env.js";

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
  ]);

  it("1. Verifies partnerSettlementRouter, pricingRules, and intake have createAuditLog", () => {
    const targetFiles = [
      "partnerSettlementRouter.ts",
      "pricingRules.ts",
      "intake.ts",
    ];

    for (const file of targetFiles) {
      const content = fs.readFileSync(path.join(routersDir, file), "utf-8");
      expect(content).toContain("createAuditLog");
    }
  });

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

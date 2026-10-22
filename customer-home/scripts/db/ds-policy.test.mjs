import { describe, it, expect, vi } from "vitest";
import path from "node:path";
import { fileURLToPath } from "node:url";
import fs from "node:fs";
import { findDuplicateKeys, checkDsPolicy, validateDsPolicy } from "./ds-policy.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const baseDir = path.resolve(__dirname, "../..");

const SPEC_A_26 = [
  "consultationRequests", "activities(하위)", "messages(하위)", "estimates(하위)",
  "quotes(하위)", "intakePackets", "sensitiveEnvelopes", "appointments",
  "satisfactionSurveys", "storeReviews", "leadSurveys", "users",
  "auditLogs", "privacyRequests", "privacy_consents", "leadGuards",
  "settlements", "partnerSettlements", "rewardAdjustments", "rewardContractNos",
  "referralCodes", "referralUsages", "attributionDisputes", "settlement_disputes",
  "partnerBankAccounts", "partner_documents",
];

describe("DS policy guard (ds-policy.mjs)", () => {
  it("findDuplicateKeys detects top-level duplicate keys", () => {
    const raw = `{\n  "dup": {"grade": "A"},\n  "dup": {"grade": "B"}\n}`;
    expect(findDuplicateKeys(raw)).toEqual(["dup"]);
  });

  it("findDuplicateKeys detects nested duplicate keys", () => {
    const raw = `{\n  "item": {\n    "grade": "A",\n    "grade": "B"\n  }\n}`;
    expect(findDuplicateKeys(raw)).toEqual(["grade"]);
  });

  it("findDuplicateKeys ignores casing differences and quotes in values", () => {
    const raw = `{\n  "col": {"note": "has \\"quote\\" and : colon"},\n  "Col": {"note": "ok"}\n}`;
    expect(findDuplicateKeys(raw)).toEqual([]);
  });

  it("validateDsPolicy fails when a key is missing from expected", () => {
    const expPath = path.join(baseDir, "scripts/db/collections.expected.json");
    const exp = JSON.parse(fs.readFileSync(expPath, "utf8"));
    const allExpected = [...exp.proper, ...exp.simple];
    const policy = {};
    for (const k of allExpected.slice(1)) {
      policy[k] = { grade: "B", copy: "full", excludeFields: [], tsField: null, tsType: null, note: "n" };
    }
    const res = validateDsPolicy(policy, allExpected);
    expect(res.pass).toBe(false);
    expect(res.error).toMatch(/Missing key/);
  });

  it("validateDsPolicy fails when an unexpected key is added", () => {
    const expPath = path.join(baseDir, "scripts/db/collections.expected.json");
    const exp = JSON.parse(fs.readFileSync(expPath, "utf8"));
    const allExpected = [...exp.proper, ...exp.simple];
    const policy = {};
    for (const k of allExpected) {
      policy[k] = { grade: "B", copy: "full", excludeFields: [], tsField: null, tsType: null, note: "n" };
    }
    policy["unexpectedCol"] = { grade: "B", copy: "full", excludeFields: [], tsField: null, tsType: null, note: "n" };
    const res = validateDsPolicy(policy, allExpected);
    expect(res.pass).toBe(false);
    expect(res.error).toMatch(/Unexpected key/);
  });

  it("validateDsPolicy fails for invalid grade or copy", () => {
    const expPath = path.join(baseDir, "scripts/db/collections.expected.json");
    const exp = JSON.parse(fs.readFileSync(expPath, "utf8"));
    const allExpected = [...exp.proper, ...exp.simple];
    const policy = {};
    for (const k of allExpected) {
      policy[k] = { grade: "B", copy: "full", excludeFields: [], tsField: null, tsType: null, note: "n" };
    }
    policy[allExpected[0]].grade = "a";
    expect(validateDsPolicy(policy, allExpected).pass).toBe(false);
    policy[allExpected[0]].grade = "B";
    policy[allExpected[0]].copy = "invalid";
    expect(validateDsPolicy(policy, allExpected).pass).toBe(false);
  });

  it("validateDsPolicy enforces tsField null implies tsType null", () => {
    const expPath = path.join(baseDir, "scripts/db/collections.expected.json");
    const exp = JSON.parse(fs.readFileSync(expPath, "utf8"));
    const allExpected = [...exp.proper, ...exp.simple];
    const policy = {};
    for (const k of allExpected) {
      policy[k] = { grade: "B", copy: "full", excludeFields: [], tsField: null, tsType: "timestamp", note: "n" };
    }
    expect(validateDsPolicy(policy, allExpected).pass).toBe(false);
  });

  it("actual repo ds-policy.json passes checkDsPolicy and meets SPEC requirements", () => {
    const res = checkDsPolicy(baseDir);
    expect(res.pass, res.error).toBe(true);

    const polPath = path.join(baseDir, "scripts/db/ds-policy.json");
    const policy = JSON.parse(fs.readFileSync(polPath, "utf8"));

    for (const k of SPEC_A_26) {
      expect(policy[k], `SPEC §10 collection ${k} must exist`).toBeDefined();
      expect(policy[k].grade, `SPEC §10 collection ${k} must be grade A`).toBe("A");
    }

    expect(policy["authSecrets"]?.copy).toBe("exclude");
    expect(policy["dsInbox"]?.copy).toBe("exclude");
    expect(policy["sessions(하위)"]?.copy).toBe("exclude");
    expect(policy["users"]?.excludeFields).toContain("mfa");
  });

  it("checkDsPolicy fails if authSecrets copy is full", () => {
    const polPath = path.join(baseDir, "scripts/db/ds-policy.json");
    const policy = JSON.parse(fs.readFileSync(polPath, "utf8"));
    policy["authSecrets"].copy = "full";

    const origFunc = fs.readFileSync;
    vi.spyOn(fs, "readFileSync").mockImplementation((p, ...args) => {
      if (String(p).includes("ds-policy.json")) return JSON.stringify(policy);
      return origFunc(p, ...args);
    });
    try {
      const res = checkDsPolicy(baseDir);
      expect(res.pass).toBe(false);
      expect(res.error).toContain('collection "authSecrets" must have copy: "exclude"');
    } finally {
      vi.restoreAllMocks();
    }
  });

  it("checkDsPolicy fails if dsInbox copy is full", () => {
    const polPath = path.join(baseDir, "scripts/db/ds-policy.json");
    const policy = JSON.parse(fs.readFileSync(polPath, "utf8"));
    policy["dsInbox"].copy = "full";

    const origFunc = fs.readFileSync;
    vi.spyOn(fs, "readFileSync").mockImplementation((p, ...args) => {
      if (String(p).includes("ds-policy.json")) return JSON.stringify(policy);
      return origFunc(p, ...args);
    });
    try {
      const res = checkDsPolicy(baseDir);
      expect(res.pass).toBe(false);
      expect(res.error).toContain('collection "dsInbox" must have copy: "exclude"');
    } finally {
      vi.restoreAllMocks();
    }
  });
});

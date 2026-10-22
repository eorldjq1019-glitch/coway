import fs from "node:fs";
import path from "node:path";

const SPEC_A_26 = [
  "consultationRequests", "activities(하위)", "messages(하위)", "estimates(하위)",
  "quotes(하위)", "intakePackets", "sensitiveEnvelopes", "appointments",
  "satisfactionSurveys", "storeReviews", "leadSurveys", "users",
  "auditLogs", "privacyRequests", "privacy_consents", "leadGuards",
  "settlements", "partnerSettlements", "rewardAdjustments", "rewardContractNos",
  "referralCodes", "referralUsages", "attributionDisputes", "settlement_disputes",
  "partnerBankAccounts", "partner_documents",
];

export function findDuplicateKeys(text) {
  const duplicates = [];
  const stack = [];
  let i = 0;
  const len = text.length;

  while (i < len) {
    const ch = text[i];
    if (ch === " " || ch === "\t" || ch === "\r" || ch === "\n") {
      i++;
      continue;
    }
    if (ch === "{") {
      stack.push({ type: "object", keys: new Set() });
      i++;
    } else if (ch === "}") {
      stack.pop();
      i++;
    } else if (ch === "[") {
      stack.push({ type: "array" });
      i++;
    } else if (ch === "]") {
      stack.pop();
      i++;
    } else if (ch === '"') {
      let strVal = "";
      i++;
      while (i < len) {
        if (text[i] === "\\") {
          strVal += text[i] + (text[i + 1] ?? "");
          i += 2;
        } else if (text[i] === '"') {
          i++;
          break;
        } else {
          strVal += text[i];
          i++;
        }
      }
      let j = i;
      while (j < len && (text[j] === " " || text[j] === "\t" || text[j] === "\r" || text[j] === "\n")) {
        j++;
      }
      if (text[j] === ":") {
        const top = stack[stack.length - 1];
        if (top && top.type === "object") {
          if (top.keys.has(strVal)) {
            duplicates.push(strVal);
          } else {
            top.keys.add(strVal);
          }
        }
      }
    } else {
      i++;
    }
  }

  return duplicates;
}

export function validateDsPolicy(policy, allExpected) {
  const expectedSet = new Set(allExpected);
  const policyKeys = Object.keys(policy);

  for (const expKey of allExpected) {
    if (!(expKey in policy)) {
      return { pass: false, error: `Missing key in ds-policy.json: "${expKey}"` };
    }
  }

  for (const polKey of policyKeys) {
    if (!expectedSet.has(polKey)) {
      return { pass: false, error: `Unexpected key in ds-policy.json: "${polKey}"` };
    }
  }

  const validGrades = new Set(["A", "B", "C"]);
  const validCopies = new Set(["full", "exclude"]);
  const validTsTypes = new Set(["timestamp", "iso", "epochMs", null]);

  for (const [k, v] of Object.entries(policy)) {
    if (!v || typeof v !== "object") {
      return { pass: false, error: `Entry "${k}" must be an object` };
    }
    if (!validGrades.has(v.grade)) {
      return { pass: false, error: `Entry "${k}" invalid grade: "${v.grade}"` };
    }
    if (!validCopies.has(v.copy)) {
      return { pass: false, error: `Entry "${k}" invalid copy: "${v.copy}"` };
    }
    if (!Array.isArray(v.excludeFields)) {
      return { pass: false, error: `Entry "${k}" excludeFields must be an array` };
    }
    if (v.tsField !== null && typeof v.tsField !== "string") {
      return { pass: false, error: `Entry "${k}" tsField must be string or null` };
    }
    if (!validTsTypes.has(v.tsType)) {
      return { pass: false, error: `Entry "${k}" invalid tsType: "${v.tsType}"` };
    }
    if (v.tsField === null && v.tsType !== null) {
      return { pass: false, error: `Entry "${k}" tsType must be null when tsField is null` };
    }
    if (typeof v.note !== "string" || v.note.trim() === "") {
      return { pass: false, error: `Entry "${k}" note must be a non-empty string` };
    }
  }

  return { pass: true };
}

export function checkDsPolicy(baseDir) {
  const policyPath = path.join(baseDir, "scripts/db/ds-policy.json");
  const expPath = path.join(baseDir, "scripts/db/collections.expected.json");

  if (!fs.existsSync(policyPath)) {
    return { pass: false, error: `ds-policy.json not found at ${policyPath}` };
  }
  if (!fs.existsSync(expPath)) {
    return { pass: false, error: `collections.expected.json not found at ${expPath}` };
  }

  const rawText = fs.readFileSync(policyPath, "utf8");
  const dups = findDuplicateKeys(rawText);
  if (dups.length > 0) {
    return { pass: false, error: `Duplicate keys found in ds-policy.json: ${dups.join(", ")}` };
  }

  let policy, exp;
  try {
    policy = JSON.parse(rawText);
    exp = JSON.parse(fs.readFileSync(expPath, "utf8"));
  } catch (e) {
    return { pass: false, error: `JSON parse error: ${e.message}` };
  }

  const allExpected = [...exp.proper, ...exp.simple];
  const valResult = validateDsPolicy(policy, allExpected);
  if (!valResult.pass) return valResult;

  for (const aKey of SPEC_A_26) {
    if (policy[aKey]?.grade !== "A") {
      return { pass: false, error: `SPEC §10 collection "${aKey}" must be grade A` };
    }
  }

  if (policy["authSecrets"]?.copy !== "exclude") {
    return { pass: false, error: 'SPEC §11 collection "authSecrets" must have copy: "exclude"' };
  }

  if (policy["dsInbox"]?.copy !== "exclude") {
    return { pass: false, error: 'SPEC §8 collection "dsInbox" must have copy: "exclude"' };
  }

  if (policy["sessions(하위)"]?.copy !== "exclude") {
    return { pass: false, error: 'SPEC §11 collection "sessions(하위)" must have copy: "exclude"' };
  }

  if (!policy["users"]?.excludeFields?.includes("mfa")) {
    return { pass: false, error: 'SPEC §11 collection "users" must include "mfa" in excludeFields' };
  }

  return { pass: true };
}

export function getDsPolicy(baseDir = process.cwd()) {
  const p = path.resolve(baseDir, "scripts/db/ds-policy.json");
  if (fs.existsSync(p)) return JSON.parse(fs.readFileSync(p, "utf8"));
  return JSON.parse(fs.readFileSync(new URL("./ds-policy.json", import.meta.url), "utf8"));
}

import assert from "node:assert";
import path from "node:path";
import { fileURLToPath } from "node:url";

export async function assertDoc(adminDb, { collection, id, field, expected }) {
  if (!adminDb) throw new Error("[assert] adminDb is required");
  const snap = await adminDb.collection(collection).doc(id).get();

  if (expected === "__absent__") {
    const pass = !snap.exists;
    return { pass, actual: snap.exists ? "__present__" : "__absent__", expected };
  }

  if (!snap.exists) {
    return { pass: false, actual: "__absent__", expected };
  }

  const data = snap.data() || {};
  const rawActual = field.split(".").reduce((acc, part) => (acc ? acc[part] : undefined), data);
  const actual = rawActual === undefined ? null : rawActual;

  if (expected && typeof expected === "object" && typeof expected.__encryptedNot === "string") {
    const pass = typeof actual === "string" && actual.startsWith("enc:v1:") && !actual.includes(expected.__encryptedNot);
    return { pass, actual, expected };
  }

  const pass = JSON.stringify(actual) === JSON.stringify(expected);
  return { pass, actual, expected };
}

export function judge(facts, expected, groups = []) {
  const groupList = (Array.isArray(groups) ? groups : String(groups).split(",")).map((g) => g.trim());
  const isRoutesOnly = groupList.length === 1 && groupList[0] === "routes-all";
  const errors = [];

  const routesTotal = expected?.routesTotal ?? 31;
  const factRoutesTotal = facts?.summary?.routes?.total ?? 0;
  const factRoutesFail = facts?.summary?.routes?.fail ?? 0;

  if (factRoutesTotal !== routesTotal) {
    errors.push(`routes total mismatch: expected ${routesTotal}, got ${factRoutesTotal}`);
  }
  if (factRoutesFail > 0) {
    errors.push(`routes fail count > 0 (${factRoutesFail})`);
  }
  for (const [rPath, rInfo] of Object.entries(facts?.routes || {})) {
    if (!rInfo?.pass) {
      errors.push(`route ${rPath} failed`);
    }
  }

  if (!isRoutesOnly) {
    const expectedIds = new Set();
    for (const g of groupList) {
      if (g === "routes-all") continue;
      const list = expected?.groups?.[g] || [];
      for (const id of list) expectedIds.add(id);
    }
    const actualKeys = Object.keys(facts?.scenarios || {});
    const actualSet = new Set(actualKeys);

    for (const id of expectedIds) {
      if (!actualSet.has(id)) errors.push(`missing scenario: ${id}`);
    }
    for (const id of actualSet) {
      if (!expectedIds.has(id)) errors.push(`extra scenario: ${id}`);
    }

    const allowedSkips = new Set(expected?.allowedSkips || []);
    const uiRequired = new Set([
      ...(expected?.uiRequired || []),
      ...(expected?.uiRequiredDestructive || []),
    ]);

    for (const [sId, sData] of Object.entries(facts?.scenarios || {})) {
      if (uiRequired.has(sId) && sData?.mode !== "ui") {
        errors.push(`scenario ${sId} is uiRequired but has mode: ${sData?.mode || "none"}`);
      }
      const isSkipped = Boolean(sData?.skipped || sData?.ui?.skipped);
      if (isSkipped) {
        if (!allowedSkips.has(sId)) {
          errors.push(`scenario ${sId} skipped but not in allowedSkips`);
        }
      } else if (!sData?.pass) {
        errors.push(`scenario ${sId} failed`);
      }
    }

    const scenFail = facts?.summary?.scenarios?.fail ?? 0;
    if (scenFail > 0) {
      errors.push(`scenarios fail count > 0 (${scenFail})`);
    }
  }

  return { pass: errors.length === 0, errors };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  if (process.argv.includes("--selftest")) {
    const mockExpected = {
      routesTotal: 31,
      groups: { "test-group": ["test.one", "test.two"] },
      allowedSkips: [],
      uiRequired: ["test.one"],
    };

    // 1. 빈 결과 → FAIL
    const emptyFacts = {
      routes: {},
      summary: { routes: { total: 31, fail: 0 }, scenarios: { total: 0, pass: 0, fail: 0 } },
      scenarios: {},
    };
    const j1 = judge(emptyFacts, mockExpected, ["test-group"]);
    assert(!j1.pass, "빈 결과 must FAIL");

    // 2. skipped 1 → FAIL
    const skipFacts = {
      routes: {},
      summary: { routes: { total: 31, fail: 0 }, scenarios: { total: 2, pass: 1, fail: 0 } },
      scenarios: {
        "test.one": { pass: true, mode: "ui" },
        "test.two": { pass: false, skipped: true, mode: "api" },
      },
    };
    const j2 = judge(skipFacts, mockExpected, ["test-group"]);
    assert(!j2.pass, "skipped 1 must FAIL");

    // 3. 집합 초과 → FAIL
    const extraFacts = {
      routes: {},
      summary: { routes: { total: 31, fail: 0 }, scenarios: { total: 3, pass: 3, fail: 0 } },
      scenarios: {
        "test.one": { pass: true, mode: "ui" },
        "test.two": { pass: true, mode: "api" },
        "test.extra": { pass: true, mode: "api" },
      },
    };
    const j3 = judge(extraFacts, mockExpected, ["test-group"]);
    assert(!j3.pass, "집합 초과 must FAIL");

    // 4. uiRequired id 가 api 모드 → FAIL
    const apiModeFacts = {
      routes: {},
      summary: { routes: { total: 31, fail: 0 }, scenarios: { total: 2, pass: 2, fail: 0 } },
      scenarios: {
        "test.one": { pass: true, mode: "api" },
        "test.two": { pass: true, mode: "api" },
      },
    };
    const j4 = judge(apiModeFacts, mockExpected, ["test-group"]);
    assert(!j4.pass, "uiRequired id 가 api 모드 must FAIL");

    // 5. uiRequiredDestructive id 가 api 모드 → FAIL
    const mockExpectedDestructive = {
      routesTotal: 31,
      groups: { "test-group": ["test.one", "test.two"] },
      allowedSkips: [],
      uiRequired: [],
      uiRequiredDestructive: ["test.two"],
    };
    const j5 = judge(apiModeFacts, mockExpectedDestructive, ["test-group"]);
    assert(!j5.pass, "uiRequiredDestructive id 가 api 모드 must FAIL");

    console.log("✅ [assert] selftest passed: 5 judge assertions passed");
    console.log("  - Case 1 (빈 결과 → FAIL): PASS");
    console.log("  - Case 2 (skipped 1 → FAIL): PASS");
    console.log("  - Case 3 (집합 초과 → FAIL): PASS");
    console.log("  - Case 4 (uiRequired id 가 api 모드 → FAIL): PASS");
    console.log("  - Case 5 (uiRequiredDestructive id 가 api 모드 → FAIL): PASS");
    process.exit(0);
  }
}

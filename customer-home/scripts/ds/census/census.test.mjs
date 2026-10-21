import { describe, it, expect, vi } from "vitest";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getPlan } from "./plan.mjs";
import { runCensus } from "./run.mjs";
import { readWriteCounts } from "./metrics.mjs";
import { calculateCosts } from "./cost.mjs";
import { executeCensusCli } from "../census.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const baseDir = path.resolve(__dirname, "../../..");

function createSafeDb(options = {}) {
  const failWrite = () => { throw new Error("Write method forbidden on census DB"); };
  return {
    collection: (name) => ({
      count: () => ({
        get: async () => {
          if (options.failCollection === name) throw new Error(`Fetch fail: ${name}`);
          return { data: () => ({ count: 100 }) };
        },
      }),
      where: () => ({
        count: () => ({
          get: async () => {
            if (options.indexError) {
              const e = new Error("requires an index");
              e.code = 9;
              throw e;
            }
            return { data: () => ({ count: 10 }) };
          },
        }),
      }),
      set: failWrite, add: failWrite, update: failWrite, delete: failWrite,
    }),
    collectionGroup: (name) => ({
      count: () => ({ get: async () => ({ data: () => ({ count: 50 }) }) }),
      where: () => ({ count: () => ({ get: async () => ({ data: () => ({ count: 5 }) }) }) }),
      set: failWrite, add: failWrite, update: failWrite, delete: failWrite,
    }),
    batch: failWrite, runTransaction: failWrite,
  };
}

describe("Census suite (census.test.mjs)", () => {
  it("--dry creates plan matching ds-policy keys with zero db calls", () => {
    const plan = getPlan({ baseDir });
    expect(plan.length).toBeGreaterThan(50);
    const subCol = plan.find((p) => p.isGroup);
    expect(subCol).toBeDefined();
    expect(subCol?.collectionName).not.toContain("(하위)");
  });

  it("runCensus only reads, sets changedDocs7d, handles null tsField and errors", async () => {
    const db = createSafeDb({ failCollection: "failCol" });
    const plan = [
      { key: "users", collectionName: "users", isGroup: false, grade: "A", tsField: "updatedAt", tsType: "timestamp" },
      { key: "activities(하위)", collectionName: "activities", isGroup: true, grade: "A", tsField: null, tsType: null },
      { key: "failCol", collectionName: "failCol", isGroup: false, grade: "B", tsField: null, tsType: null },
    ];
    const results = await runCensus({ db, plan });
    expect(results).toHaveLength(3);
    expect(results[0].changedDocs7d).toBe(10);
    expect(results[1].changedDocs7d).toBeNull();
    expect(results[2].error).toMatch(/Fetch fail/);
    expect(JSON.stringify(results)).not.toContain("writes7d");
  });

  it("runCensus records error: index on index-required errors", async () => {
    const db = createSafeDb({ indexError: true });
    const plan = [{ key: "users", collectionName: "users", isGroup: false, grade: "A", tsField: "updatedAt", tsType: "timestamp" }];
    const results = await runCensus({ db, plan });
    expect(results[0].changedDocs7d).toBeNull();
    expect(results[0].error).toBe("index");
  });

  it("executeCensusCli enforces DS_CENSUS_OWNER_ACK date on --run", async () => {
    let err;
    try {
      await executeCensusCli({ argv: ["--run"], env: { DS_CENSUS_OWNER_ACK: "20200101" }, baseDir });
    } catch (e) {
      err = e;
    }
    expect(err?.exitCode).toBe(2);
  });

  it("metrics.mjs aggregates writes, handles pagination, errors, only calls GET", async () => {
    const calls = [];
    const authClient = {
      request: vi.fn().mockImplementation(async (opts) => {
        calls.push(opts.method);
        if (opts.params?.pageToken === "p2") {
          return { data: { timeSeries: [{ points: [{ value: { int64Value: "30" } }] }] } };
        }
        return {
          data: {
            timeSeries: [{ points: [{ value: { int64Value: "70" } }] }],
            nextPageToken: "p2",
          },
        };
      }),
    };
    const res = await readWriteCounts({ authClient, days: 7, projectId: "coway-2026" });
    expect(calls.every((m) => m === "GET")).toBe(true);
    expect(res.totalWrites).toBe(100);

    const failClient = { request: vi.fn().mockRejectedValue(new Error("API disabled")) };
    const errRes = await readWriteCounts({ authClient: failClient, days: 7, projectId: "coway-2026" });
    expect(errRes.totalWrites).toBeNull();
    expect(errRes.error).toMatch(/API disabled/);
  });

  it("cost.mjs marks cost as '단가 미확인' when rates are null and outputs op table", () => {
    const plan = [{ key: "users", grade: "A" }, { key: "logs", grade: "C" }];
    const censusResults = [
      { key: "users", grade: "A", totalDocs: 100, changedDocs7d: 14 },
      { key: "logs", grade: "C", totalDocs: 500, changedDocs7d: 70 },
    ];
    const cost = calculateCosts({ plan, censusResults, rates: { confirmed: false, firestore: { readPer100k: null } } });
    expect(cost.costSummary).toBe("단가 미확인");
    expect(cost.operations.forwardMonthly).toBeGreaterThan(0);
    expect(cost.unknownRows).toBe(0);
  });
});

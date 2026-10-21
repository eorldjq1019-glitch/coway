import { describe, it, expect } from "vitest";
import { assertLaneEnv, LANE_ENV_KEYS, LaneEnvError } from "./env.mjs";
import { CLIENT_ENV_KEYS } from "./client.mjs";

describe("ds.lane.env", () => {
  const validBase = {
    FIREBASE_PROJECT_ID: "coway-2026",
    FIRESTORE_EMULATOR_HOST: "127.0.0.1:8999",
    SUPABASE_DB_URL: "postgresql://postgres:p@127.0.0.1:5432/ds_lane",
    FIREBASE_SERVICE_ACCOUNT_JSON: "",
    GOOGLE_APPLICATION_CREDENTIALS: "",
    DS_LANE_FS_PROXY: "127.0.0.1:9001",
    DS_LANE_FS_DIRECT: "127.0.0.1:8999",
    DS_LANE_PG_PROXY_URL: "postgresql://postgres:p@127.0.0.1:9002/ds_lane",
    DS_LANE_PG_DIRECT_URL: "postgresql://postgres:p@127.0.0.1:5432/ds_lane",
    DS_LANE_CTL: "http://127.0.0.1:9003",
    DS_LANE_TOKEN: "tok_test_123",
    DS_LANE_CUSTOMER_BASE: "http://127.0.0.1:9004",
    DS_LANE_PARTNERS_BASE: "http://127.0.0.1:9005",
    DS_LANE_HEALTH_TOKEN: "htok_test_123",
  };

  it("passes with valid local environment", () => {
    expect(() => assertLaneEnv(validBase, { throwOnError: true })).not.toThrow();
  });

  it("rejects non-local host", () => {
    const cases = [
      { ...validBase, FIRESTORE_EMULATOR_HOST: "192.168.1.10:8080" },
      { ...validBase, DS_LANE_FS_PROXY: "10.0.0.1:9000" },
      { ...validBase, DS_LANE_CUSTOMER_BASE: "http://example.com:3000" },
    ];
    for (const env of cases) {
      expect(() => assertLaneEnv(env, { throwOnError: true })).toThrow(LaneEnvError);
    }
  });

  it("rejects production URLs (supabase.co, pooler, googleapis.com)", () => {
    const cases = [
      { ...validBase, SUPABASE_DB_URL: "postgresql://user:pass@db.xxx.supabase.co:5432/postgres" },
      { ...validBase, SUPABASE_DB_URL: "postgresql://user:pass@aws-0-ap-northeast-2.pooler.supabase.com:6543/postgres" },
      { ...validBase, FIRESTORE_EMULATOR_HOST: "firestore.googleapis.com:443" },
      { ...validBase, DS_LANE_CTL: "https://my-app.googleapis.com" },
    ];
    for (const env of cases) {
      expect(() => assertLaneEnv(env, { throwOnError: true })).toThrow(LaneEnvError);
    }
  });

  it("rejects FIREBASE_SERVICE_ACCOUNT_JSON when present and non-empty", () => {
    const env = { ...validBase, FIREBASE_SERVICE_ACCOUNT_JSON: '{"type":"service_account"}' };
    expect(() => assertLaneEnv(env, { throwOnError: true })).toThrow(LaneEnvError);
  });

  it("rejects invalid project IDs (spaces, casing, staging suffix)", () => {
    const invalidIds = [
      "coway-2026 ",
      " coway-2026",
      "COWAY-2026",
      "coway-2026-staging",
      "coway-2026-prod",
      "other-project",
      "",
      undefined,
    ];
    for (const id of invalidIds) {
      const env = { ...validBase, FIREBASE_PROJECT_ID: id };
      expect(() => assertLaneEnv(env, { throwOnError: true })).toThrow(LaneEnvError);
    }
  });

  it("matches LANE_ENV_KEYS with client keys", () => {
    const expectedKeys = [
      "DS_LANE_FS_PROXY",
      "DS_LANE_FS_DIRECT",
      "DS_LANE_PG_PROXY_URL",
      "DS_LANE_PG_DIRECT_URL",
      "DS_LANE_CTL",
      "DS_LANE_TOKEN",
      "DS_LANE_CUSTOMER_BASE",
      "DS_LANE_PARTNERS_BASE",
      "DS_LANE_HEALTH_TOKEN",
    ];
    expect(LANE_ENV_KEYS.slice().sort()).toEqual(expectedKeys.sort());

    const expectedClientKeys = [
      "fsProxy",
      "fsDirect",
      "pgProxyUrl",
      "pgDirectUrl",
      "ctl",
      "token",
      "customerBase",
      "partnersBase",
      "healthToken",
    ];
    expect(CLIENT_ENV_KEYS.slice().sort()).toEqual(expectedClientKeys.sort());
    expect(LANE_ENV_KEYS.length).toBe(CLIENT_ENV_KEYS.length);
  });
});

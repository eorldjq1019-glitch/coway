import { describe, it, expect, vi } from "vitest";
import { executeLane } from "./run.mjs";
import { buildEmulatorConfig, createEmulatorConfig } from "./emulator.mjs";

describe("ds.lane.emulator config", () => {
  it("builds pure emulator config with specified ports and ui disabled", () => {
    const config = buildEmulatorConfig({
      firestorePort: 51001,
      websocketPort: 51002,
      hubPort: 51003,
      loggingPort: 51004,
    });
    expect(config.emulators.firestore.host).toBe("127.0.0.1");
    expect(config.emulators.firestore.port).toBe(51001);
    expect(config.emulators.firestore.websocketPort).toBe(51002);
    expect(config.emulators.hub.host).toBe("127.0.0.1");
    expect(config.emulators.hub.port).toBe(51003);
    expect(config.emulators.logging.port).toBe(51004);
    expect(config.emulators.ui.enabled).toBe(false);
  });

  it("generates config where 4400, 4500, 9150, 8080 are absent and all four ports are distinct", async () => {
    const config = await createEmulatorConfig();
    const ports = [
      config.emulators.firestore.port,
      config.emulators.firestore.websocketPort,
      config.emulators.hub.port,
      config.emulators.logging.port,
    ];
    const reserved = [4400, 4500, 9150, 8080];
    for (const p of ports) {
      expect(reserved).not.toContain(p);
    }
    expect(new Set(ports).size).toBe(4);
    expect(config.emulators.hub.host).toBe("127.0.0.1");
    expect(config.emulators.firestore.host).toBe("127.0.0.1");
    expect(config.emulators.ui.enabled).toBe(false);
  });
});

describe("ds.lane.run", () => {
  const cleanEnv = {
    FIREBASE_PROJECT_ID: "coway-2026",
    FIREBASE_SERVICE_ACCOUNT_JSON: "",
  };

  it("fails with exit 1 and logs '빈 레인' when 0 test files found", async () => {
    const logs = [];
    const res = await executeLane({
      env: cleanEnv,
      findTestFiles: () => [],
      log: (msg) => logs.push(msg),
    });
    expect(res.exitCode).toBe(1);
    expect(logs.some((l) => String(l).includes("빈 레인"))).toBe(true);
  });

  it("fails with exit 1 when -t filter matches 0 tests", async () => {
    const logs = [];
    const res = await executeLane({
      env: cleanEnv,
      filter: "nonExistentTest",
      findTestFiles: () => ["smoke.lane.mjs"],
      startEmulator: async () => ({ stop: () => {}, host: "127.0.0.1:8999" }),
      startPg: async () => ({ stop: () => {}, directUrl: "postgresql://127.0.0.1:5432/ds_lane" }),
      startProxies: async () => ({
        fsProxy: { port: 9001, close: () => {} },
        pgProxy: { port: 9002, close: () => {} },
      }),
      startCtl: async () => ({ close: () => {}, url: "http://127.0.0.1:9003" }),
      startApps: async () => ({ customerBase: "http://127.0.0.1:3000", partnersBase: "http://127.0.0.1:3001", stop: () => {} }),
      spawnVitest: async () => ({ exitCode: 1, matchedTests: 0 }),
      log: (msg) => logs.push(msg),
    });
    expect(res.exitCode).toBe(1);
  });

  it("cleans up all started services if a service crashes during startup", async () => {
    const cleanedUp = [];
    const res = await executeLane({
      env: cleanEnv,
      findTestFiles: () => ["smoke.lane.mjs"],
      startEmulator: async () => ({ stop: () => cleanedUp.push("emulator"), host: "127.0.0.1:8999" }),
      startPg: async () => { throw new Error("PG startup simulated failure"); },
      log: () => {},
    });
    expect(res.exitCode).not.toBe(0);
    expect(cleanedUp).toContain("emulator");
  });

  it("propagates vitest exit code directly as lane exit code", async () => {
    const res = await executeLane({
      env: cleanEnv,
      findTestFiles: () => ["smoke.lane.mjs"],
      startEmulator: async () => ({ stop: () => {}, host: "127.0.0.1:8999" }),
      startPg: async () => ({ stop: () => {}, directUrl: "postgresql://127.0.0.1:5432/ds_lane" }),
      startProxies: async () => ({
        fsProxy: { port: 9001, close: () => {} },
        pgProxy: { port: 9002, close: () => {} },
      }),
      startCtl: async () => ({ close: () => {}, url: "http://127.0.0.1:9003" }),
      startApps: async () => ({ customerBase: "http://127.0.0.1:3000", partnersBase: "http://127.0.0.1:3001", stop: () => {} }),
      spawnVitest: async () => ({ exitCode: 42, matchedTests: 1 }),
      log: () => {},
    });
    expect(res.exitCode).toBe(42);
  });
});

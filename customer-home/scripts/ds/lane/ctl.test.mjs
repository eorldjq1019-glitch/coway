import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { createControlServer } from "./ctl.mjs";
import { setFault, laneEnv, CLIENT_ENV_KEYS } from "./client.mjs";

describe("ds.lane.ctl", () => {
  let ctlServer;
  let mockFsProxy;
  let mockPgProxy;
  const token = "secret-token-12345";

  beforeAll(async () => {
    mockFsProxy = {
      mode: "pass",
      getMode: () => mockFsProxy.mode,
      setMode: (m) => { mockFsProxy.mode = m; },
    };
    mockPgProxy = {
      mode: "pass",
      getMode: () => mockPgProxy.mode,
      setMode: (m) => { mockPgProxy.mode = m; },
    };

    ctlServer = await createControlServer({
      fsProxy: mockFsProxy,
      pgProxy: mockPgProxy,
      token,
    });
  });

  afterAll(async () => {
    await ctlServer.close();
  });

  it("binds strictly to 127.0.0.1", () => {
    expect(ctlServer.url.startsWith("http://127.0.0.1:")).toBe(true);
  });

  it("rejects missing or wrong x-lane-token with 401", async () => {
    const noTok = await fetch(`${ctlServer.url}/fault`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ target: "fs", mode: "hang" }),
    });
    expect(noTok.status).toBe(401);

    const wrongTok = await fetch(`${ctlServer.url}/fault`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-lane-token": "wrong-token" },
      body: JSON.stringify({ target: "fs", mode: "hang" }),
    });
    expect(wrongTok.status).toBe(401);
  });

  it("rejects unknown target with 400", async () => {
    const res = await fetch(`${ctlServer.url}/fault`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-lane-token": token },
      body: JSON.stringify({ target: "redis", mode: "hang" }),
    });
    expect(res.status).toBe(400);
  });

  it("rejects invalid delay boundaries with 400 and preserves previous mode", async () => {
    const invalidModes = ["delay:-1", "delay:NaN", "delay:abc", "delay:60001", "delay:0005"];
    for (const bad of invalidModes) {
      const res = await fetch(`${ctlServer.url}/fault`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-lane-token": token },
        body: JSON.stringify({ target: "fs", mode: bad }),
      });
      expect(res.status).toBe(400);
      expect(mockFsProxy.getMode()).toBe("pass");
    }
  });

  it("sets and gets mode roundtrip", async () => {
    const setRes = await fetch(`${ctlServer.url}/fault`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-lane-token": token },
      body: JSON.stringify({ target: "fs", mode: "hang" }),
    });
    expect(setRes.status).toBe(200);
    expect(mockFsProxy.getMode()).toBe("hang");

    const getRes = await fetch(`${ctlServer.url}/status`, {
      headers: { "x-lane-token": token },
    });
    expect(getRes.status).toBe(200);
    const status = await getRes.json();
    expect(status).toEqual({ fs: "hang", pg: "pass" });

    mockFsProxy.setMode("pass");
  });

  it("client.mjs setFault works with laneEnv()", async () => {
    const origEnv = { ...process.env };
    process.env.DS_LANE_FS_PROXY = "127.0.0.1:9001";
    process.env.DS_LANE_FS_DIRECT = "127.0.0.1:8999";
    process.env.DS_LANE_PG_PROXY_URL = "postgresql://postgres:p@127.0.0.1:9002/ds_lane";
    process.env.DS_LANE_PG_DIRECT_URL = "postgresql://postgres:p@127.0.0.1:5432/ds_lane";
    process.env.DS_LANE_CTL = ctlServer.url;
    process.env.DS_LANE_TOKEN = token;
    process.env.DS_LANE_CUSTOMER_BASE = "http://127.0.0.1:9004";
    process.env.DS_LANE_PARTNERS_BASE = "http://127.0.0.1:9005";
    process.env.DS_LANE_HEALTH_TOKEN = "htok_123";

    try {
      const env = laneEnv();
      expect(Object.keys(env).sort()).toEqual(CLIENT_ENV_KEYS.slice().sort());

      const res = await setFault("pg", "reset");
      expect(res.ok).toBe(true);
      expect(mockPgProxy.getMode()).toBe("reset");

      await setFault("pg", "pass");
      expect(mockPgProxy.getMode()).toBe("pass");
    } finally {
      process.env = origEnv;
    }
  });
});

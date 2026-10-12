import { describe, expect, it, vi, beforeEach } from "vitest";

const mockGet = vi.fn();

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: (name: string) => ({
      _colName: name,
      doc: (id: string) => ({
        _isDoc: true,
        _colName: name,
        id,
        get: async () => mockGet(name, id),
      }),
    }),
  },
}));

vi.mock("./_core/errorMonitoring.js", () => ({
  captureServerError: vi.fn(),
}));

import { getAutoAssignConfig } from "./db/autoAssign.js";

describe("getAutoAssignConfig tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("(a) systemConfigurations 에 {valueJson:{enabled:false,onlyOnDuty:false}} → enabled false·onlyOnDuty false", async () => {
    mockGet.mockImplementation(async (col: string, id: string) => {
      if (col === "systemConfigurations" && id === "autoAssign") {
        return { exists: true, data: () => ({ valueJson: { enabled: false, onlyOnDuty: false } }) };
      }
      return { exists: false };
    });

    const cfg = await getAutoAssignConfig();
    expect(cfg.enabled).toBe(false);
    expect(cfg.onlyOnDuty).toBe(false);
    expect(cfg.mode).toBe("roundRobin");
  });

  it("(b) systemConfigurations 없음·systemConfigs 에 {enabled:false} → enabled false", async () => {
    mockGet.mockImplementation(async (col: string, id: string) => {
      if (col === "systemConfigurations" && id === "autoAssign") {
        return { exists: false };
      }
      if (col === "systemConfigs" && id === "autoAssign") {
        return { exists: true, data: () => ({ enabled: false, mode: "leastAssigned", onlyOnDuty: false }) };
      }
      return { exists: false };
    });

    const cfg = await getAutoAssignConfig();
    expect(cfg.enabled).toBe(false);
    expect(cfg.mode).toBe("leastAssigned");
    expect(cfg.onlyOnDuty).toBe(false);
  });

  it("(c) 둘 다 없음 → enabled true·onlyOnDuty true", async () => {
    mockGet.mockResolvedValue({ exists: false });

    const cfg = await getAutoAssignConfig();
    expect(cfg.enabled).toBe(true);
    expect(cfg.onlyOnDuty).toBe(true);
    expect(cfg.mode).toBe("roundRobin");
  });

  it('(d) systemConfigurations valueJson.enabled 가 문자열 "false" → boolean 아니므로 무시하고 다음 단계로', async () => {
    mockGet.mockImplementation(async (col: string, id: string) => {
      if (col === "systemConfigurations" && id === "autoAssign") {
        return { exists: true, data: () => ({ valueJson: { enabled: "false" } }) };
      }
      if (col === "systemConfigs" && id === "autoAssign") {
        return { exists: true, data: () => ({ enabled: false, onlyOnDuty: false }) };
      }
      return { exists: false };
    });

    const cfg = await getAutoAssignConfig();
    expect(cfg.enabled).toBe(false);
    expect(cfg.onlyOnDuty).toBe(false);
  });
});

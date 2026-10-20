import { describe, it, expect, vi, beforeEach } from "vitest";
import { featureFlagsRouter } from "./routers/featureFlagsRouter.js";
import * as featureFlagsDb from "./db/featureFlags.js";

vi.mock("./_core/firestore.js", () => ({ firestore: { collection: vi.fn() } }));

const mk = (key: string, isEnabled: boolean): featureFlagsDb.FeatureFlag => ({
  key, name: key, description: key, category: "SHOWROOM", isEnabled,
  disabledMessage: "", targetScope: "ALL", updatedBy: "system", updatedAt: new Date(),
} as featureFlagsDb.FeatureFlag);

async function flagsWith(emergency: boolean) {
  vi.spyOn(featureFlagsDb, "listFeatureFlags").mockResolvedValue([
    mk("emergency_killswitch", emergency), mk("online_quote", true), mk("sms_send", true),
  ]);
  const res = await featureFlagsRouter.createCaller({} as never).publicFlags();
  return (k: string) => res.flags.find((f) => f.key === k)?.isEnabled;
}

describe("비상 차단 예외", () => {
  beforeEach(() => { vi.restoreAllMocks(); });
  it("비상 켜짐: 표시용 online_quote 유지, 위험 기능 sms_send 차단", async () => {
    const get = await flagsWith(true);
    expect(get("online_quote")).toBe(true);
    expect(get("sms_send")).toBe(false);
  });
  it("비상 꺼짐: 값 그대로", async () => {
    const get = await flagsWith(false);
    expect(get("online_quote")).toBe(true);
    expect(get("sms_send")).toBe(true);
  });
});

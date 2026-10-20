import { describe, it, expect, vi, beforeEach } from "vitest";
import { TRPCError } from "@trpc/server";
import { featureFlagsRouter } from "./routers/featureFlagsRouter.js";

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn().mockReturnValue({
      get: vi.fn().mockResolvedValue({ empty: true, docs: [] }),
      doc: vi.fn().mockReturnValue({
        set: vi.fn().mockResolvedValue(undefined),
        get: vi.fn().mockResolvedValue({ exists: false, data: () => null }),
      }),
    }),
  },
}));

describe("featureFlags.hidden", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("publicFlags: partner_code_auto_issue 숨김, showroom_3d·online_quote 포함", async () => {
    const caller = featureFlagsRouter.createCaller({} as any);
    const res = await caller.publicFlags();
    const keys = res.flags.map((f) => f.key);

    expect(keys).not.toContain("partner_code_auto_issue");
    expect(keys).not.toContain("showroom_3d");
    expect(keys).toContain("online_quote");
  });

  it("listAll: president 는 FORBIDDEN, super_admin 은 partner_code_auto_issue 포함", async () => {
    const presidentCaller = featureFlagsRouter.createCaller({
      user: { role: "president", openId: "p1", email: "president@coway.local" },
    } as any);

    await expect(presidentCaller.listAll()).rejects.toThrowError(
      expect.objectContaining({ code: "FORBIDDEN" })
    );

    const superAdminCaller = featureFlagsRouter.createCaller({
      user: { role: "super_admin", openId: "sa1", email: "sa@coway.local" },
    } as any);

    const flags = await superAdminCaller.listAll();
    const autoIssueFlag = flags.find((f) => f.key === "partner_code_auto_issue");

    expect(autoIssueFlag).toBeDefined();
    expect(autoIssueFlag?.key).toBe("partner_code_auto_issue");
    expect(autoIssueFlag?.hiddenFromPublic).toBe(true);
  });
});

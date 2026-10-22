import { describe, it, expect, vi, beforeEach } from "vitest";
import { initTRPC } from "@trpc/server";
import { flagGuard, FAIL_CLOSED_FLAGS } from "./flagGuard.js";
import * as featureFlagsDb from "../db/featureFlags.js";
import { consultationsExportRouter } from "../routers/consultationsExport.js";

const t = initTRPC.context<any>().create();

const createTestCaller = (flagKey: string) => {
  const testRouter = t.router({
    action: t.procedure.use(flagGuard(flagKey)).query(() => ({ status: "ok" })),
  });
  return testRouter.createCaller({});
};

const makeMockFlags = (opts?: {
  emergency?: boolean;
  key?: string;
  isEnabled?: boolean;
  disabledMessage?: string;
}) => [
  {
    key: "emergency_killswitch",
    name: "비상 셧다운",
    description: "",
    category: "SYSTEM" as const,
    isEnabled: opts?.emergency ?? false,
    disabledMessage: opts?.emergency ? "현재 긴급 서버 점검이 진행 중입니다." : "",
    targetScope: "ALL" as const,
    updatedBy: "admin",
    updatedAt: new Date(),
  },
  {
    key: opts?.key ?? "online_quote",
    name: "테스트 기능",
    description: "",
    category: "SYSTEM" as const,
    isEnabled: opts?.isEnabled ?? true,
    disabledMessage: opts?.disabledMessage ?? "해당 기능이 일시 비활성화되었습니다.",
    targetScope: "ALL" as const,
    updatedBy: "admin",
    updatedAt: new Date(),
  },
];

const mockFlags = (flags: any[], state: "fresh" | "stale" | "failed" = "fresh") => {
  vi.spyOn(featureFlagsDb, "listFeatureFlags").mockResolvedValue(flags);
  vi.spyOn(featureFlagsDb, "listFeatureFlagsWithState").mockResolvedValue({ flags, state });
};

describe("flagGuard tRPC Middleware & Fail-Closed/Open Isolation", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("1. 킬스위치 ON → 가드가 FORBIDDEN 에러를 던져야 한다", async () => {
    mockFlags(makeMockFlags({ emergency: true, key: "online_quote", isEnabled: true }));
    const caller = createTestCaller("online_quote");
    await expect(caller.action()).rejects.toThrowError(/긴급 서버 점검|FORBIDDEN/);
  });

  it("2. 해당 키 OFF → FORBIDDEN 에러를 던져야 한다", async () => {
    mockFlags(makeMockFlags({ emergency: false, key: "excel_data_export", isEnabled: false, disabledMessage: "엑셀 다운로드 잠금" }));
    const caller = createTestCaller("excel_data_export");
    await expect(caller.action()).rejects.toThrowError(/엑셀 다운로드 잠금|FORBIDDEN/);
  });

  it("3. 둘 다 ON(정상) → 통과 (킬스위치 미발동 & 대상 기능 활성화 시 통과)", async () => {
    mockFlags(makeMockFlags({ emergency: false, key: "excel_data_export", isEnabled: true }));
    const caller = createTestCaller("excel_data_export");
    const res = await caller.action();
    expect(res).toEqual({ status: "ok" });
  });

  it("4. 조회 실패 + fail-closed 키 → 막힘", async () => {
    vi.spyOn(featureFlagsDb, "listFeatureFlags").mockRejectedValue(
      new Error("Firestore connection timeout")
    );
    vi.spyOn(featureFlagsDb, "listFeatureFlagsWithState").mockRejectedValue(
      new Error("Firestore connection timeout")
    );
    for (const key of FAIL_CLOSED_FLAGS) {
      const caller = createTestCaller(key);
      await expect(caller.action()).rejects.toThrowError(/Fail-Closed|FORBIDDEN/);
    }
  });

  it("5. 조회 실패 + 일반 키 → 통과 (Fail-Open)", async () => {
    vi.spyOn(featureFlagsDb, "listFeatureFlags").mockRejectedValue(
      new Error("Firestore connection timeout")
    );
    vi.spyOn(featureFlagsDb, "listFeatureFlagsWithState").mockRejectedValue(
      new Error("Firestore connection timeout")
    );
    const caller = createTestCaller("online_quote");
    const res = await caller.action();
    expect(res).toEqual({ status: "ok" });
  });

  it("6. 끄고 다시 켰을 때 정상 통과(재활성화)", async () => {
    mockFlags(makeMockFlags({ emergency: false, key: "excel_data_export", isEnabled: false, disabledMessage: "비활성화" }));
    const caller = createTestCaller("excel_data_export");
    await expect(caller.action()).rejects.toThrowError(/비활성화|FORBIDDEN/);

    mockFlags(makeMockFlags({ emergency: false, key: "excel_data_export", isEnabled: true }));
    const res = await caller.action();
    expect(res).toEqual({ status: "ok" });
  });

  it("7. 내보내기 프로시저 연동: excel_data_export OFF 시 FORBIDDEN 차단", async () => {
    mockFlags(makeMockFlags({ emergency: false, key: "excel_data_export", isEnabled: false, disabledMessage: "보안 점검을 위해 잠금" }));
    const presCaller = consultationsExportRouter.createCaller({
      user: { openId: "pres-1", role: "president", email: "pres@coway.test" },
    } as any);

    await expect(
      presCaller.exportCsv({ reason: "보안 가드 검증 테스트", includeContact: false })
    ).rejects.toThrowError(/보안 점검을 위해 잠금|FORBIDDEN/);
  });

  describe("PL-W1C: flagGuard fail-closed with state", () => {
    it("8. state:failed + FAIL_CLOSED 키(excel_data_export) → FORBIDDEN 차단, next 0회", async () => {
      const nextFn = vi.fn(() => ({ status: "ok" }));
      const testRouter = t.router({
        action: t.procedure.use(flagGuard("excel_data_export")).query(nextFn),
      });
      const caller = testRouter.createCaller({});

      const flags = makeMockFlags({ emergency: false, key: "excel_data_export", isEnabled: true });
      vi.spyOn(featureFlagsDb, "listFeatureFlags").mockResolvedValue(flags);
      vi.spyOn(featureFlagsDb, "listFeatureFlagsWithState").mockResolvedValue({
        flags,
        state: "failed",
      });

      await expect(caller.action()).rejects.toThrowError(/Fail-Closed|FORBIDDEN/);
      expect(nextFn).not.toHaveBeenCalled();
    });

    it("9. state:failed + 비민감 키(online_quote) → 통과 (Fail-Open)", async () => {
      const nextFn = vi.fn(() => ({ status: "ok" }));
      const testRouter = t.router({
        action: t.procedure.use(flagGuard("online_quote")).query(nextFn),
      });
      const caller = testRouter.createCaller({});

      const flags = makeMockFlags({ emergency: false, key: "online_quote", isEnabled: true });
      vi.spyOn(featureFlagsDb, "listFeatureFlags").mockResolvedValue(flags);
      vi.spyOn(featureFlagsDb, "listFeatureFlagsWithState").mockResolvedValue({
        flags,
        state: "failed",
      });

      const res = await caller.action();
      expect(res).toEqual({ status: "ok" });
      expect(nextFn).toHaveBeenCalledTimes(1);
    });

    it("10. state:stale + 민감 키(excel_data_export), 값 true → 통과", async () => {
      const nextFn = vi.fn(() => ({ status: "ok" }));
      const testRouter = t.router({
        action: t.procedure.use(flagGuard("excel_data_export")).query(nextFn),
      });
      const caller = testRouter.createCaller({});

      const flags = makeMockFlags({ emergency: false, key: "excel_data_export", isEnabled: true });
      vi.spyOn(featureFlagsDb, "listFeatureFlags").mockResolvedValue(flags);
      vi.spyOn(featureFlagsDb, "listFeatureFlagsWithState").mockResolvedValue({
        flags,
        state: "stale",
      });

      const res = await caller.action();
      expect(res).toEqual({ status: "ok" });
      expect(nextFn).toHaveBeenCalledTimes(1);
    });

    it("11. state:stale + 민감 키, 값 false(꺼짐) → 기존처럼 차단", async () => {
      const nextFn = vi.fn(() => ({ status: "ok" }));
      const testRouter = t.router({
        action: t.procedure.use(flagGuard("excel_data_export")).query(nextFn),
      });
      const caller = testRouter.createCaller({});

      const flags = makeMockFlags({ emergency: false, key: "excel_data_export", isEnabled: false, disabledMessage: "비활성화" });
      vi.spyOn(featureFlagsDb, "listFeatureFlags").mockResolvedValue(flags);
      vi.spyOn(featureFlagsDb, "listFeatureFlagsWithState").mockResolvedValue({
        flags,
        state: "stale",
      });

      await expect(caller.action()).rejects.toThrowError(/비활성화|FORBIDDEN/);
      expect(nextFn).not.toHaveBeenCalled();
    });

    it("12. 함수가 throw → 민감 키 차단 (기존 동작 유지)", async () => {
      const nextFn = vi.fn(() => ({ status: "ok" }));
      const testRouter = t.router({
        action: t.procedure.use(flagGuard("excel_data_export")).query(nextFn),
      });
      const caller = testRouter.createCaller({});

      vi.spyOn(featureFlagsDb, "listFeatureFlags").mockRejectedValue(
        new Error("Firestore connection error")
      );
      vi.spyOn(featureFlagsDb, "listFeatureFlagsWithState").mockRejectedValue(
        new Error("Firestore connection error")
      );

      await expect(caller.action()).rejects.toThrowError(/Fail-Closed|FORBIDDEN/);
      expect(nextFn).not.toHaveBeenCalled();
    });
  });
});

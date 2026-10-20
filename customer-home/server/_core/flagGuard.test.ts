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

describe("flagGuard tRPC Middleware & Fail-Closed/Open Isolation", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("1. 킬스위치 ON → 가드가 FORBIDDEN 에러를 던져야 한다", async () => {
    vi.spyOn(featureFlagsDb, "listFeatureFlags").mockResolvedValue(
      makeMockFlags({ emergency: true, key: "online_quote", isEnabled: true })
    );
    const caller = createTestCaller("online_quote");
    await expect(caller.action()).rejects.toThrowError(/긴급 서버 점검|FORBIDDEN/);
  });

  it("2. 해당 키 OFF → FORBIDDEN 에러를 던져야 한다", async () => {
    vi.spyOn(featureFlagsDb, "listFeatureFlags").mockResolvedValue(
      makeMockFlags({ emergency: false, key: "excel_data_export", isEnabled: false, disabledMessage: "엑셀 다운로드 잠금" })
    );
    const caller = createTestCaller("excel_data_export");
    await expect(caller.action()).rejects.toThrowError(/엑셀 다운로드 잠금|FORBIDDEN/);
  });

  it("3. 둘 다 ON(정상) → 통과 (킬스위치 미발동 & 대상 기능 활성화 시 통과)", async () => {
    vi.spyOn(featureFlagsDb, "listFeatureFlags").mockResolvedValue(
      makeMockFlags({ emergency: false, key: "excel_data_export", isEnabled: true })
    );
    const caller = createTestCaller("excel_data_export");
    const res = await caller.action();
    expect(res).toEqual({ status: "ok" });
  });

  it("4. 조회 실패 + fail-closed 키 → 막힘", async () => {
    vi.spyOn(featureFlagsDb, "listFeatureFlags").mockRejectedValue(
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
    const caller = createTestCaller("online_quote");
    const res = await caller.action();
    expect(res).toEqual({ status: "ok" });
  });

  it("6. 끄고 다시 켰을 때 정상 통과(재활성화)", async () => {
    const listSpy = vi.spyOn(featureFlagsDb, "listFeatureFlags");
    listSpy.mockResolvedValue(
      makeMockFlags({ emergency: false, key: "excel_data_export", isEnabled: false, disabledMessage: "비활성화" })
    );
    const caller = createTestCaller("excel_data_export");
    await expect(caller.action()).rejects.toThrowError(/비활성화|FORBIDDEN/);

    listSpy.mockResolvedValue(
      makeMockFlags({ emergency: false, key: "excel_data_export", isEnabled: true })
    );
    const res = await caller.action();
    expect(res).toEqual({ status: "ok" });
  });

  it("7. 내보내기 프로시저 연동: excel_data_export OFF 시 FORBIDDEN 차단", async () => {
    vi.spyOn(featureFlagsDb, "listFeatureFlags").mockResolvedValue(
      makeMockFlags({ emergency: false, key: "excel_data_export", isEnabled: false, disabledMessage: "보안 점검을 위해 잠금" })
    );
    const presCaller = consultationsExportRouter.createCaller({
      user: { openId: "pres-1", role: "president", email: "pres@coway.test" },
    } as any);

    await expect(
      presCaller.exportCsv({ reason: "보안 가드 검증 테스트", includeContact: false })
    ).rejects.toThrowError(/보안 점검을 위해 잠금|FORBIDDEN/);
  });
});

import { describe, it, expect, vi, beforeEach } from "vitest";
import { setFeatureFlag, listFeatureFlags } from "./db/featureFlags.js";

const savedDocs: Record<string, any> = {};

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn().mockReturnValue({
      doc: vi.fn((key: string) => ({
        set: vi.fn(async (data: any, opts: any) => {
          savedDocs[key] = { ...(opts?.merge ? savedDocs[key] : {}), ...data };
        }),
        get: vi.fn(async () => ({
          exists: Boolean(savedDocs[key]),
          data: () => savedDocs[key],
        })),
      })),
      get: vi.fn(async () => ({
        empty: Object.keys(savedDocs).length === 0,
        docs: Object.entries(savedDocs).map(([id, data]) => ({
          id,
          data: () => data,
        })),
      })),
    }),
  },
}));

describe("featureFlags.enabledAt", () => {
  beforeEach(() => {
    for (const k in savedDocs) delete savedDocs[k];
    vi.clearAllMocks();
  });

  it("false→true 에 enabledAt 기록 / true→true·문구만 변경 시 유지 / true→false 시 null", async () => {
    // 1. false -> true: enabledAt 새로 기록
    const flagTurnedOn = await setFeatureFlag("partner_code_auto_issue", true, "admin-1");
    expect(flagTurnedOn.isEnabled).toBe(true);
    expect(flagTurnedOn.enabledAt).toBeInstanceOf(Date);
    const firstEnabledAt = flagTurnedOn.enabledAt as Date;

    expect(savedDocs["partner_code_auto_issue"]?.enabledAt).toBeInstanceOf(Date);

    // 약간의 시간 차를 두어도 유지되는지 검증
    await new Promise((r) => setTimeout(r, 10));

    // 2. true -> true, 문구 변경: 기존 enabledAt 유지
    const flagWithNewMessage = await setFeatureFlag(
      "partner_code_auto_issue",
      true,
      "admin-1",
      "임시 점검 메시지"
    );
    expect(flagWithNewMessage.isEnabled).toBe(true);
    expect(flagWithNewMessage.disabledMessage).toBe("임시 점검 메시지");
    expect(flagWithNewMessage.enabledAt?.getTime()).toBe(firstEnabledAt.getTime());

    // 3. true -> false: enabledAt 은 null
    const flagTurnedOff = await setFeatureFlag("partner_code_auto_issue", false, "admin-1");
    expect(flagTurnedOff.isEnabled).toBe(false);
    expect(flagTurnedOff.enabledAt).toBeNull();
    expect(savedDocs["partner_code_auto_issue"]?.enabledAt).toBeNull();
  });
});

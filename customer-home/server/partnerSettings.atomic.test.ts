import { describe, it, expect, vi, beforeEach } from "vitest";

const h = vi.hoisted(() => ({
  store: new Map<string, any>(),
  shouldFailCommit: false,
  deletedKeys: [] as string[],
}));

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: (_col: string) => ({
      doc: (id: string) => ({
        id,
        delete: async () => {
          h.deletedKeys.push(id);
        },
      }),
    }),
    batch: () => {
      const pending: Array<{ id: string; data: any; options?: any }> = [];
      return {
        set: (ref: any, data: any, options?: any) => {
          pending.push({ id: ref.id, data, options });
        },
        delete: (_ref: any) => undefined,
        commit: async () => {
          if (h.shouldFailCommit) {
            throw new Error("Firestore batch commit simulated network failure");
          }
          for (const item of pending) {
            h.store.set(item.id, item.data);
          }
        },
      };
    },
  },
}));

vi.mock("./_core/monitoring.js", () => ({
  captureServerError: vi.fn(),
}));

import { updatePartnerSiteSettings } from "./db/partnerSettings.js";

beforeEach(() => {
  vi.clearAllMocks();
  h.store.clear();
  h.shouldFailCommit = false;
  h.deletedKeys.length = 0;
});

describe("partnerSettings.atomic", () => {
  it("batch.commit 실패 시 함수 throw하고 어떤 설정 문서도 변경되지 않는다", async () => {
    h.store.set("existingKey", { settingKey: "existingKey", settingValue: "initial" });
    h.shouldFailCommit = true;

    await expect(
      updatePartnerSiteSettings({
        kakaoChannelUrl: "https://pf.kakao.com/fail",
        heroTopEarning: "1000만원",
      } as any)
    ).rejects.toThrow("Firestore batch commit simulated network failure");

    expect(h.store.has("kakaoChannelUrl")).toBe(false);
    expect(h.store.has("heroTopEarning")).toBe(false);
    expect(h.store.has("messagingProvider")).toBe(false);
    expect(h.store.has("recruitingClaims")).toBe(false);
    expect(h.store.get("existingKey")?.settingValue).toBe("initial");
    expect(h.deletedKeys.includes("evidenceNote")).toBe(false);
  });

  it("정상 시 입력 키 문서 모두 갱신, 입력에 없는 키는 미변경", async () => {
    await updatePartnerSiteSettings({
      kakaoChannelUrl: "https://pf.kakao.com/success",
      applyLockedWeekdays: [6, 0, 6],
      commission: { asOf: "2026-10" } as any,
    } as any);

    expect(h.store.get("kakaoChannelUrl")?.settingValue).toBe("https://pf.kakao.com/success");
    expect(h.store.get("applyLockedWeekdays")?.settingValue).toBe("[0,6]");
    expect(JSON.parse(h.store.get("commission")?.settingValue).asOf).toBe("2026-10");
    expect(h.store.get("messagingProvider")?.settingValue).toBe("unconfigured");
    expect(h.store.get("heroTopEarning")?.settingValue).toBe("");
    expect(h.store.get("heroAvgEarning")?.settingValue).toBe("");
    expect(h.store.get("heroOfficeWorkerAvg")?.settingValue).toBe("");

    expect(h.store.has("heroEyebrow")).toBe(false);
    expect(h.store.has("heroHeadline")).toBe(false);
    expect(h.store.has("heroStatLine")).toBe(false);
    expect(h.deletedKeys).toContain("evidenceNote");
  });
});

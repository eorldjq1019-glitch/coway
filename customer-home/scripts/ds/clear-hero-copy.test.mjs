import { describe, it, expect, vi } from "vitest";
import { planClearHeroCopy, runClearHeroCopy, HERO_COPY_KEYS } from "./clear-hero-copy.mjs";

const VALID_ENV = {
  FIREBASE_PROJECT_ID: "coway-2026",
};

describe("clear-hero-copy", () => {
  it("HERO_COPY_KEYS defines exact 3 keys", () => {
    expect(HERO_COPY_KEYS).toEqual(["heroEyebrow", "heroHeadline", "heroStatLine"]);
  });

  it("인자 없으면 미리보기 (쓰기 0회, 현재 값 3개 반환)", async () => {
    const currentValues = {
      heroEyebrow: "기존 윗줄",
      heroHeadline: "기존 제목",
      heroStatLine: "기존 아랫줄",
    };
    const mockGetSetting = vi.fn(async (key) => currentValues[key] ?? "");
    const mockUpsertSetting = vi.fn(async () => {});

    const plan = await planClearHeroCopy({
      argv: [],
      env: VALID_ENV,
      getSetting: mockGetSetting,
      upsertSetting: mockUpsertSetting,
    });

    expect(plan.mode).toBe("dry-run");
    expect(plan.writesCount).toBe(0);
    expect(plan.currentValues).toEqual(currentValues);
    expect(mockUpsertSetting).not.toHaveBeenCalled();
  });

  it("--apply 만 있고 --allow-prod 없으면 운영 프로젝트에서 거부 (쓰기 0회)", async () => {
    const mockGetSetting = vi.fn(async () => "값");
    const mockUpsertSetting = vi.fn(async () => {});

    await expect(
      planClearHeroCopy({
        argv: ["--apply"],
        env: VALID_ENV,
        getSetting: mockGetSetting,
        upsertSetting: mockUpsertSetting,
      })
    ).rejects.toThrow(/--allow-prod/);

    expect(mockUpsertSetting).not.toHaveBeenCalled();
  });

  it("--apply --allow-prod 면 heroEyebrow, heroHeadline, heroStatLine 세 키만 빈 문자열로 쓰고 다른 키는 건드리지 않는다 (쓰기 정확히 3회)", async () => {
    const currentValues = {
      heroEyebrow: "기존 윗줄",
      heroHeadline: "기존 제목",
      heroStatLine: "기존 아랫줄",
      otherKey: "유지되어야함",
    };
    const written = {};
    const calls = [];
    const mockGetSetting = vi.fn(async (key) => (key in written ? written[key] : currentValues[key] ?? ""));
    const mockUpsertSetting = vi.fn(async (key, val) => {
      calls.push({ key, val });
      written[key] = val;
    });

    const result = await runClearHeroCopy({
      argv: ["--apply", "--allow-prod"],
      env: VALID_ENV,
      getSetting: mockGetSetting,
      upsertSetting: mockUpsertSetting,
    });

    expect(result.mode).toBe("apply");
    expect(result.writesCount).toBe(3);
    expect(calls.length).toBe(3);
    expect(calls).toEqual([
      { key: "heroEyebrow", val: "" },
      { key: "heroHeadline", val: "" },
      { key: "heroStatLine", val: "" },
    ]);
    expect(written).toEqual({
      heroEyebrow: "",
      heroHeadline: "",
      heroStatLine: "",
    });
  });
});

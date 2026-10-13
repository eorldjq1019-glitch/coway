import { describe, it, expect, vi } from "vitest";

vi.mock("./db/admin.systemConfig.js", () => ({
  getSystemConfig: vi.fn(async () => { throw new Error("boom"); }),
}));

import { slaMinutesFrom, getSlaMinutes } from "./db/slaConfig.js";

describe("slaMinutesFrom", () => {
  const cfg = { normalSla: 120, emergencySla: 15 };
  it("일반은 normalSla", () => expect(slaMinutesFrom(cfg)).toBe(120));
  it("urgent·high 는 emergencySla", () => {
    expect(slaMinutesFrom(cfg, "urgent")).toBe(15);
    expect(slaMinutesFrom(cfg, "high")).toBe(15);
  });
  it("설정 없으면 기본값", () => {
    expect(slaMinutesFrom(undefined)).toBe(240);
    expect(slaMinutesFrom(undefined, "urgent")).toBe(30);
  });
  it("범위 밖·문자열은 기본값", () => {
    expect(slaMinutesFrom({ normalSla: 5 })).toBe(240);
    expect(slaMinutesFrom({ emergencySla: "10" }, "urgent")).toBe(30);
  });
  it("읽기 throw 시 기본값", async () => {
    expect(await getSlaMinutes()).toBe(240);
  });
});
